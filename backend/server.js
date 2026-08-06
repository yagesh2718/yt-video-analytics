import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import videoRoutes from './routes/video.routes.js';
import chatRoutes from './routes/chat.routes.js';

import http from 'http';
import { initWebSocket } from './services/ws.service.js';

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// API Routes
app.use('/api', videoRoutes);
app.use('/api/chat', chatRoutes);

initWebSocket(server);

server.listen(port, () => {
    console.log(`System active on http://localhost:${port}`);
    console.log(`Supabase URL loaded: ${process.env.SUPABASE_URL ? 'Yes' : 'No'}`);
    console.log(`Gemini API Key loaded: ${process.env.GEMINI_API_KEY ? 'Yes' : 'No'}`);
    console.log(`YouTube API Key loaded: ${process.env.YOUTUBE_API_KEY ? 'Yes' : 'No'}`);
});