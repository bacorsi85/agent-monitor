import { useState, useEffect } from 'react';
import OfficeView from '../components/OfficeView';
import './TableOrderProject.css';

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

type ViewMode = 'organigrama' | 'office';

const TableOrderProject = () => {
  const [agents, setAgents] = useState<TableOrderAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('organigrama');
  const [selectedPhase, setSelectedPhase] = useState<number>(1);

  useEffect(() => {
    const fetchAgents = async () => {
      try {
        const res = await fetch('/api/tableorder/agents');
        if (!res.ok) throw new Error('Failed to fetch agents');
        const data = await res.json();
        setAgents(data);
        setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setLoading(false);
      }
    };

    fetchAgents();
    const interval = setInterval(fetchAgents, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="loading">Loading TableOrder agents...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  const agentsByPhase = agents.filter(a => a.phase === selectedPhase);
  const agentsByDomain = agentsByPhase.reduce((acc, agent) => {
    const domain = agent.domain || 'unknown';
    if (!acc[domain]) acc[domain] = [];
    acc[domain].push(agent);
    return acc;
  }, {} as Record<string, TableOrderAgent[]>);

  const orchestrator = agents.find(a => a.name === 'Orchestrator');

  const stats = {
    total: agents.length,
    working: agents.filter(a => a.lastStatus === 'ok' && a.enabled).length,
    idle: agents.filter(a => a.enabled && !a.lastStatus).length,
    errors: agents.filter(a => a.consecutiveErrors > 0).length,
  };

  return (
    <div className="tableorder-project">
      <header className="project-header">
        <div className="header-content">
          <h1>🍽️ TableOrder Project</h1>
          <div className="stats-bar">
            <div className="stat">{stats.total} Total</div>
            <div className="stat stat-working">{stats.working} Working</div>
            <div className="stat stat-idle">{stats.idle} Idle</div>
            <div className="stat stat-error">{stats.errors} Errors</div>
          </div>
        </div>
        <nav className="view-tabs">
          <button
            className={viewMode === 'organigrama' ? 'active' : ''}
            onClick={() => setViewMode('organigrama')}
          >
            📊 Organigrama
          </button>
          <button
            className={viewMode === 'office' ? 'active' : ''}
            onClick={() => setViewMode('office')}
          >
            🏢 Oficina Virtual
          </button>
        </nav>
      </header>

      {viewMode === 'organigrama' ? (
        <div className="organigrama-view">
          <div className="phase-selector">
            <button
              className={selectedPhase === 1 ? 'active' : ''}
              onClick={() => setSelectedPhase(1)}
            >
              Fase 1 (MVP)
            </button>
            <button
              className={selectedPhase === 2 ? 'active' : ''}
              onClick={() => setSelectedPhase(2)}
            >
              Fase 2 (Escala)
            </button>
            <button
              className={selectedPhase === 3 ? 'active' : ''}
              onClick={() => setSelectedPhase(3)}
            >
              Fase 3 (Expansión)
            </button>
          </div>

          <div className="organigrama">
            {orchestrator && (
              <div className="orchestrator-node">
                <AgentCard agent={orchestrator} />
              </div>
            )}

            <div className="domains">
              {Object.entries(agentsByDomain).map(([domain, domainAgents]) => (
                <div key={domain} className="domain">
                  <h3>{formatDomain(domain)}</h3>
                  <div className="domain-agents">
                    {domainAgents.map(agent => (
                      <AgentCard key={agent.id} agent={agent} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <OfficeView agents={agents} />
      )}
    </div>
  );
};

interface AgentCardProps {
  agent: TableOrderAgent;
}

const AgentCard = ({ agent }: AgentCardProps) => {
  const status = getAgentStatus(agent);
  const statusIcon = {
    working: '🟢',
    idle: '🟡',
    error: '🔴',
    inactive: '⚫',
  }[status];

  return (
    <div className={`agent-card agent-card-${status}`}>
      <div className="agent-header">
        <span className="agent-name">{agent.name}</span>
        <span className="status-indicator" title={status}>{statusIcon}</span>
      </div>
      <div className="agent-meta">
        <div className="priority">{getPriorityIcon(agent.priority)} {agent.priority}</div>
        {agent.enabled ? (
          <div className="schedule">{agent.scheduleHuman}</div>
        ) : (
          <div className="disabled">Disabled</div>
        )}
      </div>
      {agent.lastRunAt && (
        <div className="last-run">
          Last run: {formatRelativeTime(agent.lastRunAt)}
        </div>
      )}
      {agent.consecutiveErrors > 0 && (
        <div className="errors">
          {agent.consecutiveErrors} consecutive error{agent.consecutiveErrors > 1 ? 's' : ''}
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
    // If last run was < 10 min ago, consider it working
    if (now - lastRun < 10 * 60 * 1000) return 'working';
  }
  return 'idle';
}

function getPriorityIcon(priority: string): string {
  switch (priority) {
    case 'critical': return '🔴';
    case 'high': return '🟠';
    case 'medium': return '🟡';
    case 'low': return '🔵';
    default: return '⚪';
  }
}

function formatDomain(domain: string): string {
  const map: Record<string, string> = {
    'producto-tech': '🛠️ Producto & Tech',
    'go-to-market': '🚀 Go-to-Market',
    'operaciones': '⚙️ Operaciones & Soporte',
    'business-intelligence': '📊 Business Intelligence',
    'coordination': '🧠 Coordinación',
  };
  return map[domain] || domain;
}

function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export default TableOrderProject;
