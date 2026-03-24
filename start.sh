#!/bin/bash
# Start Agent Monitor (backend + frontend)
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Starting Agent Monitor..."

# Start backend
cd "$DIR/server"
node index.js &
BACKEND_PID=$!
echo "Backend started (PID: $BACKEND_PID)"

# Start frontend
cd "$DIR"
npx vite --host 0.0.0.0 &
FRONTEND_PID=$!
echo "Frontend started (PID: $FRONTEND_PID)"

echo ""
echo "Dashboard: http://localhost:5173"
echo "API: http://localhost:3001/api/health"
echo ""
echo "Press Ctrl+C to stop"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
