import { useState } from "react";

const API_URL = window.location.origin;

interface RunAgentResponse {
  success: boolean;
  message: string;
  output?: string;
  error?: string;
}

export function useRunAgent() {
  const [runningAgents, setRunningAgents] = useState<Set<string>>(new Set());
  const [successAgents, setSuccessAgents] = useState<Set<string>>(new Set());
  const [error, setError] = useState<Error | null>(null);

  const runAgent = async (agentId: string) => {
    setError(null);
    setRunningAgents((prev) => new Set(prev).add(agentId));

    try {
      const response = await fetch(`${API_URL}/api/agents/${agentId}/run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data: RunAgentResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to start agent");
      }

      // Mark as success
      setSuccessAgents((prev) => new Set(prev).add(agentId));

      // Remove from success state after 2s
      setTimeout(() => {
        setSuccessAgents((prev) => {
          const next = new Set(prev);
          next.delete(agentId);
          return next;
        });
      }, 2000);

      return data;
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Unknown error");
      setError(error);
      throw error;
    } finally {
      // Remove from running state after 2s
      setTimeout(() => {
        setRunningAgents((prev) => {
          const next = new Set(prev);
          next.delete(agentId);
          return next;
        });
      }, 2000);
    }
  };

  return {
    runAgent,
    isRunning: (agentId: string) => runningAgents.has(agentId),
    isSuccess: (agentId: string) => successAgents.has(agentId),
    error,
  };
}
