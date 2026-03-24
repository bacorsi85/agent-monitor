import { useState } from 'react';
import { useAgents } from '../hooks/useAgents';
import type { AgentFilter } from '../hooks/useAgents';
import { AgentCard } from './AgentCard';

export function Dashboard() {
  const [filter, setFilter] = useState<AgentFilter>('all');
  const { agents, stats, isLoading, error, isConnected, connectionMode, lastUpdate } = useAgents(filter);

  if (isLoading) {
    return (
      <div style={{ padding: '20px', color: '#fff' }}>
        <h1>🔄 Loading agents...</h1>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '20px', color: '#f44336' }}>
        <h1>❌ Error</h1>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#0a0a0a',
      color: '#fff',
      padding: '20px',
    }}>
      {/* Header */}
      <header style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <h1 style={{ margin: 0, fontSize: '32px' }}>
            🔥 Agent Monitor
          </h1>
          <ConnectionStatus 
            isConnected={isConnected} 
            mode={connectionMode} 
            lastUpdate={lastUpdate}
          />
        </div>
        <p style={{ margin: 0, color: '#888' }}>
          Unified dashboard for OpenClaw & Claude Code agents
        </p>
      </header>

      {/* Stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: '12px',
        marginBottom: '24px',
      }}>
        <StatCard label="Total" value={stats.total} color="#2196F3" />
        <StatCard label="Running" value={stats.running} color="#4CAF50" />
        <StatCard label="Waiting" value={stats.waiting} color="#FFC107" />
        <StatCard label="Completed" value={stats.completed} color="#2196F3" />
        <StatCard label="Failed" value={stats.failed} color="#f44336" />
      </div>

      {/* Filters */}
      <div style={{ marginBottom: '24px', display: 'flex', gap: '12px' }}>
        <FilterButton
          active={filter === 'all'}
          onClick={() => setFilter('all')}
          icon="🔮"
          label={`All (${stats.total})`}
        />
        <FilterButton
          active={filter === 'openclaw'}
          onClick={() => setFilter('openclaw')}
          icon="🔥"
          label={`OpenClaw (${stats.openclaw})`}
        />
        <FilterButton
          active={filter === 'claude-code'}
          onClick={() => setFilter('claude-code')}
          icon="🤖"
          label={`Claude Code (${stats.claude})`}
        />
      </div>

      {/* Agent List */}
      <div>
        {agents.length === 0 ? (
          <EmptyState filter={filter} />
        ) : (
          agents.map(agent => (
            <AgentCard
              key={agent.id}
              agent={agent}
              onViewLogs={(a) => console.log('View logs:', a)}
              onStop={(a) => console.log('Stop agent:', a)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{
      backgroundColor: '#1a1a1a',
      border: `2px solid ${color}`,
      borderRadius: '8px',
      padding: '16px',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: '28px', fontWeight: 'bold', color, marginBottom: '4px' }}>
        {value}
      </div>
      <div style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase' }}>
        {label}
      </div>
    </div>
  );
}

function FilterButton({ 
  active, 
  onClick, 
  icon, 
  label 
}: { 
  active: boolean; 
  onClick: () => void;
  icon: string;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '10px 16px',
        backgroundColor: active ? '#2196F3' : '#1a1a1a',
        border: active ? '2px solid #2196F3' : '2px solid #333',
        borderRadius: '8px',
        color: '#fff',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: active ? 'bold' : 'normal',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      <span style={{ fontSize: '16px' }}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function ConnectionStatus({ 
  isConnected, 
  mode, 
  lastUpdate 
}: { 
  isConnected?: boolean; 
  mode?: string;
  lastUpdate?: number | null;
}) {
  const color = isConnected ? '#4CAF50' : '#FFC107';
  const icon = mode === 'websocket' ? '⚡' : '📡';
  const statusText = mode === 'websocket' ? 'WebSocket' : 'REST API';
  
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '8px 12px',
      backgroundColor: '#1a1a1a',
      borderRadius: '8px',
      border: `2px solid ${color}`,
      fontSize: '12px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ fontSize: '16px' }}>{icon}</span>
        <span style={{ color, fontWeight: 'bold' }}>{statusText}</span>
      </div>
      {lastUpdate && (
        <div style={{ color: '#888' }}>
          {new Date(lastUpdate).toLocaleTimeString()}
        </div>
      )}
    </div>
  );
}

function EmptyState({ filter }: { filter: AgentFilter }) {
  const messages = {
    all: 'No agents running. Start a sub-agent or Claude Code session to see it here.',
    openclaw: 'No OpenClaw sub-agents running. Use `sessions_spawn` to create one.',
    'claude-code': 'No Claude Code sessions found. Start a session with `claude` CLI.',
  };

  return (
    <div style={{
      textAlign: 'center',
      padding: '48px 20px',
      backgroundColor: '#1a1a1a',
      borderRadius: '8px',
      border: '2px dashed #333',
    }}>
      <div style={{ fontSize: '48px', marginBottom: '16px' }}>
        💤
      </div>
      <p style={{ color: '#888', fontSize: '14px', maxWidth: '400px', margin: '0 auto' }}>
        {messages[filter]}
      </p>
    </div>
  );
}
