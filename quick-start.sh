#!/bin/bash

echo "🔥 Agent Monitor - Quick Start"
echo "================================"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
  echo "📦 Installing dependencies..."
  npm install
  echo ""
fi

echo "🚀 Starting development server..."
echo ""
echo "Dashboard will be available at: http://localhost:5173"
echo ""
echo "📝 Note: This is the UI only. To see agents:"
echo "  - OpenClaw: Needs Gateway API integration (see NEXT_STEPS.md)"
echo "  - Claude Code: Needs backend service (see NEXT_STEPS.md)"
echo ""
echo "Press Ctrl+C to stop"
echo ""

npm run dev
