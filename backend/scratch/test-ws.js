import WebSocket from 'ws';

const wsUrl = 'ws://localhost:10000/api/v1/kds/ws';
console.log('Connecting to:', wsUrl);

const ws = new WebSocket(wsUrl);

ws.on('open', () => {
  console.log('--- Connected successfully ---');
});

ws.on('message', (data) => {
  console.log('Received message:', data.toString());
});

ws.on('close', (code, reason) => {
  console.log(`--- Connection closed --- Code: ${code}, Reason: ${reason || 'none'}`);
  process.exit(0);
});

ws.on('error', (err) => {
  console.error('Socket error:', err.message);
});

// Set a timeout to terminate if it doesn't close on its own within 10 seconds
setTimeout(() => {
  console.log('Timeout reached. Closing socket.');
  ws.close();
}, 10000);
