import { WebSocketServer } from 'ws';

const clients = new Map();

export const initWebSocket = (server) => {
    const wss = new WebSocketServer({ server });
    
    wss.on('connection', (ws) => {
        ws.on('message', (message) => {
            try {
                const data = JSON.parse(message);
                if (data.type === 'register' && data.clientId) {
                    clients.set(data.clientId, ws);
                    console.log(`WebSocket client registered: ${data.clientId}`);
                }
            } catch (e) {
                console.error('Invalid WebSocket message:', e.message);
            }
        });

        ws.on('close', () => {
            for (const [id, client] of clients.entries()) {
                if (client === ws) {
                    clients.delete(id);
                    console.log(`WebSocket client disconnected: ${id}`);
                    break;
                }
            }
        });
    });
};

export const sendProgress = (clientId, status) => {
    if (!clientId) return;
    const ws = clients.get(clientId);
    if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'progress', status }));
    }
};
