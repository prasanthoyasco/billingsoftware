import { WebSocketServer } from 'ws';

let wss = null;
const clients = new Set();

export function initWebSocketServer(server) {
  wss = new WebSocketServer({ noServer: true });
  
  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    if (url.pathname === '/api/v1/kds/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    console.log('[KDS WS] New client connected');
    clients.add(ws);

    // Send a welcome message
    ws.send(JSON.stringify({ event: 'WELCOME', payload: { connected: true } }));

    ws.on('close', () => {
      console.log('[KDS WS] Client disconnected');
      clients.delete(ws);
    });

    ws.on('error', (err) => {
      console.error('[KDS WS] Socket error:', err.message);
      clients.delete(ws);
    });
  });
}

/**
 * Broadcast a message to all connected clients
 * @param {string} eventType 
 * @param {Object} payload 
 */
export function broadcastToKDS(eventType, payload) {
  if (!wss) return;
  const message = JSON.stringify({ event: eventType, payload });
  for (const client of clients) {
    if (client.readyState === 1) { // 1 = OPEN
      client.send(message);
    }
  }
}
