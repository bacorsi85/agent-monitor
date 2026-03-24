// Simple WebSocket client test
import WebSocket from 'ws';

const ws = new WebSocket('ws://localhost:8080/ws');

ws.on('open', () => {
  console.log('✅ Connected to WebSocket');
});

ws.on('message', (data) => {
  const message = JSON.parse(data.toString());
  console.log(`📨 Received: ${message.type} (${message.data.length} agents) at ${new Date(message.timestamp).toLocaleTimeString()}`);
  
  if (message.type === 'agents_update' && message.data.length > 0) {
    console.log('   Sample agent:', {
      name: message.data[0].name,
      status: message.data[0].status,
      activity: message.data[0].activity,
    });
  }
});

ws.on('error', (err) => {
  console.error('❌ WebSocket error:', err.message);
});

ws.on('close', () => {
  console.log('🔌 Disconnected');
  process.exit(0);
});

// Send ping after 5 seconds
setTimeout(() => {
  console.log('📤 Sending ping...');
  ws.send(JSON.stringify({ type: 'ping' }));
}, 5000);

// Close after 15 seconds
setTimeout(() => {
  console.log('⏱️  Test complete, closing connection...');
  ws.close();
}, 15000);
