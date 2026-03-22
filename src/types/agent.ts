// Agent types for unified monitoring

export type AgentSource = 'openclaw' | 'claude-code';

export type AgentStatus = 
  | 'running'
  | 'waiting'
  | 'completed'
  | 'failed'
  | 'idle';

export type AgentActivity = 
  | 'coding'
  | 'reading'
  | 'executing'
  | 'thinking'
  | 'waiting_input'
  | 'idle';

export interface BaseAgent {
  id: string;
  source: AgentSource;
  status: AgentStatus;
  activity: AgentActivity;
  task: string;
  startedAt: Date;
  lastActivity: Date;
  project?: string;
}

export interface OpenClawAgent extends BaseAgent {
  source: 'openclaw';
  sessionKey: string;
  label?: string;
  agentId?: string;
  model?: string;
}

export interface ClaudeCodeAgent extends BaseAgent {
  source: 'claude-code';
  sessionId: string;
  projectPath: string;
  model?: string;
  branch?: string;
  contextWindow?: {
    used: number;
    total: number;
  };
}

export type Agent = OpenClawAgent | ClaudeCodeAgent;

export interface AgentLog {
  timestamp: Date;
  type: 'info' | 'error' | 'tool_use' | 'output';
  message: string;
  data?: any;
}
