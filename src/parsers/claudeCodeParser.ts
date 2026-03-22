import type { ClaudeCodeAgent, AgentStatus, AgentActivity } from '../types/agent';

// NOTE: This parser requires Node.js fs/path/os modules.
// It CANNOT run in the browser directly.
// 
// To use Claude Code integration:
// - Option A: Create a backend service (Express + WebSocket) - see NEXT_STEPS.md
// - Option B: Use Electron wrapper
// - Option C: Build as VS Code extension
//
// This is a stub implementation for type checking.
// The real implementation should run on the backend.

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
 * STUB: Claude Code watcher (backend only)
 * 
 * This class should be instantiated on a Node.js backend service.
 * It watches ~/.claude/projects/*.jsonl files and emits updates via WebSocket.
 */
export class ClaudeCodeWatcher {
  private listeners: ((sessions: ClaudeSession[]) => void)[] = [];

  constructor() {
    console.warn(
      'ClaudeCodeWatcher: This is a stub. File watching requires a Node.js backend. ' +
      'See NEXT_STEPS.md for implementation guide.'
    );
  }

  public subscribe(listener: (sessions: ClaudeSession[]) => void) {
    this.listeners.push(listener);
    
    // Immediately notify with empty state
    listener([]);
    
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public destroy() {
    this.listeners = [];
  }
}

/**
 * Maps Claude Code session to Agent interface
 */
export function mapClaudeSessionToAgent(session: ClaudeSession): ClaudeCodeAgent {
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

// NOTE: The full implementation with fs.watch is in the git history.
// To restore it for backend use, check commit 78b0d5f
