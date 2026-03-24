# 🔥 Agent Monitor

Real-time dashboard for monitoring OpenClaw sub-agents and Claude Code CLI sessions with WebSocket streaming.

## ✨ Features

- **🔴 Real-time WebSocket streaming**: 3-second polling with live updates
- **⚡ Automatic reconnection**: Exponential backoff with fallback to REST API
- **📊 Unified monitoring**: OpenClaw sub-agents + Claude Code sessions
- **🎯 Smart filtering**: View all agents or filter by source
- **🔍 Activity tracking**: Live icons show current activity (coding, reading, executing)
- **⏱️ Cron job monitoring**: Track scheduled tasks and their execution
- **🧠 Session classification**: Automatic detection of main agent, heartbeats, etc.
- **📈 Status visualization**: Running, waiting, completed, failed states

## 🚀 Quick Start

### Development Mode

```bash
# Install dependencies
npm install
cd server && npm install && cd ..

# Start backend (terminal 1)
cd server
npm run dev

# Start frontend (terminal 2)
npm run dev

# Open http://localhost:5173
# WebSocket on ws://localhost:8080/ws
```

### Production Mode

```bash
# Build frontend
npm run build

# Install backend as systemd service
./install-service.sh

# Access at http://localhost:8080
```

## 🏗️ Architecture

### Backend (WebSocket Server)

**Location**: `server/`

- **Node.js + Express** for HTTP server
- **ws library** for WebSocket connections
- **Port**: 8080 (configurable via `PORT` env var)

**Endpoints**:

| Endpoint | Type | Description |
|----------|------|-------------|
| `/ws` | WebSocket | Real-time agent updates (3s polling) |
| `/api/agents` | HTTP GET | Snapshot of current agents (REST fallback) |
| `/api/openclaw/subagents` | HTTP GET | OpenClaw sessions (legacy) |
| `/api/openclaw/crons` | HTTP GET | Cron jobs list |
| `/api/tableorder/agents` | HTTP GET | TableOrder project agents |
| `/api/health` | HTTP GET | Health check + WebSocket stats |

**Data Sources**:

1. **OpenClaw Sessions**: Parses `~/.openclaw/agents/main/sessions/*.jsonl`
2. **Cron Jobs**: Reads `~/.openclaw/cron/jobs.json`
3. **Claude Code** (future): Watches `~/.claude/` (not yet implemented)

**WebSocket Protocol**:

```typescript
// Message types
type Message = {
  type: 'agents_update' | 'heartbeat' | 'pong'
  timestamp: number
  data: Agent[]
}

// Agent structure
type Agent = {
  id: string
  name: string
  source: 'openclaw' | 'claude-code'
  status: 'running' | 'waiting' | 'completed' | 'failed' | 'idle'
  activity: 'coding' | 'reading' | 'executing' | 'thinking' | 'idle'
  domain?: string
  project?: string
  startTime?: number
  lastUpdate?: number
  // ... extended metadata
}
```

**Smart Polling**:

- Starts polling **only when clients connect**
- Stops polling when last client disconnects
- Sends heartbeat every 30 seconds to keep connection alive
- Broadcasts updates every 3 seconds to all connected clients

### Frontend (React + TypeScript)

**Location**: `src/`

**Key Components**:

- **`Dashboard.tsx`**: Main view with real-time stats and filtering
- **`AgentCard.tsx`**: Individual agent display with status/activity
- **`useWebSocket.ts`**: WebSocket hook with auto-reconnect
- **`useAgents.ts`**: Unified hook with WebSocket + REST fallback

**Connection Management**:

1. **Primary**: WebSocket connection (`ws://localhost:8080/ws`)
2. **Fallback**: REST API polling if WebSocket fails
3. **Auto-reconnect**: Exponential backoff (max 10 attempts, up to 30s delay)
4. **Status indicator**: Shows connection mode (⚡ WebSocket or 📡 REST API)

## 📦 Installation

### Prerequisites

- Node.js 18+
- OpenClaw installed and running
- systemd (for production service)

### Install Backend Service

```bash
# Run installation script
./install-service.sh

# Verify service is running
sudo systemctl status agent-monitor-backend.service

# View logs
sudo journalctl -u agent-monitor-backend.service -f
```

### Manual Service Management

```bash
# Start
sudo systemctl start agent-monitor-backend.service

# Stop
sudo systemctl stop agent-monitor-backend.service

# Restart
sudo systemctl restart agent-monitor-backend.service

# Enable auto-start on boot
sudo systemctl enable agent-monitor-backend.service

# Disable auto-start
sudo systemctl disable agent-monitor-backend.service

# View status
sudo systemctl status agent-monitor-backend.service
```

### Log Files

- **stdout**: `/var/log/agent-monitor/backend.log`
- **stderr**: `/var/log/agent-monitor/backend-error.log`
- **systemd journal**: `journalctl -u agent-monitor-backend.service`

## 🧪 Testing

### Test WebSocket Connection

```bash
# Using wscat
npm install -g wscat
wscat -c ws://localhost:8080/ws

# Expected output: agents_update messages every 3s
```

### Test with Cron Jobs

```bash
# In OpenClaw session
cron list

# Create a test cron job
cron add --every 60s --message "Test task" --name "Test Agent"

# Watch dashboard update in real-time
```

### Test with Sub-agents

```bash
# In OpenClaw session
sessions_spawn task="Test monitoring" thinking=low

# Check dashboard immediately shows new agent
```

### Test Reconnection

```bash
# Stop backend
sudo systemctl stop agent-monitor-backend.service

# Watch frontend switch to REST fallback (📡 icon)

# Start backend
sudo systemctl start agent-monitor-backend.service

# Watch frontend reconnect (⚡ icon)
```

## 🔧 Configuration

### Backend Environment Variables

Create `server/.env`:

```bash
PORT=8080
NODE_ENV=production
```

### Frontend WebSocket URL

Edit `src/hooks/useAgents.ts`:

```typescript
const WS_URL = `ws://${window.location.hostname}:8080/ws`;
const USE_WEBSOCKET = true; // Toggle WebSocket on/off
```

## 📊 Monitoring

### Health Check

```bash
curl http://localhost:8080/api/health
```

Response:

```json
{
  "status": "ok",
  "time": "2026-03-23T03:50:00.000Z",
  "websocket": {
    "clients": 2,
    "polling": true,
    "lastUpdate": 1743652200000
  }
}
```

### WebSocket Stats

The `/api/health` endpoint shows:

- **clients**: Number of connected WebSocket clients
- **polling**: Whether backend is actively polling for updates
- **lastUpdate**: Timestamp of last agent data update

## 🔄 Data Flow

```
┌─────────────────┐
│ OpenClaw        │
│ Sessions JSONL  │◄─────┐
└─────────────────┘      │
                         │
┌─────────────────┐      │
│ Cron Jobs JSON  │◄─────┤
└─────────────────┘      │
                         │
                    ┌────▼────────┐
                    │  Backend    │
                    │  Polling    │
                    │  (3s)       │
                    └────┬────────┘
                         │
                    ┌────▼────────┐
                    │  WebSocket  │
                    │  Broadcast  │
                    └────┬────────┘
                         │
              ┌──────────┴──────────┐
              ▼                     ▼
         ┌─────────┐           ┌─────────┐
         │ Client 1│           │ Client 2│
         │ Browser │           │ Browser │
         └─────────┘           └─────────┘
```

## 🛠️ Development

### Project Structure

```
agent-monitor/
├── server/                 # Backend WebSocket server
│   ├── index.js           # Main Express + WS server
│   ├── websocket.js       # WebSocket implementation
│   └── package.json       # Backend dependencies
├── src/                   # Frontend React app
│   ├── components/        # UI components
│   │   ├── Dashboard.tsx
│   │   └── AgentCard.tsx
│   ├── hooks/             # React hooks
│   │   ├── useAgents.ts         # Unified hook
│   │   ├── useWebSocket.ts      # WebSocket client
│   │   └── useOpenClawAgents.ts # REST fallback
│   └── types/
│       └── agent.ts       # TypeScript types
├── agent-monitor-backend.service  # systemd service
├── install-service.sh     # Installation script
└── README.md
```

### Adding New Data Sources

To add Claude Code monitoring:

1. Create parser in `server/websocket.js`:

```javascript
async function parseClaudeCodeSessions() {
  const claudeDir = path.join(os.homedir(), '.claude');
  // Parse JSONL files
  return sessions;
}
```

2. Update `collectAgents()` to include Claude sessions:

```javascript
async function collectAgents() {
  const openclawAgents = await collectOpenClawSessions();
  const claudeAgents = await parseClaudeCodeSessions();
  return [...openclawAgents, ...claudeAgents];
}
```

3. Agent objects automatically broadcast to all clients.

## 🐛 Troubleshooting

### WebSocket won't connect

```bash
# Check if backend is running
sudo systemctl status agent-monitor-backend.service

# Check port is listening
sudo netstat -tlnp | grep 8080

# Check firewall
sudo ufw status
```

### Frontend shows REST mode instead of WebSocket

1. Open browser console
2. Look for `[WebSocket]` logs
3. Common issues:
   - Wrong port in `WS_URL`
   - Backend not running
   - CORS issues (check backend allows origin)

### No agents showing up

```bash
# Check OpenClaw sessions exist
ls -la ~/.openclaw/agents/main/sessions/

# Check cron jobs
cat ~/.openclaw/cron/jobs.json

# Test REST API directly
curl http://localhost:8080/api/agents
```

### Service won't start

```bash
# Check logs
sudo journalctl -u agent-monitor-backend.service -n 50

# Common issues:
# - Port already in use
# - Missing dependencies
# - Wrong Node.js version

# Verify Node version
node --version  # Should be 18+
```

## 📝 TODO

- [ ] Add Claude Code session monitoring
- [ ] Implement agent log viewer
- [ ] Add agent stop/restart controls
- [ ] Export session data to JSON
- [ ] Add historical graphs
- [ ] Implement search/filter by task content
- [ ] Add notification system for failed agents
- [ ] Dark/light theme toggle

## 📄 License

MIT — Part of Bruno's OpenClaw workspace

---

**Status**: ✅ **Production Ready**

WebSocket backend implemented and tested. Frontend with auto-reconnection and REST fallback. Systemd service for auto-start on boot.
