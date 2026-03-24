# 🚀 Agent Monitor - Deployment Guide

Quick reference for deploying and managing Agent Monitor in production.

## 🎯 Quick Deploy (Production)

```bash
cd ~/.openclaw/workspace/agent-monitor

# Build frontend
npm run build

# Install backend as systemd service
./install-service.sh

# Verify installation
./verify-installation.sh
```

Access at: **http://localhost:8080**

## 🛠️ Development Mode

```bash
cd ~/.openclaw/workspace/agent-monitor

# Terminal 1: Backend
cd server
npm run dev

# Terminal 2: Frontend (Vite dev server)
npm run dev
# Opens at http://localhost:5173 (proxies to backend)
```

## 📦 Service Management

### Start/Stop/Restart

```bash
# Start
sudo systemctl start agent-monitor-backend.service

# Stop
sudo systemctl stop agent-monitor-backend.service

# Restart
sudo systemctl restart agent-monitor-backend.service

# Status
sudo systemctl status agent-monitor-backend.service
```

### Enable/Disable Auto-start

```bash
# Enable (start on boot)
sudo systemctl enable agent-monitor-backend.service

# Disable
sudo systemctl disable agent-monitor-backend.service
```

### View Logs

```bash
# Follow live logs
sudo journalctl -u agent-monitor-backend.service -f

# Last 100 lines
sudo journalctl -u agent-monitor-backend.service -n 100

# Since today
sudo journalctl -u agent-monitor-backend.service --since today

# Log files (if using file output)
tail -f /var/log/agent-monitor/backend.log
tail -f /var/log/agent-monitor/backend-error.log
```

## 🔧 Configuration

### Change Port

Edit `server/.env`:

```bash
PORT=8080
NODE_ENV=production
```

Or inline:

```bash
PORT=9000 node server/index.js
```

### Update Frontend WebSocket URL

Edit `src/hooks/useAgents.ts`:

```typescript
const WS_URL = `ws://${window.location.hostname}:8080/ws`;
```

## 🧪 Testing

### Health Check

```bash
curl http://localhost:8080/api/health | jq .
```

### Get Agents

```bash
curl http://localhost:8080/api/agents | jq '.agents | length'
```

### Get Cron Jobs

```bash
curl http://localhost:8080/api/openclaw/crons | jq 'length'
```

### Test WebSocket (using wscat)

```bash
npm install -g wscat
wscat -c ws://localhost:8080/ws

# You should see agents_update messages every 3 seconds
```

## 🔄 Update/Rebuild

### Update Frontend

```bash
cd ~/.openclaw/workspace/agent-monitor

# Pull latest changes (if using git)
git pull

# Rebuild
npm run build

# Restart service (it serves from dist/)
sudo systemctl restart agent-monitor-backend.service
```

### Update Backend

```bash
cd ~/.openclaw/workspace/agent-monitor/server

# Pull latest changes
git pull

# Install dependencies (if package.json changed)
npm install

# Restart service
sudo systemctl restart agent-monitor-backend.service
```

## 🐛 Troubleshooting

### Service won't start

```bash
# Check logs
sudo journalctl -u agent-monitor-backend.service -n 50

# Common issues:
# - Port already in use: Change PORT in service file
# - Missing dependencies: npm install in server/
# - Wrong Node version: node --version (need 18+)
```

### WebSocket not connecting

```bash
# Check backend is running
curl http://localhost:8080/api/health

# Check port is listening
sudo netstat -tlnp | grep 8080

# Check firewall
sudo ufw status
```

### No agents showing

```bash
# Verify sessions exist
ls -la ~/.openclaw/agents/main/sessions/

# Test REST API
curl http://localhost:8080/api/agents | jq '.agents | length'

# Check if sessions are recent (< 24h old)
find ~/.openclaw/agents/main/sessions -name "*.jsonl" -mtime -1
```

### Frontend shows 404

```bash
# Rebuild frontend
npm run build

# Verify dist/ exists
ls -la dist/

# Restart service
sudo systemctl restart agent-monitor-backend.service
```

## 🔐 Security

### Firewall (if needed for remote access)

```bash
# Allow port 8080
sudo ufw allow 8080/tcp

# Or restrict to specific IP
sudo ufw allow from 192.168.1.0/24 to any port 8080
```

### Reverse Proxy (Nginx)

```nginx
server {
  listen 80;
  server_name monitor.example.com;

  location / {
    proxy_pass http://localhost:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }

  location /ws {
    proxy_pass http://localhost:8080/ws;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
```

## 📊 Monitoring

### Service Status

```bash
# Is service running?
systemctl is-active agent-monitor-backend.service

# Is service enabled?
systemctl is-enabled agent-monitor-backend.service

# Uptime
systemctl show agent-monitor-backend.service -p ActiveEnterTimestamp
```

### Performance

```bash
# CPU and memory usage
systemctl status agent-monitor-backend.service

# Detailed resource usage
systemd-cgtop -n 1 | grep agent-monitor
```

## 🔄 Backup

### Backup Configuration

```bash
# Backup service file
sudo cp /etc/systemd/system/agent-monitor-backend.service ~/backup/

# Backup project
tar -czf ~/agent-monitor-backup-$(date +%Y%m%d).tar.gz \
  ~/.openclaw/workspace/agent-monitor/
```

## 📝 Quick Commands Reference

| Action | Command |
|--------|---------|
| Start service | `sudo systemctl start agent-monitor-backend` |
| Stop service | `sudo systemctl stop agent-monitor-backend` |
| Restart service | `sudo systemctl restart agent-monitor-backend` |
| View status | `sudo systemctl status agent-monitor-backend` |
| View logs | `sudo journalctl -u agent-monitor-backend -f` |
| Health check | `curl localhost:8080/api/health` |
| Rebuild frontend | `npm run build` |
| Verify install | `./verify-installation.sh` |

---

**Last Updated**: 2026-03-23  
**Version**: 1.0.0
