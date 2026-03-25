import type { Agent, AgentStatus, AgentActivity } from '../types/agent';
import { formatDistanceToNow } from 'date-fns';
import { useRunAgent } from '../hooks/useRunAgent';

interface AgentCardProps {
  agent: Agent;
  onViewLogs?: (agent: Agent) => void;
  onStop?: (agent: Agent) => void;
}

export function AgentCard({ agent, onViewLogs, onStop }: AgentCardProps) {
  const { runAgent, isRunning, isSuccess } = useRunAgent();
  const statusColor = getStatusColor(agent.status);
  const activityIcon = getActivityIcon(agent.activity);
  const sourceIcon = agent.source === 'openclaw' ? '\uD83D\uDD25' : '\uD83E\uDD16';
  const timeAgo = formatDistanceToNow(agent.lastActivity, { addSuffix: true });
  const hasCron = !!agent.cronJob;
  const hasRole = !!agent.sessionRole;
  
  // Show Run Now button for cron jobs that are idle/completed
  const showRunButton = hasCron && (agent.status === 'idle' || agent.status === 'completed');
  const running = isRunning(agent.cronJob?.id || '');
  const success = isSuccess(agent.cronJob?.id || '');
  
  const handleRunNow = () => {
    if (agent.cronJob?.id) {
      runAgent(agent.cronJob.id).catch((err) => {
        console.error('Failed to run agent:', err);
      });
    }
  };

  // Determine display name
  let displayName = agent.project || agent.id.slice(0, 8);
  if (hasCron) {
    displayName = agent.cronJob!.name;
  } else if (hasRole) {
    displayName = agent.sessionRole!.role;
  }

  // Role icon
  let roleIcon = activityIcon;
  if (hasRole && agent.sessionRole!.icon === 'brain') {
    roleIcon = '\uD83E\uDDE0';
  }

  return (
    <div className="agent-card" style={{
      border: `2px solid ${statusColor}`,
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '12px',
      backgroundColor: '#1a1a1a',
      color: '#fff',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <div style={{ flex: 1 }}>
          {/* Header with name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '20px' }}>{sourceIcon}</span>
            <span style={{ fontSize: '20px' }}>{roleIcon}</span>
            <span style={{ fontWeight: 'bold', fontSize: '16px' }}>
              {displayName}
            </span>
            <StatusBadge status={agent.status} />
            {hasCron && agent.cronJob!.consecutiveErrors > 0 && (
              <span style={{
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: '#f44336',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 'bold',
              }}>
                {agent.cronJob!.consecutiveErrors} errors
              </span>
            )}
          </div>

          {/* Session Role Info (for Main Agent, etc.) */}
          {hasRole && !hasCron && (
            <div style={{
              marginBottom: '10px',
              padding: '8px 12px',
              backgroundColor: '#252525',
              borderRadius: '8px',
              borderLeft: '3px solid #ff9800',
            }}>
              <div style={{ fontSize: '12px', color: '#aaa', lineHeight: '1.4' }}>
                {agent.sessionRole!.description}
              </div>
            </div>
          )}

          {/* Cron Job Info */}
          {hasCron && (
            <div style={{
              marginBottom: '10px',
              padding: '8px 12px',
              backgroundColor: '#252525',
              borderRadius: '8px',
              borderLeft: '3px solid #7c4dff',
            }}>
              <div style={{ fontSize: '13px', color: '#bb86fc', marginBottom: '4px', fontWeight: 'bold' }}>
                {'\uD83D\uDD52'} {agent.cronJob!.scheduleHuman}
              </div>
              <div style={{ fontSize: '12px', color: '#aaa', lineHeight: '1.4' }}>
                {agent.cronJob!.description}
              </div>
              {agent.cronJob!.nextRunAt && (
                <div style={{ fontSize: '11px', color: '#666', marginTop: '4px' }}>
                  Proxima ejecucion: {formatDistanceToNow(new Date(agent.cronJob!.nextRunAt), { addSuffix: true })}
                </div>
              )}
            </div>
          )}

          {/* Task (only for sessions without cron or role) */}
          {!hasCron && !hasRole && (
            <div style={{ marginBottom: '8px', color: '#ccc', fontSize: '13px' }}>
              <strong>Task:</strong> {agent.task}
            </div>
          )}

          {/* Metadata */}
          <div style={{ fontSize: '12px', color: '#888', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <span>{'\u23F1\uFE0F'} {timeAgo}</span>
            {agent.model && <span>{'\uD83E\uDD16'} {agent.model}</span>}
            {hasCron && (
              <span style={{ color: '#7c4dff' }}>
                {'\uD83D\uDD04'} cron: {agent.cronJob!.schedule}
              </span>
            )}
            {hasCron && agent.cronJob!.lastStatus && (
              <span style={{ color: agent.cronJob!.lastStatus === 'ok' ? '#4CAF50' : '#f44336' }}>
                Last: {agent.cronJob!.lastStatus}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '8px', marginLeft: '16px' }}>
          {showRunButton && (
            <button
              onClick={handleRunNow}
              disabled={running || success}
              style={{
                padding: '6px 12px',
                backgroundColor: success ? '#4CAF50' : running ? '#555' : '#2196F3',
                border: 'none',
                borderRadius: '4px',
                color: '#fff',
                cursor: running || success ? 'default' : 'pointer',
                fontSize: '12px',
                opacity: running || success ? 0.7 : 1,
                transition: 'all 0.2s',
              }}
              title="Run now"
            >
              {running ? '\u23F3 Running...' : success ? '\u2705 Started!' : '\u25B6\uFE0F Run Now'}
            </button>
          )}
          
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
              {'\uD83D\uDCCB'} Logs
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
              {'\u274C'} Stop
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: AgentStatus }) {
  const config = {
    running: { label: '🟢 Trabajando', color: '#4CAF50' },    // Verde
    waiting: { label: '🟡 Idle', color: '#FFC107' },         // Amarillo
    completed: { label: '🟡 Idle', color: '#FFC107' },       // Amarillo
    failed: { label: '🔴 Error', color: '#f44336' },         // Rojo
    idle: { label: '🟡 Idle', color: '#FFC107' },            // Amarillo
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

function getStatusColor(status: AgentStatus): string {
  switch (status) {
    case 'running': return '#4CAF50';  // 🟢 Verde - Trabajando
    case 'idle': return '#FFC107';     // 🟡 Amarillo - Idle/esperando
    case 'waiting': return '#FFC107';  // 🟡 Amarillo - Esperando
    case 'completed': return '#FFC107'; // 🟡 Amarillo - Completado (idle)
    case 'failed': return '#f44336';   // 🔴 Rojo - Error/not working
    default: return '#FFC107';         // 🟡 Amarillo por defecto
  }
}

function getActivityIcon(activity: AgentActivity): string {
  switch (activity) {
    case 'coding': return '\u2328\uFE0F';
    case 'reading': return '\uD83D\uDCD6';
    case 'executing': return '\u2699\uFE0F';
    case 'thinking': return '\uD83E\uDDE0';
    case 'waiting_input': return '\u23F8\uFE0F';
    default: return '\uD83D\uDCA4';
  }
}
