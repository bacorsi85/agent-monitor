#!/bin/bash
# Verify Agent Monitor installation

echo "🔍 Agent Monitor - Installation Verification"
echo "=============================================="
echo ""

# Check if backend is running
echo "1️⃣  Checking backend server..."
if curl -s http://localhost:8080/api/health > /dev/null 2>&1; then
  echo "   ✅ Backend is running on port 8080"
  
  # Get health data
  HEALTH=$(curl -s http://localhost:8080/api/health)
  WS_CLIENTS=$(echo $HEALTH | jq -r '.websocket.clients')
  WS_POLLING=$(echo $HEALTH | jq -r '.websocket.polling')
  
  echo "   📊 WebSocket clients: $WS_CLIENTS"
  echo "   🔄 Polling active: $WS_POLLING"
else
  echo "   ❌ Backend not responding on port 8080"
  echo "   💡 Start with: cd server && node index.js"
  exit 1
fi

echo ""

# Check API endpoints
echo "2️⃣  Checking API endpoints..."

# Check /api/agents
AGENT_COUNT=$(curl -s http://localhost:8080/api/agents | jq -r '.agents | length')
if [ "$AGENT_COUNT" != "null" ]; then
  echo "   ✅ /api/agents - Found $AGENT_COUNT agents"
else
  echo "   ❌ /api/agents - Failed"
fi

# Check /api/openclaw/crons
CRON_COUNT=$(curl -s http://localhost:8080/api/openclaw/crons | jq 'length')
if [ "$CRON_COUNT" != "null" ]; then
  echo "   ✅ /api/openclaw/crons - Found $CRON_COUNT cron jobs"
else
  echo "   ❌ /api/openclaw/crons - Failed"
fi

# Check /api/openclaw/subagents
SUBAGENT_COUNT=$(curl -s http://localhost:8080/api/openclaw/subagents | jq 'length')
if [ "$SUBAGENT_COUNT" != "null" ]; then
  echo "   ✅ /api/openclaw/subagents - Found $SUBAGENT_COUNT sessions"
else
  echo "   ❌ /api/openclaw/subagents - Failed"
fi

echo ""

# Check if frontend is built
echo "3️⃣  Checking frontend build..."
if [ -d "dist" ] && [ -f "dist/index.html" ]; then
  echo "   ✅ Frontend built in dist/"
  BUNDLE_SIZE=$(du -sh dist/assets/*.js 2>/dev/null | awk '{print $1}')
  echo "   📦 Bundle size: $BUNDLE_SIZE"
else
  echo "   ❌ Frontend not built"
  echo "   💡 Build with: npm run build"
fi

echo ""

# Check if systemd service is installed
echo "4️⃣  Checking systemd service..."
if systemctl list-unit-files | grep -q agent-monitor-backend.service; then
  SERVICE_STATUS=$(systemctl is-active agent-monitor-backend.service 2>/dev/null)
  SERVICE_ENABLED=$(systemctl is-enabled agent-monitor-backend.service 2>/dev/null)
  
  echo "   ✅ Service installed"
  echo "   📊 Status: $SERVICE_STATUS"
  echo "   🔄 Auto-start: $SERVICE_ENABLED"
else
  echo "   ⚠️  Service not installed"
  echo "   💡 Install with: ./install-service.sh"
fi

echo ""

# Check OpenClaw data sources
echo "5️⃣  Checking OpenClaw data sources..."
SESSION_COUNT=$(ls ~/.openclaw/agents/main/sessions/*.jsonl 2>/dev/null | wc -l)
echo "   📁 Session files: $SESSION_COUNT"

if [ -f ~/.openclaw/cron/jobs.json ]; then
  echo "   ✅ Cron jobs file exists"
else
  echo "   ⚠️  Cron jobs file not found"
fi

echo ""

# Summary
echo "📊 Summary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Backend:       ✅ Running"
echo "Frontend:      $([ -d 'dist' ] && echo '✅ Built' || echo '❌ Not built')"
echo "Systemd:       $(systemctl list-unit-files | grep -q agent-monitor-backend.service && echo '✅ Installed' || echo '⚠️  Not installed')"
echo "Agents:        $AGENT_COUNT active"
echo "Cron Jobs:     $CRON_COUNT configured"
echo "Sessions:      $SESSION_COUNT files"
echo ""
echo "🌐 Access: http://localhost:8080"
echo "⚡ WebSocket: ws://localhost:8080/ws"
echo ""
