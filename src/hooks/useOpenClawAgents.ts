import { useState, useEffect } from 'react';
import { OpenClawAgent, AgentStatus, AgentActivity } from '../types/agent';

interface SubAgentListItem {
  sessionKey: string;
  label?: string;
  task: string;
  status: string;
  spawnedAt: string;
  lastMessageAt?: string;
}

/**
 * Hook to monitor OpenClaw sub-agents via `subagents list` command
 */
export function useOpenClawAgents() {
  const [agents, setAgents] = useState<OpenClawAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    const fetchAgents = async () => {
      try {
        // In production, this would call OpenClaw Gateway API
        // For now, we'll simulate with a command execution
        const response = await fetch('/api/openclaw/subagents');
        
        if (!response.ok) {
          throw new Error('Failed to fetch OpenClaw agents');
        }

        const data: SubAgentListItem[] = await response.json();
        
        const mappedAgents: OpenClawAgent[] = data.map(item => ({
          id: item.sessionKey,
          source: 'openclaw' as const,
          sessionKey: item.sessionKey,
          label: item.label,
          task: item.task,
          status: mapOpenClawStatus(item.status),
          activity: mapOpenClawActivity(item.status),
          startedAt: new Date(item.spawnedAt),
          lastActivity: item.lastMessageAt 
            ? new Date(item.lastMessageAt) 
            : new Date(item.spawnedAt),
        }));

        setAgents(mappedAgents);
        setError(null);
      } catch (err) {
        console.error('Error fetching OpenClaw agents:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        // Keep existing agents on error
      } finally {
        setIsLoading(false);
      }
    };

    // Initial fetch
    fetchAgents();

    // Poll every 5 seconds
    intervalId = setInterval(fetchAgents, 5000);

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  return { agents, isLoading, error };
}

function mapOpenClawStatus(status: string): AgentStatus {
  switch (status.toLowerCase()) {
    case 'running':
    case 'active':
      return 'running';
    case 'waiting':
    case 'paused':
      return 'waiting';
    case 'completed':
    case 'done':
      return 'completed';
    case 'failed':
    case 'error':
      return 'failed';
    default:
      return 'idle';
  }
}

function mapOpenClawActivity(status: string): AgentActivity {
  switch (status.toLowerCase()) {
    case 'running':
      return 'thinking';
    case 'waiting':
      return 'waiting_input';
    case 'completed':
    case 'failed':
      return 'idle';
    default:
      return 'idle';
  }
}
