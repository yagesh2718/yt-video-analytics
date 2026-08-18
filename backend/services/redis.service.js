import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export const redisClient = createClient({ url: redisUrl });
export const redisPublisher = redisClient.duplicate();
export const redisSubscriber = redisClient.duplicate();

export const initRedis = async () => {
    try {
        await redisClient.connect();
        await redisPublisher.connect();
        await redisSubscriber.connect();
        console.log('Redis connected successfully for caching and Pub/Sub.');
    } catch (err) {
        console.error('Redis connection error:', err);
    }
};
