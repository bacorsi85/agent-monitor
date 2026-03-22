# 🔥 Agent Monitor - Implementation Log

**Created:** 2026-03-22  
**Developer:** Pheni  
**For:** Bruno (Table Order project context)

---

## What Was Built

A **hybrid agent monitoring dashboard** that can track both:
1. **OpenClaw sub-agents** (via Gateway API polling)
2. **Claude Code CLI sessions** (via JSONL file watching)

---

## File Structure

```
agent-monitor/
├── src/
│   ├── types/
│   │   └── agent.ts              # Unified agent types
│   ├── hooks/
│   │   ├── useAgents.ts          # Main hook (combines both sources)
│   │   ├── useOpenClawAgents.ts  # OpenClaw integration
│   │   └── useClaudeCodeAgents.ts # Claude Code integration
│   ├── parsers/
│   │   └── claudeCodeParser.ts   # JSONL parser (adapted from Pixel Agents)
│   ├── components/
│   │   ├── Dashboard.tsx         # Main dashboard view
│   │   └── AgentCard.tsx         # Individual agent card
│   ├── App.tsx                   # Root component
│   └── index.css                 # Global styles
├── README.md                     # Full documentation
├── NEXT_STEPS.md                 # Integration guide
├── quick-start.sh                # Quick launch script
└── package.json                  # Dependencies
```

---

## Tech Stack

- **React 18** + **TypeScript** (type-safe)
- **Vite** (fast dev server + build)
- **date-fns** (time formatting)
- **Custom components** (no UI library to keep it lightweight)

---

## Features Implemented

### ✅ UI Components

1. **Dashboard**
   - Stats overview (total, running, waiting, completed, failed)
   - Filter buttons (All / OpenClaw / Claude Code)
   - Real-time agent list
   - Empty states with helpful messages

2. **AgentCard**
   - Status badge with color coding
   - Activity icon (⌨️ coding, 📖 reading, ⚙️ executing, etc.)
   - Task description
   - Time tracking (relative: "12 min ago")
   - Model info
   - Branch info (Claude Code)
   - Context window progress bar (Claude Code)
   - Action buttons (Logs, Stop)

### ✅ Data Layer

1. **Types System** (`types/agent.ts`)
   - `AgentSource`: 'openclaw' | 'claude-code'
   - `AgentStatus`: running, waiting, completed, failed, idle
   - `AgentActivity`: coding, reading, executing, thinking, waiting_input, idle
   - `OpenClawAgent`, `ClaudeCodeAgent` with specific fields

2. **OpenClaw Integration** (`hooks/useOpenClawAgents.ts`)
   - Structure ready for Gateway API polling
   - Maps subagent status to unified types
   - 5-second polling interval
   - Error handling

3. **Claude Code Integration** (`hooks/useClaudeCodeAgents.ts`)
   - File watcher for `~/.claude/projects/*.jsonl`
   - Real-time subscription model
   - Parses JSONL entries to infer:
     - Current task (from recent tool_use)
     - Status (from timestamps + log type)
     - Activity (from tool types)
     - Context window usage (if available)

4. **Unified Hook** (`hooks/useAgents.ts`)
   - Combines both sources
   - Provides filtering
   - Calculates stats
   - Single source of truth for components

---

## What's NOT Implemented Yet

### 🚧 Backend Service

The Claude Code parser uses Node.js `fs.watch`, which **doesn't work in browser**.

**Options:**
- A) Backend Node.js server with WebSocket (recommended)
- B) Electron wrapper (desktop app)
- C) VS Code extension (like original Pixel Agents)

See `NEXT_STEPS.md` for implementation guide.

### 🚧 OpenClaw Gateway API

Currently mocked in `useOpenClawAgents.ts`.

**Needs:**
- Gateway URL + auth token
- Endpoint to fetch sub-agents list
- Response mapping to agent types

See `NEXT_STEPS.md` for code examples.

### 🚧 Action Handlers

Buttons are wired but not functional:
- "Logs" button → `console.log` placeholder
- "Stop" button → `console.log` placeholder

**Implementation:**
- Logs: Open modal with agent log stream
- Stop: Call `subagents kill` or terminate Claude session

---

## How to Use (Current State)

### Start the UI

```bash
cd ~/.openclaw/workspace/agent-monitor
./quick-start.sh
# or: npm run dev
```

Opens at http://localhost:5173

### What You'll See

**Without backend integration:**
- Dashboard loads successfully
- Shows empty state messages
- Stats show 0 agents
- Filters work (but no data)

**To see actual agents:**
- Need to complete backend integration (see NEXT_STEPS.md)

---

## Design Decisions

### Why Hybrid (OpenClaw + Claude Code)?

Bruno asked if it could integrate with Claude agents too. Since:
- OpenClaw is his main tool
- But he might use Claude Code CLI for some tasks
- And the concept (monitoring agents) is source-agnostic

A hybrid approach gives maximum flexibility.

### Why Custom Components?

- Keep bundle small
- Dark theme optimized for development workflow
- Full control over styling
- No dependency on UI library versions

### Why Polling + File Watching?

- **OpenClaw**: API-based, polling makes sense
- **Claude Code**: File-based logs, watching is most efficient
- Unified in the hooks layer so components don't care

---

## Next Actions (Priority Order)

### Quick Win: OpenClaw Only

1. Get Gateway URL + token
2. Update `useOpenClawAgents.ts` with real fetch
3. Test with `sessions_spawn`
4. Deploy as OpenClaw-only monitor

**Time:** ~30 min

### Full Implementation: Hybrid

1. Create backend service (Express + WebSocket)
2. Move Claude parser to server
3. Update frontend to consume WebSocket
4. Wire up action handlers
5. Test both sources

**Time:** ~2 hours

### Production Polish

1. Add log viewer modal
2. Implement stop/steer actions
3. Persist layout/filters in localStorage
4. Add notifications for agent failures
5. Deploy to VPS

**Time:** ~4 hours

---

## File Locations

- **Project:** `~/.openclaw/workspace/agent-monitor/`
- **Git repo:** Initialized with initial commit
- **Entry point:** `src/App.tsx`
- **Start script:** `./quick-start.sh`

---

**Status:** ✅ UI prototype complete, ready for backend integration

---

## References

- Original inspiration: [Pixel Agents](https://github.com/pablodelucca/pixel-agents)
- Standalone fork: [pixel-agents-standalone](https://github.com/rolandal/pixel-agents-standalone)
- OpenClaw docs: https://docs.openclaw.ai
