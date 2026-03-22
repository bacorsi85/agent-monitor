import { ClaudeCodeAgent, AgentStatus, AgentActivity, AgentLog } from '../types/agent';
import * as fs from 'fs';
import * as path from 'path';
import { homedir } from 'os';

const CLAUDE_PROJECTS_DIR = path.join(homedir(), '.claude', 'projects');

interface JSONLEntry {
  timestamp: string;
  type: 'tool_use' | 'tool_result' | 'message' | 'thinking' | 'error';
  content?: any;
  tool?: string;
  status?: string;
}

export interface ClaudeSession {
  sessionId: string;
  projectPath: string;
  projectName: string;
  logs: JSONLEntry[];
  lastActivity: Date;
  model?: string;
}

/**
 * Watches Claude Code project directory for active sessions
 */
export class ClaudeCodeWatcher {
  private sessions = new Map<string, ClaudeSession>();
  private watchers = new Map<string, fs.FSWatcher>();
  private listeners: ((sessions: ClaudeSession[]) => void)[] = [];

  constructor() {
    this.initialize();
  }

  private initialize() {
    if (!fs.existsSync(CLAUDE_PROJECTS_DIR)) {
      console.warn(`Claude Code projects directory not found: ${CLAUDE_PROJECTS_DIR}`);
      return;
    }

    // Watch for new projects
    this.watchProjectsDirectory();
    
    // Scan existing projects
    this.scanExistingProjects();
  }

  private watchProjectsDirectory() {
    try {
      fs.watch(CLAUDE_PROJECTS_DIR, { recursive: false }, (eventType, filename) => {
        if (eventType === 'rename' && filename) {
          const projectPath = path.join(CLAUDE_PROJECTS_DIR, filename);
          if (fs.existsSync(projectPath) && fs.statSync(projectPath).isDirectory()) {
            this.scanProject(projectPath);
          }
        }
      });
    } catch (error) {
      console.error('Error watching projects directory:', error);
    }
  }

  private scanExistingProjects() {
    try {
      const projects = fs.readdirSync(CLAUDE_PROJECTS_DIR);
      
      for (const projectHash of projects) {
        const projectPath = path.join(CLAUDE_PROJECTS_DIR, projectHash);
        if (fs.statSync(projectPath).isDirectory()) {
          this.scanProject(projectPath);
        }
      }
    } catch (error) {
      console.error('Error scanning existing projects:', error);
    }
  }

  private scanProject(projectPath: string) {
    try {
      const files = fs.readdirSync(projectPath);
      
      for (const file of files) {
        if (file.endsWith('.jsonl')) {
          const sessionId = path.basename(file, '.jsonl');
          this.watchSession(projectPath, sessionId);
        }
      }
    } catch (error) {
      console.error(`Error scanning project ${projectPath}:`, error);
    }
  }

  private watchSession(projectPath: string, sessionId: string) {
    const filePath = path.join(projectPath, `${sessionId}.jsonl`);
    
    if (this.watchers.has(sessionId)) {
      return; // Already watching
    }

    try {
      // Initial read
      this.readSessionFile(projectPath, sessionId);

      // Watch for changes
      const watcher = fs.watch(filePath, () => {
        this.readSessionFile(projectPath, sessionId);
      });

      this.watchers.set(sessionId, watcher);
    } catch (error) {
      console.error(`Error watching session ${sessionId}:`, error);
    }
  }

  private readSessionFile(projectPath: string, sessionId: string) {
    const filePath = path.join(projectPath, `${sessionId}.jsonl`);
    
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.trim().split('\n').filter(line => line.trim());
      
      const logs: JSONLEntry[] = lines.map(line => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      }).filter((entry): entry is JSONLEntry => entry !== null);

      const session: ClaudeSession = {
        sessionId,
        projectPath,
        projectName: path.basename(projectPath),
        logs,
        lastActivity: logs.length > 0 
          ? new Date(logs[logs.length - 1].timestamp)
          : new Date(),
      };

      this.sessions.set(sessionId, session);
      this.notifyListeners();
    } catch (error) {
      console.error(`Error reading session file ${filePath}:`, error);
    }
  }

  private notifyListeners() {
    const sessions = Array.from(this.sessions.values());
    this.listeners.forEach(listener => listener(sessions));
  }

  public subscribe(listener: (sessions: ClaudeSession[]) => void) {
    this.listeners.push(listener);
    
    // Immediately notify with current state
    listener(Array.from(this.sessions.values()));
    
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public destroy() {
    this.watchers.forEach(watcher => watcher.close());
    this.watchers.clear();
    this.sessions.clear();
  }
}

/**
 * Maps Claude Code session to Agent interface
 */
export function mapClaudeSessionToAgent(session: ClaudeSession): ClaudeCodeAgent {
  const lastLog = session.logs[session.logs.length - 1];
  
  return {
    id: session.sessionId,
    source: 'claude-code',
    sessionId: session.sessionId,
    projectPath: session.projectPath,
    project: session.projectName,
    task: inferTaskFromLogs(session.logs),
    status: inferStatusFromLogs(session.logs),
    activity: inferActivityFromLogs(session.logs),
    startedAt: session.logs.length > 0 
      ? new Date(session.logs[0].timestamp)
      : new Date(),
    lastActivity: session.lastActivity,
    model: session.model,
  };
}

function inferTaskFromLogs(logs: JSONLEntry[]): string {
  // Look for tool_use entries to infer what the agent is working on
  const recentToolUses = logs
    .filter(log => log.type === 'tool_use')
    .slice(-5);
  
  if (recentToolUses.length === 0) {
    return 'Idle';
  }

  const lastTool = recentToolUses[recentToolUses.length - 1];
  
  switch (lastTool.tool) {
    case 'edit_file':
    case 'write_file':
      return 'Editing code';
    case 'read_file':
      return 'Reading files';
    case 'execute':
    case 'bash':
      return 'Running commands';
    case 'search':
      return 'Searching codebase';
    default:
      return lastTool.tool || 'Working';
  }
}

function inferStatusFromLogs(logs: JSONLEntry[]): AgentStatus {
  if (logs.length === 0) return 'idle';
  
  const lastLog = logs[logs.length - 1];
  const timeSinceLastActivity = Date.now() - new Date(lastLog.timestamp).getTime();
  
  // If no activity for 5 minutes, consider idle
  if (timeSinceLastActivity > 5 * 60 * 1000) {
    return 'idle';
  }
  
  if (lastLog.type === 'error') {
    return 'failed';
  }
  
  if (lastLog.status === 'waiting') {
    return 'waiting';
  }
  
  return 'running';
}

function inferActivityFromLogs(logs: JSONLEntry[]): AgentActivity {
  if (logs.length === 0) return 'idle';
  
  const recentLogs = logs.slice(-3);
  
  for (const log of recentLogs.reverse()) {
    switch (log.type) {
      case 'tool_use':
        switch (log.tool) {
          case 'edit_file':
          case 'write_file':
            return 'coding';
          case 'read_file':
            return 'reading';
          case 'execute':
          case 'bash':
            return 'executing';
          default:
            return 'thinking';
        }
      case 'thinking':
        return 'thinking';
      case 'error':
        return 'idle';
    }
  }
  
  return 'idle';
}
