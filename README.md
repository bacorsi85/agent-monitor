# 🔥 Agent Monitor

Unified dashboard for monitoring OpenClaw sub-agents and Claude Code CLI sessions in real-time.

## Features

- **Hybrid monitoring**: OpenClaw + Claude Code in one dashboard
- **Real-time updates**: Auto-refresh every 5 seconds
- **Status visualization**: See what each agent is doing at a glance
- **Filtering**: View all agents or filter by source
- **Activity tracking**: Icons show current activity (coding, reading, executing, etc.)
- **Context window monitoring**: Track Claude Code token usage

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:5173
```

## Architecture

### Data Sources

1. **OpenClaw Sub-Agents**
   - Polls `subagents list` every 5 seconds via Gateway API
   - Hook: `src/hooks/useOpenClawAgents.ts`

2. **Claude Code CLI Sessions**
   - Watches `~/.claude/projects/*.jsonl` files
   - Parser: `src/parsers/claudeCodeParser.ts`
   - Hook: `src/hooks/useClaudeCodeAgents.ts`

### Components

- **Dashboard** (`src/components/Dashboard.tsx`): Main view with stats and filters
- **AgentCard** (`src/components/AgentCard.tsx`): Individual agent display

### Hooks

- **useAgents** (`src/hooks/useAgents.ts`): Combines both data sources
- **useOpenClawAgents**: OpenClaw sub-agents monitoring
- **useClaudeCodeAgents**: Claude Code sessions monitoring

## Integration Status

### ✅ Completed

- TypeScript types for agents
- Claude Code JSONL parser
- OpenClaw sub-agents hook (structure ready)
- Dashboard UI with filtering
- Agent card component
- Stats display

### 🚧 Needs Implementation

1. **OpenClaw Gateway API Integration**
   - Currently mocked in `useOpenClawAgents.ts`
   - Need to implement actual API calls to OpenClaw Gateway
   - Endpoint: `/api/openclaw/subagents` (or direct Gateway connection)

2. **Claude Code File Watching (Browser Limitation)**
   - `fs.watch` doesn't work in browser
   - Options:
     - **A) Electron wrapper** (recommended for desktop app)
     - **B) Backend service** (Node.js server that watches files + WebSocket)
     - **C) VS Code extension** (like original Pixel Agents)

## Recommended Next Steps

### Option 1: Backend Service (Quickest)

Create a simple Express server:

```typescript
// server/index.ts
import express from 'express';
import { ClaudeCodeWatcher } from '../src/parsers/claudeCodeParser';
import { WebSocketServer } from 'ws';

const app = express();
const wss = new WebSocketServer({ port: 8080 });

const watcher = new ClaudeCodeWatcher();

watcher.subscribe((sessions) => {
  wss.clients.forEach(client => {
    client.send(JSON.stringify({ type: 'claude-sessions', data: sessions }));
  });
});

app.listen(3001);
```

Then update `useClaudeCodeAgents` to connect via WebSocket instead of direct file watching.

### Option 2: OpenClaw Gateway Integration

Update `useOpenClawAgents.ts`:

```typescript
const response = await fetch('http://localhost:PORT/api/subagents', {
  headers: {
    'Authorization': `Bearer ${OPENCLAW_TOKEN}`
  }
});
```

## Usage

Once integrated:

1. **Start the dashboard**: `npm run dev`
2. **Spawn OpenClaw sub-agent**:
   ```bash
   # In OpenClaw session
   sessions_spawn task="Implement feature X"
   ```
3. **Start Claude Code session**:
   ```bash
   claude --session-id my-task
   ```
4. **Watch the dashboard**: Agents appear automatically!

## Screenshots

### Dashboard View
```
🔥 Agent Monitor
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[Total: 3] [Running: 2] [Waiting: 1]

🔮 All (3)  🔥 OpenClaw (1)  🤖 Claude Code (2)

┌─────────────────────────────────┐
│ 🔥 ⌨️  table-order            🟢│
│ Task: Implementing CartContext  │
│ ⏱️  12 min ago  🤖 sonnet-3.5    │
│ [📋 Logs] [❌ Stop]             │
└─────────────────────────────────┘

┌─────────────────────────────────┐
│ 🤖 📖  finance-dashboard       🟡│
│ Task: Reading files             │
│ ⏱️  2 min ago  🤖 claude-3-opus │
│ [📋 Logs]                       │
└─────────────────────────────────┘
```

## Tech Stack

- **React 18** + **TypeScript**
- **Vite** for build/dev
- **date-fns** for time formatting
- **No external UI library** (custom components)

## License

MIT — Part of Bruno's OpenClaw workspace

---

**Status**: 🚧 Prototype phase — core UI complete, needs backend integration
