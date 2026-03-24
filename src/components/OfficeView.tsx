import { useState, useEffect } from 'react';
import './OfficeView.css';

interface TableOrderAgent {
  id: string;
  name: string;
  fullName: string;
  enabled: boolean;
  project: string;
  phase: number;
  priority: string;
  domain: string;
  schedule: string;
  scheduleHuman: string;
  lastStatus: string | null;
  nextRunAt: string | null;
  lastRunAt: string | null;
  consecutiveErrors: number;
  description: string;
}

interface OfficeViewProps {
  agents: TableOrderAgent[];
}

interface ActivityEvent {
  id: string;
  agentName: string;
  action: string;
  timestamp: string;
  status: 'ok' | 'error';
}

const OfficeView = ({ agents }: OfficeViewProps) => {
  const [activities, setActivities] = useState<ActivityEvent[]>([]);

  useEffect(() => {
    // Generate activity feed from agents with recent runs
    const recentActivities = agents
      .filter(a => a.lastRunAt)
      .map(a => ({
        id: a.id,
        agentName: a.name,
        action: a.lastStatus === 'ok' ? 'completed task' : 'encountered error',
        timestamp: a.lastRunAt!,
        status: (a.lastStatus === 'ok' ? 'ok' : 'error') as 'ok' | 'error'
      }))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);
    
    setActivities(recentActivities);
  }, [agents]);

  const orchestrator = agents.find(a => a.name === 'Orchestrator');
  const techTeam = agents.filter(a => a.domain === 'producto-tech' && a.name !== 'Orchestrator');
  const gtmTeam = agents.filter(a => a.domain === 'go-to-market');
  const opsTeam = agents.filter(a => a.domain === 'operaciones');
  const biTeam = agents.filter(a => a.domain === 'business-intelligence');
  const coordinator = agents.filter(a => a.domain === 'coordination' && a.name !== 'Orchestrator');

  return (
    <div className="office-view">
      <div className="office-layout">
        <div className="office-grid">
          {/* Orchestrator - Centro de comando */}
          {orchestrator && (
            <div className="office-section orchestrator-section">
              <h3>🧠 Centro de Comando</h3>
              <div className="desks">
                <AgentDesk agent={orchestrator} size="large" />
              </div>
            </div>
          )}

          {/* Coordinación */}
          {coordinator.length > 0 && (
            <div className="office-section">
              <h3>📋 Coordinación</h3>
              <div className="desks">
                {coordinator.map(agent => (
                  <AgentDesk key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          )}

          {/* Producto & Tech */}
          {techTeam.length > 0 && (
            <div className="office-section">
              <h3>🛠️ Producto & Tech</h3>
              <div className="desks">
                {techTeam.map(agent => (
                  <AgentDesk key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          )}

          {/* Go-to-Market */}
          {gtmTeam.length > 0 && (
            <div className="office-section">
              <h3>🚀 Go-to-Market</h3>
              <div className="desks">
                {gtmTeam.map(agent => (
                  <AgentDesk key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          )}

          {/* Operaciones */}
          {opsTeam.length > 0 && (
            <div className="office-section">
              <h3>⚙️ Operaciones</h3>
              <div className="desks">
                {opsTeam.map(agent => (
                  <AgentDesk key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          )}

          {/* Business Intelligence */}
          {biTeam.length > 0 && (
            <div className="office-section">
              <h3>📊 Business Intelligence</h3>
              <div className="desks">
                {biTeam.map(agent => (
                  <AgentDesk key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="activity-feed">
          <h3>📡 Activity Feed</h3>
          <div className="activity-list">
            {activities.length === 0 ? (
              <div className="no-activity">No recent activity</div>
            ) : (
              activities.map((activity, idx) => (
                <div key={idx} className={`activity-item activity-${activity.status}`}>
                  <div className="activity-agent">{activity.agentName}</div>
                  <div className="activity-action">{activity.action}</div>
                  <div className="activity-time">{formatRelativeTime(activity.timestamp)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface AgentDeskProps {
  agent: TableOrderAgent;
  size?: 'normal' | 'large';
}

const AgentDesk = ({ agent, size = 'normal' }: AgentDeskProps) => {
  const status = getAgentStatus(agent);
  const avatar = getAgentAvatar(agent.name);
  
  return (
    <div className={`agent-desk agent-desk-${size} desk-status-${status}`}>
      <div className="desk-avatar">
        <div className={`avatar avatar-${status}`}>
          {avatar}
        </div>
        <div className={`status-pulse status-pulse-${status}`}></div>
      </div>
      <div className="desk-info">
        <div className="desk-name">{agent.name}</div>
        <div className="desk-status">{getStatusLabel(status)}</div>
      </div>
      {status === 'working' && (
        <div className="desk-activity">
          <div className="activity-dots">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      )}
      {agent.consecutiveErrors > 0 && (
        <div className="desk-error">
          <span className="error-badge">⚠️ {agent.consecutiveErrors}</span>
        </div>
      )}
    </div>
  );
};

function getAgentStatus(agent: TableOrderAgent): 'working' | 'idle' | 'error' | 'inactive' {
  if (!agent.enabled) return 'inactive';
  if (agent.consecutiveErrors > 0) return 'error';
  if (agent.lastStatus === 'ok' && agent.lastRunAt) {
    const lastRun = new Date(agent.lastRunAt).getTime();
    const now = Date.now();
    if (now - lastRun < 10 * 60 * 1000) return 'working';
  }
  return 'idle';
}

function getAgentAvatar(name: string): string {
  const avatarMap: Record<string, string> = {
    'Orchestrator': '🧠',
    'Jira Dispatcher': '📋',
    'Tech Agent': '💻',
    'QA Agent': '🔍',
    'Legal Agent': '⚖️',
    'Growth Agent': '📈',
    'Sales Agent': '💼',
    'Market Intelligence': '🔭',
    'PO Agent': '📝',
    'CX Agent': '🎧',
    'Billing Agent': '💰',
    'Analytics Agent': '📊',
    'NPS Agent': '⭐',
    'Expansion Agent': '🌍',
  };
  return avatarMap[name] || '🤖';
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    working: 'Working',
    idle: 'Idle',
    error: 'Error',
    inactive: 'Inactive',
  };
  return labels[status] || status;
}

function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export default OfficeView;
