import { WebSocketServer } from 'ws';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const SESSIONS_DIR = '/home/ubuntu/.openclaw/agents/main/sessions';
const CRON_FILE = '/home/ubuntu/.openclaw/cron/jobs.json';
const POLL_INTERVAL = 3000; // 3 seconds

let cronJobs = [];
let cronLastLoad = 0;

/**
 * Load cron jobs from disk (cached for 60s)
 */
async function loadCronJobs() {
  const now = Date.now();
  if (now - cronLastLoad < 60000 && cronJobs.length > 0) return cronJobs;
  
  try {
    const raw = await readFile(CRON_FILE, 'utf-8');
    const data = JSON.parse(raw);
    cronJobs = data.jobs || [];
    cronLastLoad = now;
  } catch (err) {
    console.error('[WebSocket] Error loading cron jobs:', err.message);
  }
  
  return cronJobs;
}

/**
 * Format schedule for display
 */
function formatSchedule(job) {
  const s = job.schedule;
  if (!s) return 'Manual';
  if (s.kind === 'every') return `Every ${Math.round(s.everyMs / 1000)}s`;
  if (s.kind === 'cron') {
    const tz = s.tz || 'UTC';
    const tzShort = tz.includes('Buenos_Aires') ? 'ART' : tz;
    return `${s.expr} (${tzShort})`;
  }
  return 'Unknown';
}

/**
 * Humanize schedule for Spanish display
 */
function humanizeSchedule(job) {
  const s = job.schedule;
  if (!s) return 'Manual';
  
  if (s.kind === 'every') {
    const secs = Math.round(s.everyMs / 1000);
    if (secs < 60) return `Cada ${secs}s`;
    return `Cada ${Math.round(secs / 60)}min`;
  }
  
  if (s.kind !== 'cron') return 'Unknown';

  const parts = s.expr.split(' ');
  if (parts.length !== 5) return s.expr;

  const [min, hour, dom, , dow] = parts;
  const tz = (s.tz || 'UTC').includes('Buenos_Aires') ? 'ART' : (s.tz || 'UTC');
  const dowMap = { '0': 'Dom', '1': 'Lun', '2': 'Mar', '3': 'Mie', '4': 'Jue', '5': 'Vie', '6': 'Sab' };

  let dayStr = '';
  if (dow === '*' && dom === '*') dayStr = 'Todos los dias';
  else if (dow === '1-5') dayStr = 'Lun-Vie';
  else if (dow === '0') dayStr = 'Domingos';
  else if (dow === '5') dayStr = 'Viernes';
  else if (dom !== '*') dayStr = `Dia ${dom}`;
  else dayStr = dow.split(',').map(d => dowMap[d] || d).join(', ');

  const hours = hour.split(',');
  const timeStr = hours.map(h => `${h.padStart(2, '0')}:${min.padStart(2, '0')}`).join(', ');

  return `${dayStr} a las ${timeStr} (${tz})`;
}

/**
 * Match session task to cron job
 */
function matchSessionToCron(task, jobs) {
  for (const job of jobs) {
    if (task.includes(`cron:${job.id}`)) return job;
    if (task.includes(job.name)) return job;
  }
  return null;
}

/**
 * Classify session role (main agent, heartbeat, etc.)
 */
function classifySession(firstUserMsg, task) {
  const text = (firstUserMsg || task || '').toLowerCase();

  if (text.includes('heartbeat') || text.includes('heartbeat_ok')) {
    return { 
      role: 'Main Agent', 
      icon: 'brain', 
      description: 'Sesion principal del agente. Recibe heartbeats, system messages y coordina sub-agentes.' 
    };
  }
  
  if (text.includes('queued announce') || text.includes('system message')) {
    return { 
      role: 'Main Agent', 
      icon: 'brain', 
      description: 'Sesion principal del agente. Procesa mensajes del sistema y notificaciones.' 
    };
  }
  
  if (text.includes('[system message]') || (text.includes('cron job') && text.includes('completed'))) {
    return { 
      role: 'Main Agent', 
      icon: 'brain', 
      description: 'Sesion principal del agente. Recibe resultados de cron jobs y mensajes del usuario.' 
    };
  }
  
  return null;
}

/**
 * Read head and tail of a file efficiently
 */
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

/**
 * Parse JSONL entry
 */
function parseEntry(line) {
  try { 
    return JSON.parse(line); 
  } catch { 
    return null; 
  }
}

/**
 * Parse a session file and extract agent data
 */
async function parseSession(filePath, sessionId, jobs) {
  try {
    const fileStat = await stat(filePath);
    const { head, tail } = await readHeadAndTail(filePath, 10, 20);
    const headEntries = head.map(parseEntry).filter(Boolean);
    const tailEntries = tail.map(parseEntry).filter(Boolean);

    const header = headEntries.find(e => e.type === 'session');
    if (!header) return null;

    const modelEntry = headEntries.find(e => e.type === 'model_change');
    const model = modelEntry?.modelId || null;
    const lastEntry = tailEntries[tailEntries.length - 1];
    const lastTimestamp = lastEntry?.timestamp || header.timestamp;
    const mtime = fileStat.mtime;
    const isRecent = (Date.now() - mtime.getTime()) < 10 * 60 * 1000;

    let task = '';
    let activity = 'idle';
    let firstUserMsg = '';

    for (const entry of [...headEntries, ...tailEntries]) {
      if (entry.type === 'message' && entry.message?.role === 'user') {
        const content = entry.message.content;
        let text = '';
        
        if (Array.isArray(content)) {
          const tb = content.find(b => b.type === 'text');
          if (tb?.text) text = tb.text;
        } else if (typeof content === 'string') {
          text = content;
        }
        
        if (!firstUserMsg && text) firstUserMsg = text;
        task = text.slice(0, 150);
      }
      
      if (entry.type === 'message' && entry.message?.role === 'assistant' && Array.isArray(entry.message.content)) {
        for (const block of entry.message.content) {
          if (block.type === 'toolCall') {
            const t = block.name || '';
            if (['write', 'edit'].some(k => t.includes(k))) activity = 'coding';
            else if (['read', 'search', 'grep', 'glob'].some(k => t.includes(k))) activity = 'reading';
            else if (['exec', 'bash', 'shell'].some(k => t.includes(k))) activity = 'executing';
            else activity = 'thinking';
          }
        }
      }
    }

    if (!task) task = firstUserMsg || 'Session';

    const cronJob = matchSessionToCron(firstUserMsg || task, jobs);

    let status = 'idle';
    if (isRecent) {
      const lastRole = lastEntry?.message?.role;
      const stopReason = lastEntry?.message?.stopReason;
      
      if (lastRole === 'assistant' && stopReason === 'toolUse') status = 'running';
      else if (lastRole === 'assistant' && stopReason === 'stop') status = 'waiting';
      else if (lastRole === 'user' || lastRole === 'toolResult') status = 'running';
    } else {
      status = 'completed';
      activity = 'idle';
    }

    // Build agent object
    const agent = {
      id: sessionId,
      name: '',
      source: 'openclaw',
      status,
      activity,
      domain: cronJob?.domain || 'agent',
      project: cronJob?.project || null,
      startTime: new Date(header.timestamp).getTime(),
      lastUpdate: new Date(lastTimestamp).getTime(),
      
      // Extended metadata
      sessionKey: sessionId,
      label: header.cwd ? header.cwd.split('/').pop() : sessionId.slice(0, 8),
      task,
      model,
      spawnedAt: header.timestamp,
      lastMessageAt: lastTimestamp,
      lastModified: mtime.toISOString(),
    };

    if (cronJob) {
      agent.name = cronJob.name;
      agent.cronJob = {
        id: cronJob.id,
        name: cronJob.name,
        enabled: cronJob.enabled,
        schedule: formatSchedule(cronJob),
        scheduleHuman: humanizeSchedule(cronJob),
        lastStatus: cronJob.state?.lastStatus || null,
        nextRunAt: cronJob.state?.nextRunAtMs ? new Date(cronJob.state.nextRunAtMs).toISOString() : null,
        lastRunAt: cronJob.state?.lastRunAtMs ? new Date(cronJob.state.lastRunAtMs).toISOString() : null,
        consecutiveErrors: cronJob.state?.consecutiveErrors || 0,
        description: (cronJob.payload?.message || '').slice(0, 200),
      };
      agent.label = cronJob.name;
    } else {
      // Classify non-cron sessions
      const classification = classifySession(firstUserMsg, task);
      if (classification) {
        agent.name = classification.role;
        agent.label = classification.role;
        agent.sessionRole = {
          role: classification.role,
          icon: classification.icon,
          description: classification.description,
        };
      } else {
        agent.name = task.slice(0, 50) || 'Session';
      }
    }

    return agent;
  } catch (err) {
    console.error(`[WebSocket] Error parsing session ${sessionId}:`, err.message);
    return null;
  }
}

/**
 * Collect all agents from OpenClaw sessions
 */
async function collectAgents() {
  try {
    const jobs = await loadCronJobs();
    const files = await readdir(SESSIONS_DIR);
    const jsonlFiles = files.filter(f => f.endsWith('.jsonl') && !f.includes('.deleted.'));
    const now = Date.now();
    const agents = [];

    for (const file of jsonlFiles) {
      const filePath = join(SESSIONS_DIR, file);
      const fileStat = await stat(filePath);
      const ageMs = now - fileStat.mtime.getTime();
      
      // Skip old sessions unless they're from enabled cron jobs
      if (ageMs > 60 * 60 * 1000) {
        const sessionId = file.replace('.jsonl', '');
        const matchedJob = jobs.find(j => sessionId.includes('cron:' + j.id));
        if (!matchedJob || !matchedJob.enabled) continue;
      }
      
      const agent = await parseSession(filePath, file.replace('.jsonl', ''), jobs);
      if (!agent) continue;
      
      // Filter out: only show cron jobs OR very recent active sessions
      const isCronJob = !!agent.cronJob;
      const isVeryRecent = ageMs < 10 * 60 * 1000 && agent.status !== 'completed';
      
      if (isCronJob || isVeryRecent) {
        agents.push(agent);
      }
    }

    // Sort by last modified (most recent first)
    agents.sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());
    
    return agents;
  } catch (err) {
    console.error('[WebSocket] Error collecting agents:', err.message);
    return [];
  }
}

/**
 * Create and manage WebSocket server
 */
export function createWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ 
    server: httpServer,
    path: '/ws'
  });

  const clients = new Set();
  let pollInterval = null;
  let lastAgentsData = [];

  /**
   * Broadcast message to all connected clients
   */
  function broadcast(message) {
    const data = JSON.stringify(message);
    clients.forEach(client => {
      if (client.readyState === 1) { // OPEN
        try {
          client.send(data);
        } catch (err) {
          console.error('[WebSocket] Error sending to client:', err.message);
        }
      }
    });
  }

  /**
   * Poll for agent updates and broadcast
   */
  async function pollAndBroadcast() {
    try {
      const agents = await collectAgents();
      
      // Always broadcast, even if data hasn't changed (for heartbeat)
      const message = {
        type: 'agents_update',
        timestamp: Date.now(),
        data: agents
      };
      
      broadcast(message);
      lastAgentsData = agents;
      
      console.log(`[WebSocket] Broadcast update: ${agents.length} agents to ${clients.size} clients`);
    } catch (err) {
      console.error('[WebSocket] Poll error:', err.message);
    }
  }

  /**
   * Start polling when first client connects
   */
  function startPolling() {
    if (pollInterval) return;
    
    console.log('[WebSocket] Starting polling (3s interval)');
    pollInterval = setInterval(pollAndBroadcast, POLL_INTERVAL);
    
    // Immediate first poll
    pollAndBroadcast();
  }

  /**
   * Stop polling when no clients connected
   */
  function stopPolling() {
    if (!pollInterval) return;
    
    console.log('[WebSocket] Stopping polling (no clients)');
    clearInterval(pollInterval);
    pollInterval = null;
  }

  /**
   * Handle new WebSocket connections
   */
  wss.on('connection', (ws, req) => {
    const clientIp = req.socket.remoteAddress;
    console.log(`[WebSocket] Client connected: ${clientIp}`);
    
    clients.add(ws);
    
    // Start polling if this is the first client
    if (clients.size === 1) {
      startPolling();
    } else {
      // Send current data immediately to new client
      if (lastAgentsData.length > 0) {
        ws.send(JSON.stringify({
          type: 'agents_update',
          timestamp: Date.now(),
          data: lastAgentsData
        }));
      }
    }

    // Send heartbeat every 30s
    const heartbeatInterval = setInterval(() => {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({
          type: 'heartbeat',
          timestamp: Date.now(),
          data: []
        }));
      }
    }, 30000);

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        console.log(`[WebSocket] Received from client:`, message);
        
        // Handle client messages if needed (e.g., ping/pong)
        if (message.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        }
      } catch (err) {
        console.error('[WebSocket] Error parsing client message:', err.message);
      }
    });

    ws.on('close', () => {
      console.log(`[WebSocket] Client disconnected: ${clientIp}`);
      clients.delete(ws);
      clearInterval(heartbeatInterval);
      
      // Stop polling if no clients left
      if (clients.size === 0) {
        stopPolling();
      }
    });

    ws.on('error', (err) => {
      console.error(`[WebSocket] Client error:`, err.message);
    });
  });

  console.log('[WebSocket] Server initialized on /ws');

  return {
    wss,
    getStats: () => ({
      clients: clients.size,
      polling: !!pollInterval,
      lastUpdate: lastAgentsData.length > 0 ? Math.max(...lastAgentsData.map(a => a.lastUpdate)) : null
    })
  };
}
