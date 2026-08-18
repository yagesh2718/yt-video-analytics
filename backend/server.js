import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import http from 'http';

import videoRoutes from './routes/video.routes.js';
import chatRoutes from './routes/chat.routes.js';
import { initWebSocket } from './services/ws.service.js';
import { initRedis, redisClient } from './services/redis.service.js';
import { initKafkaProducer } from './services/kafka.service.js';

await initRedis();
await initKafkaProducer();

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 50, 
    standardHeaders: true, 
    legacyHeaders: false,
    store: new RedisStore({
        sendCommand: (...args) => redisClient.sendCommand(args),
    }),
});

app.use('/api/fetch-comments', apiLimiter);

app.use('/api', videoRoutes);
app.use('/api/chat', chatRoutes);

initWebSocket(server);

server.listen(port, () => {
    console.log(System active on http://localhost: + port);
});
