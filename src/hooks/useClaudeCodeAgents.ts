import { useState, useEffect } from 'react';
import type { ClaudeCodeAgent } from '../types/agent';
import type { ClaudeSession } from '../parsers/claudeCodeParser';
import { ClaudeCodeWatcher, mapClaudeSessionToAgent } from '../parsers/claudeCodeParser';

/**
 * Hook to monitor Claude Code CLI sessions via JSONL file watching
 */
export function useClaudeCodeAgents() {
  const [agents, setAgents] = useState<ClaudeCodeAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let watcher: ClaudeCodeWatcher | null = null;

    try {
      watcher = new ClaudeCodeWatcher();
      
      const unsubscribe = watcher.subscribe((sessions: ClaudeSession[]) => {
        const mappedAgents = sessions.map(mapClaudeSessionToAgent);
        setAgents(mappedAgents);
        setIsLoading(false);
      });

      return () => {
        unsubscribe();
        if (watcher) {
          watcher.destroy();
        }
      };
    } catch (err) {
      console.error('Error initializing Claude Code watcher:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize Claude Code watcher');
      setIsLoading(false);
    }
  }, []);

  return { agents, isLoading, error };
}
