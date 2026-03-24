import { useState, useEffect, useCallback } from 'react';
import type { OpenClawAgent, AgentStatus, AgentActivity, CronJobInfo, SessionRoleInfo } from '../types/agent';

interface SubAgentListItem {
  sessionKey: string;
  label?: string;
  task: string;
  status: string;
  activity: string;
  model?: string;
  spawnedAt: string;
  lastMessageAt?: string;
  lastModified?: string;
  cronJob?: CronJobInfo;
  sessionRole?: SessionRoleInfo;
}

export function useOpenClawAgents() {
  const [agents, setAgents] = useState<OpenClawAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAgents = useCallback(async () => {
    try {
      const response = await fetch('/api/openclaw/subagents');

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data: SubAgentListItem[] = await response.json();

      const mappedAgents: OpenClawAgent[] = data.map(item => ({
        id: item.sessionKey,
        source: 'openclaw' as const,
        sessionKey: item.sessionKey,
        label: item.label,
        task: item.task,
        status: mapStatus(item.status),
        activity: mapActivity(item.activity),
        model: item.model || undefined,
        startedAt: new Date(item.spawnedAt),
        lastActivity: item.lastMessageAt
          ? new Date(item.lastMessageAt)
          : new Date(item.spawnedAt),
        cronJob: item.cronJob,
        sessionRole: item.sessionRole,
      }));

      setAgents(mappedAgents);
      setError(null);
    } catch (err) {
      console.error('Error fetching OpenClaw agents:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAgents();
    const intervalId = setInterval(fetchAgents, 5000);
    return () => clearInterval(intervalId);
  }, [fetchAgents]);

  return { agents, isLoading, error, refresh: fetchAgents };
}

function mapStatus(status: string): AgentStatus {
  switch (status) {
    case 'running': return 'running';
    case 'waiting': return 'waiting';
    case 'completed': return 'completed';
    case 'failed': return 'failed';
    default: return 'idle';
  }
}

function mapActivity(activity: string): AgentActivity {
  switch (activity) {
    case 'coding': return 'coding';
    case 'reading': return 'reading';
    case 'executing': return 'executing';
    case 'thinking': return 'thinking';
    case 'waiting_input': return 'waiting_input';
    default: return 'idle';
  }
}
