import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";
import { createWebSocketServer } from "./websocket.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SESSIONS_DIR = "/home/ubuntu/.openclaw/agents/main/sessions";
const CRON_FILE = "/home/ubuntu/.openclaw/cron/jobs.json";
const DIST_DIR = join(__dirname, "..", "dist");
const PORT = process.env.PORT || 8080;

const app = express();
app.use(cors());

let cronJobs = [];
let cronLastLoad = 0;

async function loadCronJobs() {
  const now = Date.now();
  if (now - cronLastLoad < 60000 && cronJobs.length > 0) return cronJobs;
  try {
    const raw = await readFile(CRON_FILE, "utf-8");
    const data = JSON.parse(raw);
    cronJobs = data.jobs || [];
    cronLastLoad = now;
  } catch (err) {
    console.error("Error loading cron jobs:", err.message);
  }
  return cronJobs;
}

function formatSchedule(job) {
  const s = job.schedule;
  if (!s) return "Manual";
  if (s.kind === "every") return "Every " + Math.round(s.everyMs / 1000) + "s";
  if (s.kind === "cron") {
    const tz = s.tz || "UTC";
    const tzShort = tz.includes("Buenos_Aires") ? "ART" : tz;
    return s.expr + " (" + tzShort + ")";
  }
  return "Unknown";
}

function humanizeSchedule(job) {
  const s = job.schedule;
  if (!s) return "Manual";
  if (s.kind === "every") {
    const secs = Math.round(s.everyMs / 1000);
    if (secs < 60) return "Cada " + secs + "s";
    return "Cada " + Math.round(secs / 60) + "min";
  }
  if (s.kind !== "cron") return "Unknown";

  const parts = s.expr.split(" ");
  if (parts.length !== 5) return s.expr;

  const [min, hour, dom, , dow] = parts;
  const tz = (s.tz || "UTC").includes("Buenos_Aires") ? "ART" : (s.tz || "UTC");
  const dowMap = { "0": "Dom", "1": "Lun", "2": "Mar", "3": "Mie", "4": "Jue", "5": "Vie", "6": "Sab" };

  let dayStr = "";
  if (dow === "*" && dom === "*") dayStr = "Todos los dias";
  else if (dow === "1-5") dayStr = "Lun-Vie";
  else if (dow === "0") dayStr = "Domingos";
  else if (dow === "5") dayStr = "Viernes";
  else if (dom !== "*") dayStr = "Dia " + dom;
  else dayStr = dow.split(",").map(d => dowMap[d] || d).join(", ");

  const hours = hour.split(",");
  const timeStr = hours.map(h => h.padStart(2, "0") + ":" + min.padStart(2, "0")).join(", ");

  return dayStr + " a las " + timeStr + " (" + tz + ")";
}

function matchSessionToCron(task, jobs) {
  for (const job of jobs) {
    if (task.includes("cron:" + job.id)) return job;
    if (task.includes(job.name)) return job;
  }
  return null;
}

function classifySession(firstUserMsg, task) {
  const text = (firstUserMsg || task || "").toLowerCase();

  if (text.includes("heartbeat") || text.includes("heartbeat_ok")) {
    return { role: "Main Agent", icon: "brain", description: "Sesion principal del agente. Recibe heartbeats, system messages y coordina sub-agentes." };
  }
  if (text.includes("queued announce") || text.includes("system message")) {
    return { role: "Main Agent", icon: "brain", description: "Sesion principal del agente. Procesa mensajes del sistema y notificaciones." };
  }
  if (text.includes("[system message]") || text.includes("cron job") && text.includes("completed")) {
    return { role: "Main Agent", icon: "brain", description: "Sesion principal del agente. Recibe resultados de cron jobs y mensajes del usuario." };
  }
  return null;
}

async function readHeadAndTail(filePath, headLines = 10, tailLines = 20) {
  const head = [];
  const tail = [];
  const rl = createInterface({ input: createReadStream(filePath) });
  let lineNum = 0;
  for await (const line of rl) {
    lineNum++;
    if (lineNum <= headLines) head.push(line);
    tail.push(line);
    if (tail.length > tailLines) tail.shift();
  }
  return { head, tail };
}

function parseEntry(line) {
  try { return JSON.parse(line); } catch { return null; }
}

async function parseSession(filePath, sessionId, jobs) {
  try {
    const fileStat = await stat(filePath);
    const { head, tail } = await readHeadAndTail(filePath, 10, 20);
    const headEntries = head.map(parseEntry).filter(Boolean);
    const tailEntries = tail.map(parseEntry).filter(Boolean);

    const header = headEntries.find(e => e.type === "session");
    if (!header) return null;

    const modelEntry = headEntries.find(e => e.type === "model_change");
    const model = modelEntry?.modelId || null;
    const lastEntry = tailEntries[tailEntries.length - 1];
    const lastTimestamp = lastEntry?.timestamp || header.timestamp;
    const mtime = fileStat.mtime;
    const isRecent = (Date.now() - mtime.getTime()) < 10 * 60 * 1000;

    let task = "";
    let activity = "idle";
    let firstUserMsg = "";

    for (const entry of [...headEntries, ...tailEntries]) {
      if (entry.type === "message" && entry.message?.role === "user") {
        const content = entry.message.content;
        let text = "";
        if (Array.isArray(content)) {
          const tb = content.find(b => b.type === "text");
          if (tb?.text) text = tb.text;
        } else if (typeof content === "string") {
          text = content;
        }
        if (!firstUserMsg && text) firstUserMsg = text;
        task = text.slice(0, 150);
      }
      if (entry.type === "message" && entry.message?.role === "assistant" && Array.isArray(entry.message.content)) {
        for (const block of entry.message.content) {
          if (block.type === "toolCall") {
            const t = block.name || "";
            if (["write", "edit"].some(k => t.includes(k))) activity = "coding";
            else if (["read", "search", "grep", "glob"].some(k => t.includes(k))) activity = "reading";
            else if (["exec", "bash", "shell"].some(k => t.includes(k))) activity = "executing";
            else activity = "thinking";
          }
        }
      }
    }

    if (!task) task = firstUserMsg || "Session";

    const cronJob = matchSessionToCron(firstUserMsg || task, jobs);

    let status = "idle";
    if (isRecent) {
      const lastRole = lastEntry?.message?.role;
      const stopReason = lastEntry?.message?.stopReason;
      if (lastRole === "assistant" && stopReason === "toolUse") status = "running";
      else if (lastRole === "assistant" && stopReason === "stop") status = "waiting";
      else if (lastRole === "user" || lastRole === "toolResult") status = "running";
    } else {
      status = "completed";
      activity = "idle";
    }

    const result = {
      sessionKey: sessionId,
      label: header.cwd ? header.cwd.split("/").pop() : sessionId.slice(0, 8),
      task,
      status,
      activity,
      model,
      spawnedAt: header.timestamp,
      lastMessageAt: lastTimestamp,
      lastModified: mtime.toISOString(),
    };

    if (cronJob) {
      result.cronJob = {
        id: cronJob.id,
        name: cronJob.name,
        enabled: cronJob.enabled,
        schedule: formatSchedule(cronJob),
        scheduleHuman: humanizeSchedule(cronJob),
        lastStatus: cronJob.state?.lastStatus || null,
        nextRunAt: cronJob.state?.nextRunAtMs ? new Date(cronJob.state.nextRunAtMs).toISOString() : null,
        lastRunAt: cronJob.state?.lastRunAtMs ? new Date(cronJob.state.lastRunAtMs).toISOString() : null,
        consecutiveErrors: cronJob.state?.consecutiveErrors || 0,
        description: (cronJob.payload?.message || "").slice(0, 200),
      };
      result.label = cronJob.name;
    } else {
      // Classify non-cron sessions
      const classification = classifySession(firstUserMsg, task);
      if (classification) {
        result.label = classification.role;
        result.sessionRole = {
          role: classification.role,
          icon: classification.icon,
          description: classification.description,
        };
      }
    }

    return result;
  } catch (err) {
    return null;
  }
}

app.get("/api/openclaw/subagents", async (_req, res) => {
  try {
    const jobs = await loadCronJobs();
    const files = await readdir(SESSIONS_DIR);
    const jsonlFiles = files.filter(f => f.endsWith(".jsonl") && !f.includes(".deleted."));
    const now = Date.now();
    const sessions = [];

    // Only show enabled cron jobs + active sessions (< 1 hour old)
    for (const file of jsonlFiles) {
      const filePath = join(SESSIONS_DIR, file);
      const fileStat = await stat(filePath);
      const ageMs = now - fileStat.mtime.getTime();
      
      // Skip old sessions unless they're from enabled cron jobs
      if (ageMs > 60 * 60 * 1000) {
        const sessionId = file.replace(".jsonl", "");
        const matchedJob = jobs.find(j => sessionId.includes("cron:" + j.id));
        if (!matchedJob || !matchedJob.enabled) continue;
      }
      
      const session = await parseSession(filePath, file.replace(".jsonl", ""), jobs);
      if (!session) continue;
      
      // Filter out: only show cron jobs OR very recent active sessions
      const isCronJob = !!session.cronJob;
      const isVeryRecent = ageMs < 10 * 60 * 1000 && session.status !== "completed";
      
      if (isCronJob || isVeryRecent) {
        sessions.push(session);
      }
    }

    sessions.sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/openclaw/crons", async (_req, res) => {
  try {
    const jobs = await loadCronJobs();
    const result = jobs.map(job => ({
      id: job.id,
      name: job.name,
      enabled: job.enabled,
      schedule: formatSchedule(job),
      scheduleHuman: humanizeSchedule(job),
      lastStatus: job.state?.lastStatus || null,
      nextRunAt: job.state?.nextRunAtMs ? new Date(job.state.nextRunAtMs).toISOString() : null,
      lastRunAt: job.state?.lastRunAtMs ? new Date(job.state.lastRunAtMs).toISOString() : null,
      consecutiveErrors: job.state?.consecutiveErrors || 0,
      description: (job.payload?.message || "").slice(0, 200),
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/tableorder/agents", async (_req, res) => {
  try {
    const jobs = await loadCronJobs();
    const tableorderJobs = jobs.filter(job => job.name?.startsWith("TableOrder -"));
    const result = tableorderJobs.map(job => ({
      id: job.id,
      name: job.name.replace("TableOrder - ", ""),
      fullName: job.name,
      enabled: job.enabled,
      project: job.project || "tableorder",
      phase: job.phase || 1,
      priority: job.priority || "medium",
      domain: job.domain || "unknown",
      schedule: formatSchedule(job),
      scheduleHuman: humanizeSchedule(job),
      lastStatus: job.state?.lastStatus || null,
      nextRunAt: job.state?.nextRunAtMs ? new Date(job.state.nextRunAtMs).toISOString() : null,
      lastRunAt: job.state?.lastRunAtMs ? new Date(job.state.lastRunAtMs).toISOString() : null,
      consecutiveErrors: job.state?.consecutiveErrors || 0,
      description: (job.payload?.message || "").slice(0, 300),
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Squad status endpoint (Feature Squad + Bug Squad)
app.get("/api/tableorder/squad-status", async (_req, res) => {
  try {
    const jobs = await loadCronJobs();
    const files = await readdir(SESSIONS_DIR);
    const jsonlFiles = files.filter(f => f.endsWith(".jsonl") && !f.includes(".deleted."));
    const now = Date.now();
    
    // Find active sessions for TableOrder agents
    const activeSessions = [];
    for (const file of jsonlFiles) {
      const filePath = join(SESSIONS_DIR, file);
      const fileStat = await stat(filePath);
      const ageMs = now - fileStat.mtime.getTime();
      
      // Only recent sessions (<10 min)
      if (ageMs > 10 * 60 * 1000) continue;
      
      const session = await parseSession(filePath, file.replace(".jsonl", ""), jobs);
      if (!session || !session.cronJob || !session.cronJob.name.startsWith("TableOrder -")) continue;
      
      activeSessions.push(session);
    }
    
    // Map cron jobs to squads
    const featureSquad = {
      name: "Feature Squad",
      type: "feature",
      schedule: "Every 1-2 hours",
      sla: "< 4 hours (READY → DONE)",
      agents: [
        mapAgentStatus(jobs, activeSessions, "feature-tech-1", "Feature Tech #1"),
        mapAgentStatus(jobs, activeSessions, "feature-tech-2", "Feature Tech #2"),
        mapAgentStatus(jobs, activeSessions, "feature-qa-1", "Feature QA #1"),
        mapAgentStatus(jobs, activeSessions, "feature-qa-2", "Feature QA #2"),
      ],
    };
    
    const bugSquad = {
      name: "Bug Squad",
      type: "bug",
      schedule: "Every 30 minutes",
      sla: "< 2 hours (READY → DONE)",
      agents: [
        mapAgentStatus(jobs, activeSessions, "bug-fix-1", "Bug Fix #1"),
        mapAgentStatus(jobs, activeSessions, "bug-fix-2", "Bug Fix #2"),
        mapAgentStatus(jobs, activeSessions, "bug-qa-1", "Bug QA #1"),
        mapAgentStatus(jobs, activeSessions, "bug-qa-2", "Bug QA #2"),
      ],
    };
    
    res.json({ squads: [featureSquad, bugSquad], timestamp: Date.now() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function mapAgentStatus(jobs, activeSessions, agentId, agentName) {
  // For now, return placeholder status
  // TODO: match agentId to actual cron job IDs when they're created
  return {
    id: agentId,
    name: agentName,
    role: agentId.includes("tech") || agentId.includes("fix") ? "tech" : "qa",
    status: "idle",
    currentTicket: null,
  };
}

// REST endpoint for snapshot of current agents (fallback if WS fails)
app.get("/api/agents", async (_req, res) => {
  try {
    const jobs = await loadCronJobs();
    const files = await readdir(SESSIONS_DIR);
    const jsonlFiles = files.filter(f => f.endsWith(".jsonl") && !f.includes(".deleted."));
    const now = Date.now();
    const agents = [];

    for (const file of jsonlFiles) {
      const filePath = join(SESSIONS_DIR, file);
      const fileStat = await stat(filePath);
      const ageMs = now - fileStat.mtime.getTime();
      
      // Skip old sessions unless they're from enabled cron jobs
      if (ageMs > 60 * 60 * 1000) {
        const sessionId = file.replace(".jsonl", "");
        const matchedJob = jobs.find(j => sessionId.includes("cron:" + j.id));
        if (!matchedJob || !matchedJob.enabled) continue;
      }
      
      const agent = await parseSessionForAPI(filePath, file.replace(".jsonl", ""), jobs);
      if (!agent) continue;
      
      // Filter out: only show cron jobs OR very recent active sessions
      const isCronJob = !!agent.cronJob;
      const isVeryRecent = ageMs < 10 * 60 * 1000 && agent.status !== "completed";
      
      if (isCronJob || isVeryRecent) {
        agents.push(agent);
      }
    }

    agents.sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());
    res.json({ agents, timestamp: Date.now() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function parseSessionForAPI(filePath, sessionId, jobs) {
  // Reuse existing parseSession logic
  return await parseSession(filePath, sessionId, jobs);
}

// Run agent endpoint (manual execution of cron jobs)
app.post("/api/agents/:id/run", express.json(), (req, res) => {
  const { id } = req.params;
  
  console.log(`🚀 Manual run requested for agent: ${id}`);
  
  // Execute openclaw cron run command (use full path for systemd)
  const command = `/home/ubuntu/.npm-global/bin/openclaw cron run "${id}"`;
  
  exec(command, { timeout: 60000 }, (error, stdout, stderr) => {
    if (error) {
      console.error(`❌ Error running agent ${id}:`, error.message);
      console.error('stderr:', stderr);
      
      // Check if it's a "job not found" error
      if (stderr.includes('not found') || error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          message: `Agent "${id}" not found`,
          error: error.message
        });
      }
      
      return res.status(500).json({
        success: false,
        message: 'Failed to start agent',
        error: error.message
      });
    }
    
    console.log(`✅ Agent ${id} started successfully`);
    console.log('stdout:', stdout);
    
    res.json({
      success: true,
      message: `Agent "${id}" started successfully`,
      output: stdout
    });
  });
});

app.get("/api/health", (_req, res) => {
  const wsStats = wsServer.getStats();
  res.json({ 
    status: "ok", 
    time: new Date().toISOString(),
    websocket: wsStats
  });
});

app.use(express.static(DIST_DIR));
app.get("*", (_req, res) => {
  res.sendFile(join(DIST_DIR, "index.html"));
});

// Create HTTP server and attach WebSocket
const httpServer = createServer(app);
const wsServer = createWebSocketServer(httpServer);

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`[Server] Agent Monitor running on http://localhost:${PORT}`);
  console.log(`[Server] WebSocket available at ws://localhost:${PORT}/ws`);
  console.log(`[Server] REST API: http://localhost:${PORT}/api/agents`);
});
