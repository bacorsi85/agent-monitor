import { useMemo } from 'react';
import type { Agent } from '../types/agent';
import { useOpenClawAgents } from './useOpenClawAgents';
import { useClaudeCodeAgents } from './useClaudeCodeAgents';

export type AgentFilter = 'all' | 'openclaw' | 'claude-code';

/**
 * Main hook that combines OpenClaw and Claude Code agents
 */
export function useAgents(filter: AgentFilter = 'all') {
  const openclawData = useOpenClawAgents();
  const claudeData = useClaudeCodeAgents();

  const allAgents = useMemo<Agent[]>(() => {
    return [...openclawData.agents, ...claudeData.agents];
  }, [openclawData.agents, claudeData.agents]);

  const filteredAgents = useMemo(() => {
    switch (filter) {
      case 'openclaw':
        return openclawData.agents;
      case 'claude-code':
        return claudeData.agents;
      default:
        return allAgents;
    }
  }, [filter, allAgents, openclawData.agents, claudeData.agents]);

  const isLoading = openclawData.isLoading || claudeData.isLoading;
  const error = openclawData.error || claudeData.error;

  const stats = useMemo(() => ({
    total: allAgents.length,
    openclaw: openclawData.agents.length,
    claude: claudeData.agents.length,
    running: allAgents.filter(a => a.status === 'running').length,
    waiting: allAgents.filter(a => a.status === 'waiting').length,
    completed: allAgents.filter(a => a.status === 'completed').length,
    failed: allAgents.filter(a => a.status === 'failed').length,
  }), [allAgents, openclawData.agents.length, claudeData.agents.length]);

  return {
    agents: filteredAgents,
    allAgents,
    openclawAgents: openclawData.agents,
    claudeAgents: claudeData.agents,
    stats,
    isLoading,
    error,
  };
}
