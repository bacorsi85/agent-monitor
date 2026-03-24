#!/bin/bash
# Install Agent Monitor Backend as systemd service

set -e

echo "🚀 Installing Agent Monitor Backend Service..."

# Create log directory
echo "📁 Creating log directory..."
sudo mkdir -p /var/log/agent-monitor
sudo chown ubuntu:ubuntu /var/log/agent-monitor

# Copy systemd service file
echo "📋 Installing systemd service..."
sudo cp agent-monitor-backend.service /etc/systemd/system/

# Reload systemd
echo "🔄 Reloading systemd daemon..."
sudo systemctl daemon-reload

# Enable service
echo "✅ Enabling service..."
sudo systemctl enable agent-monitor-backend.service

# Start service
echo "▶️  Starting service..."
sudo systemctl start agent-monitor-backend.service

# Show status
echo ""
echo "✨ Installation complete!"
echo ""
echo "📊 Service status:"
sudo systemctl status agent-monitor-backend.service --no-pager

echo ""
echo "📝 Useful commands:"
echo "  • View logs:    sudo journalctl -u agent-monitor-backend.service -f"
echo "  • Stop:         sudo systemctl stop agent-monitor-backend.service"
echo "  • Restart:      sudo systemctl restart agent-monitor-backend.service"
echo "  • Status:       sudo systemctl status agent-monitor-backend.service"
echo "  • Disable:      sudo systemctl disable agent-monitor-backend.service"
