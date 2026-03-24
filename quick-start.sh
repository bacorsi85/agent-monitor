#!/bin/bash
# Quick start script for Agent Monitor

set -e

echo "🚀 Starting Agent Monitor..."
echo ""

# Check if frontend node_modules exists
if [ ! -d "node_modules" ]; then
  echo "📦 Installing frontend dependencies..."
  npm install
fi

# Check if backend node_modules exists
if [ ! -d "server/node_modules" ]; then
  echo "📦 Installing backend dependencies..."
  cd server
  npm install
  cd ..
fi

# Build the frontend
echo "🔨 Building frontend..."
npm run build

# Start the WebSocket backend
echo "🖥️  Starting WebSocket backend on port 8080..."
cd server
node index.js &
SERVER_PID=$!
cd ..

# Give server time to start
sleep 2

echo ""
echo "✅ Agent Monitor is running!"
echo ""
echo "📊 Dashboard:  http://localhost:8080"
echo "⚡ WebSocket:  ws://localhost:8080/ws"
echo "🔧 API:        http://localhost:8080/api/agents"
echo "❤️  Health:     http://localhost:8080/api/health"
echo ""
echo "🔍 Service running with PID: $SERVER_PID"
echo ""
echo "Press Ctrl+C to stop"
echo ""

# Wait for Ctrl+C
trap "echo ''; echo '🛑 Stopping server...'; kill $SERVER_PID 2>/dev/null; echo '✅ Server stopped'; exit" INT TERM
wait $SERVER_PID
