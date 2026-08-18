import { WebSocketServer } from 'ws';
import { redisSubscriber } from './redis.service.js';

const clients = new Map();

export const initWebSocket = (server) => {
    const wss = new WebSocketServer({ server });
    
    wss.on('connection', (ws) => {
        ws.on('message', (message) => {
            try {
                const data = JSON.parse(message);
                if (data.type === 'register' && data.clientId) {
                    clients.set(data.clientId, ws);
                    console.log(WebSocket client registered:  + data.clientId);
                }
            } catch (e) {
                console.error('Invalid WebSocket message:', e.message);
            }
        });

        ws.on('close', () => {
            for (const [id, client] of clients.entries()) {
                if (client === ws) {
                    clients.delete(id);
                    console.log(WebSocket client disconnected:  + id);
                    break;
                }
            }
        });
    });

    redisSubscriber.subscribe('ws_progress', (message) => {
        try {
            const data = JSON.parse(message);
            if (data.clientId) {
                const ws = clients.get(data.clientId);
                if (ws && ws.readyState === 1) {
                    ws.send(JSON.stringify(data));
                }
            }
        } catch (e) {
            console.error('Redis WS parse error:', e.message);
        }
    });
};

export const sendProgress = (clientId, status) => {
    if (!clientId) return;
    const ws = clients.get(clientId);
    if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'progress', status }));
    }
};
