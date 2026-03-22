import type { Agent, AgentStatus, AgentActivity } from '../types/agent';
import { formatDistanceToNow } from 'date-fns';

interface AgentCardProps {
  agent: Agent;
  onViewLogs?: (agent: Agent) => void;
  onStop?: (agent: Agent) => void;
}

export function AgentCard({ agent, onViewLogs, onStop }: AgentCardProps) {
  const statusColor = getStatusColor(agent.status);
  const activityIcon = getActivityIcon(agent.activity);
  const sourceIcon = agent.source === 'openclaw' ? '🔥' : '🤖';
  
  const timeAgo = formatDistanceToNow(agent.lastActivity, { addSuffix: true });

  return (
    <div className="agent-card" style={{
      border: `2px solid ${statusColor}`,
      borderRadius: '8px',
      padding: '16px',
      marginBottom: '12px',
      backgroundColor: '#1a1a1a',
      color: '#fff',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <div style={{ flex: 1 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '20px' }}>{sourceIcon}</span>
            <span style={{ fontSize: '20px' }}>{activityIcon}</span>
            <span style={{ fontWeight: 'bold', fontSize: '16px' }}>
              {agent.project || agent.id.slice(0, 8)}
            </span>
            <StatusBadge status={agent.status} />
          </div>

          {/* Task */}
          <div style={{ marginBottom: '8px', color: '#ccc' }}>
            <strong>Task:</strong> {agent.task}
          </div>

          {/* Metadata */}
          <div style={{ fontSize: '12px', color: '#888', display: 'flex', gap: '16px' }}>
            <span>⏱️ {timeAgo}</span>
            {agent.model && <span>🤖 {agent.model}</span>}
            {agent.source === 'claude-code' && agent.branch && (
              <span>🌿 {agent.branch}</span>
            )}
          </div>

          {/* Context Window (Claude Code only) */}
          {agent.source === 'claude-code' && agent.contextWindow && (
            <div style={{ marginTop: '8px' }}>
              <div style={{ fontSize: '11px', color: '#888', marginBottom: '4px' }}>
                Context: {agent.contextWindow.used} / {agent.contextWindow.total} tokens
              </div>
              <ProgressBar 
                value={agent.contextWindow.used} 
                max={agent.contextWindow.total}
                color="#4CAF50"
              />
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
          {onViewLogs && (
            <button
              onClick={() => onViewLogs(agent)}
              style={{
                padding: '6px 12px',
                backgroundColor: '#333',
                border: '1px solid #555',
                borderRadius: '4px',
                color: '#fff',
                cursor: 'pointer',
                fontSize: '12px',
              }}
            >
              📋 Logs
            </button>
          )}
          
          {onStop && agent.status === 'running' && (
            <button
              onClick={() => onStop(agent)}
              style={{
                padding: '6px 12px',
                backgroundColor: '#d32f2f',
                border: 'none',
                borderRadius: '4px',
                color: '#fff',
                cursor: 'pointer',
                fontSize: '12px',
              }}
            >
              ❌ Stop
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: AgentStatus }) {
  const config = {
    running: { label: 'Running', color: '#4CAF50' },
    waiting: { label: 'Waiting', color: '#FFC107' },
    completed: { label: 'Completed', color: '#2196F3' },
    failed: { label: 'Failed', color: '#f44336' },
    idle: { label: 'Idle', color: '#9E9E9E' },
  };

  const { label, color } = config[status];

  return (
    <span style={{
      padding: '2px 8px',
      borderRadius: '12px',
      backgroundColor: color,
      color: '#fff',
      fontSize: '11px',
      fontWeight: 'bold',
    }}>
      {label}
    </span>
  );
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const percentage = (value / max) * 100;

  return (
    <div style={{
      width: '100%',
      height: '6px',
      backgroundColor: '#333',
      borderRadius: '3px',
      overflow: 'hidden',
    }}>
      <div style={{
        width: `${percentage}%`,
        height: '100%',
        backgroundColor: color,
        transition: 'width 0.3s ease',
      }} />
    </div>
  );
}

function getStatusColor(status: AgentStatus): string {
  switch (status) {
    case 'running': return '#4CAF50';
    case 'waiting': return '#FFC107';
    case 'completed': return '#2196F3';
    case 'failed': return '#f44336';
    default: return '#9E9E9E';
  }
}

function getActivityIcon(activity: AgentActivity): string {
  switch (activity) {
    case 'coding': return '⌨️';
    case 'reading': return '📖';
    case 'executing': return '⚙️';
    case 'thinking': return '🧠';
    case 'waiting_input': return '⏸️';
    default: return '💤';
  }
}
