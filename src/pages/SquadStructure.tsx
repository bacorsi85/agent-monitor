import { useEffect, useState } from 'react';

interface Squad {
  name: string;
  type: 'feature' | 'bug';
  agents: SquadAgent[];
  sla: string;
  schedule: string;
}

interface SquadAgent {
  id: string;
  name: string;
  role: 'tech' | 'qa';
  status: 'working' | 'idle' | 'failed' | 'disabled';
  currentTicket?: string;
}

export default function SquadStructure() {
  const [squads, setSquads] = useState<Squad[]>([
    {
      name: 'Feature Squad',
      type: 'feature',
      schedule: 'Every 1-2 hours',
      sla: '< 4 hours (READY → DONE)',
      agents: [
        { id: 'feature-tech-1', name: 'Feature Tech #1', role: 'tech', status: 'idle' },
        { id: 'feature-tech-2', name: 'Feature Tech #2', role: 'tech', status: 'idle' },
        { id: 'feature-qa-1', name: 'Feature QA #1', role: 'qa', status: 'idle' },
        { id: 'feature-qa-2', name: 'Feature QA #2', role: 'qa', status: 'idle' },
      ],
    },
    {
      name: 'Bug Squad',
      type: 'bug',
      schedule: 'Every 30 minutes',
      sla: '< 2 hours (READY → DONE)',
      agents: [
        { id: 'bug-fix-1', name: 'Bug Fix #1', role: 'tech', status: 'idle' },
        { id: 'bug-fix-2', name: 'Bug Fix #2', role: 'tech', status: 'idle' },
        { id: 'bug-qa-1', name: 'Bug QA #1', role: 'qa', status: 'idle' },
        { id: 'bug-qa-2', name: 'Bug QA #2', role: 'qa', status: 'idle' },
      ],
    },
  ]);

  // Poll status every 5 seconds
  useEffect(() => {
    const fetchSquadStatus = async () => {
      try {
        const res = await fetch('/api/tableorder/squad-status');
        if (res.ok) {
          const data = await res.json();
          if (data.squads) {
            setSquads(data.squads);
          }
        }
      } catch (err) {
        console.error('Failed to fetch squad status:', err);
      }
    };

    // Fetch immediately on mount
    fetchSquadStatus();

    // Then poll every 5 seconds
    const interval = setInterval(fetchSquadStatus, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#0a0a0a',
      color: '#fff',
      padding: '20px',
    }}>
      <header style={{ marginBottom: '32px' }}>
        <h1 style={{ margin: 0, fontSize: '32px', marginBottom: '8px' }}>
          🏗️ Squad Architecture
        </h1>
        <p style={{ margin: 0, color: '#888' }}>
          Feature Squad + Bug Squad (Parallel Execution)
        </p>
      </header>

      {/* Architecture Diagram */}
      <div style={{
        backgroundColor: '#1a1a1a',
        border: '2px solid #333',
        borderRadius: '12px',
        padding: '24px',
        marginBottom: '24px',
      }}>
        <h2 style={{ marginTop: 0, fontSize: '20px', marginBottom: '16px' }}>
          📊 Architecture Overview
        </h2>
        
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '24px',
        }}>
          {squads.map(squad => (
            <SquadCard key={squad.name} squad={squad} />
          ))}
        </div>
      </div>

      {/* Workflow Diagram */}
      <WorkflowDiagram />

      {/* Metrics */}
      <MetricsSection />
    </div>
  );
}

function SquadCard({ squad }: { squad: Squad }) {
  const squadColor = squad.type === 'feature' ? '#2196F3' : '#FF9800';
  const squadIcon = squad.type === 'feature' ? '🚀' : '🔧';

  return (
    <div style={{
      backgroundColor: '#252525',
      border: `2px solid ${squadColor}`,
      borderRadius: '12px',
      padding: '20px',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '16px',
      }}>
        <span style={{ fontSize: '32px' }}>{squadIcon}</span>
        <div>
          <h3 style={{ margin: 0, fontSize: '20px', color: squadColor }}>
            {squad.name}
          </h3>
          <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>
            {squad.schedule}
          </div>
        </div>
      </div>

      <div style={{
        backgroundColor: '#1a1a1a',
        padding: '12px',
        borderRadius: '8px',
        marginBottom: '16px',
      }}>
        <div style={{ fontSize: '12px', color: '#888', marginBottom: '4px' }}>
          SLA Target
        </div>
        <div style={{ fontSize: '14px', fontWeight: 'bold', color: squadColor }}>
          {squad.sla}
        </div>
      </div>

      <div style={{ marginBottom: '8px', fontSize: '14px', fontWeight: 'bold', color: '#aaa' }}>
        Agents ({squad.agents.length})
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {squad.agents.map(agent => (
          <AgentRow key={agent.id} agent={agent} />
        ))}
      </div>
    </div>
  );
}

function AgentRow({ agent }: { agent: SquadAgent }) {
  const statusColor = 
    agent.status === 'working' ? '#4CAF50' :
    agent.status === 'idle' ? '#FFC107' :
    agent.status === 'failed' ? '#f44336' : '#666';

  const roleIcon = agent.role === 'tech' ? '💻' : '🧪';
  const statusDot = agent.status === 'working' ? '🟢' :
    agent.status === 'idle' ? '🟡' :
    agent.status === 'failed' ? '🔴' : '⚫';

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 12px',
      backgroundColor: '#1a1a1a',
      border: `2px solid ${statusColor}`,
      borderRadius: '8px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '18px' }}>{roleIcon}</span>
        <span style={{ fontSize: '14px', fontWeight: 'bold' }}>
          {agent.name}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {agent.currentTicket && (
          <span style={{
            fontSize: '12px',
            color: '#888',
            backgroundColor: '#333',
            padding: '2px 8px',
            borderRadius: '4px',
          }}>
            {agent.currentTicket}
          </span>
        )}
        <span style={{ fontSize: '14px' }}>{statusDot}</span>
      </div>
    </div>
  );
}

function WorkflowDiagram() {
  return (
    <div style={{
      backgroundColor: '#1a1a1a',
      border: '2px solid #333',
      borderRadius: '12px',
      padding: '24px',
      marginBottom: '24px',
    }}>
      <h2 style={{ marginTop: 0, fontSize: '20px', marginBottom: '20px' }}>
        🔄 Workflow
      </h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Feature Workflow */}
        <div>
          <h3 style={{ fontSize: '16px', color: '#2196F3', marginBottom: '12px' }}>
            🚀 Feature Development
          </h3>
          <WorkflowSteps steps={[
            { label: 'BACKLOG', desc: 'Define acceptance criteria' },
            { label: 'READY', desc: 'Ready for development' },
            { label: 'IN PROGRESS', desc: 'Feature Tech working' },
            { label: 'REVIEW', desc: 'PR created, waiting QA' },
            { label: 'DONE / BACKLOG', desc: 'QA pass/fail' },
          ]} />
        </div>

        {/* Bug Workflow */}
        <div>
          <h3 style={{ fontSize: '16px', color: '#FF9800', marginBottom: '12px' }}>
            🔧 Bug Fix
          </h3>
          <WorkflowSteps steps={[
            { label: 'BUG REPORTED', desc: 'Jira type=Bug' },
            { label: 'READY', desc: 'Triaged & prioritized' },
            { label: 'IN PROGRESS', desc: 'Bug Fix working' },
            { label: 'REVIEW', desc: 'Fix PR created' },
            { label: 'DONE / BACKLOG', desc: 'Smoke test pass/fail' },
          ]} />
        </div>
      </div>
    </div>
  );
}

function WorkflowSteps({ steps }: { steps: Array<{ label: string; desc: string }> }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {steps.map((step, index) => (
        <div key={index}>
          <div style={{
            padding: '12px',
            backgroundColor: '#252525',
            borderLeft: '3px solid #7c4dff',
            borderRadius: '4px',
          }}>
            <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px' }}>
              {step.label}
            </div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              {step.desc}
            </div>
          </div>
          {index < steps.length - 1 && (
            <div style={{
              margin: '4px 0',
              marginLeft: '12px',
              color: '#666',
              fontSize: '16px',
            }}>
              ↓
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function MetricsSection() {
  return (
    <div style={{
      backgroundColor: '#1a1a1a',
      border: '2px solid #333',
      borderRadius: '12px',
      padding: '24px',
    }}>
      <h2 style={{ marginTop: 0, fontSize: '20px', marginBottom: '20px' }}>
        📊 Key Metrics
      </h2>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '16px',
      }}>
        <MetricCard
          label="Feature Velocity"
          value="-- /week"
          color="#2196F3"
          desc="Features completed"
        />
        <MetricCard
          label="Bug Fix Rate"
          value="-- /day"
          color="#FF9800"
          desc="Bugs resolved"
        />
        <MetricCard
          label="Avg Lead Time"
          value="-- hours"
          color="#4CAF50"
          desc="READY → DONE"
        />
        <MetricCard
          label="QA Pass Rate"
          value="-- %"
          color="#9C27B0"
          desc="First attempt"
        />
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  color,
  desc,
}: {
  label: string;
  value: string;
  color: string;
  desc: string;
}) {
  return (
    <div style={{
      backgroundColor: '#252525',
      border: `2px solid ${color}`,
      borderRadius: '8px',
      padding: '16px',
    }}>
      <div style={{ fontSize: '12px', color: '#888', marginBottom: '4px' }}>
        {label}
      </div>
      <div style={{ fontSize: '24px', fontWeight: 'bold', color, marginBottom: '4px' }}>
        {value}
      </div>
      <div style={{ fontSize: '11px', color: '#666' }}>
        {desc}
      </div>
    </div>
  );
}
