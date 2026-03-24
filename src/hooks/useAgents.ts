import { useMemo, useState, useEffect } from 'react';
import type { Agent } from '../types/agent';
import { useWebSocket } from './useWebSocket';
import { useOpenClawAgents } from './useOpenClawAgents';

export type AgentFilter = 'all' | 'openclaw' | 'claude-code';

const WS_URL = `ws://${window.location.hostname}:8080/ws`;
const USE_WEBSOCKET = true; // Toggle to enable/disable WebSocket

export function useAgents(filter: AgentFilter = 'all') {
  const [useWS, setUseWS] = useState(USE_WEBSOCKET);
  
  // WebSocket connection
  const ws = useWebSocket({
    url: WS_URL,
    autoReconnect: true,
    reconnectInterval: 3000,
    maxReconnectAttempts: 10,
    onConnect: () => console.log('[useAgents] WebSocket connected'),
    onDisconnect: () => console.log('[useAgents] WebSocket disconnected'),
    onError: (err) => {
      console.error('[useAgents] WebSocket error, falling back to REST:', err);
      setUseWS(false);
    },
  });
  
  // REST fallback
  const restData = useOpenClawAgents();
  
  // Determine which data source to use
  const agents = useMemo(() => {
    if (useWS && ws.isConnected && ws.agents.length > 0) {
      // Use WebSocket data
      return ws.agents;
    }
    // Fallback to REST
    return restData.agents;
  }, [useWS, ws.isConnected, ws.agents, restData.agents]);

  const isLoading = useMemo(() => {
    if (useWS) {
      return ws.isConnecting;
    }
    return restData.isLoading;
  }, [useWS, ws.isConnecting, restData.isLoading]);

  const error = useMemo(() => {
    if (useWS && ws.error && !ws.isConnected) {
      return ws.error;
    }
    return restData.error;
  }, [useWS, ws.error, ws.isConnected, restData.error]);

  const filteredAgents = useMemo(() => {
    if (filter === 'claude-code') return [];
    return agents;
  }, [filter, agents]);

  const stats = useMemo(() => ({
    total: agents.length,
    openclaw: agents.length,
    claude: 0,
    running: agents.filter(a => a.status === 'running').length,
    waiting: agents.filter(a => a.status === 'waiting').length,
    completed: agents.filter(a => a.status === 'completed').length,
    failed: agents.filter(a => a.status === 'failed').length,
  }), [agents]);

  // Log connection status
  useEffect(() => {
    console.log('[useAgents] Status:', {
      mode: useWS ? 'WebSocket' : 'REST',
      connected: ws.isConnected,
      agentCount: agents.length,
      lastUpdate: ws.lastUpdate ? new Date(ws.lastUpdate).toLocaleTimeString() : 'never'
    });
  }, [useWS, ws.isConnected, agents.length, ws.lastUpdate]);

  return {
    agents: filteredAgents,
    allAgents: agents,
    openclawAgents: agents,
    claudeAgents: [] as Agent[],
    stats,
    isLoading,
    error,
    isConnected: useWS ? ws.isConnected : true,
    connectionMode: useWS && ws.isConnected ? 'websocket' : 'rest',
    lastUpdate: ws.lastUpdate,
  };
}
