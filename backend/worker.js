import 'dotenv/config';
import { consumer } from './services/kafka.service.js';
import { initRedis, redisPublisher } from './services/redis.service.js';
import * as youtubeService from './services/youtube.service.js';
import * as dbService from './services/db.service.js';
import * as aiService from './services/ai.service.js';

const sendProgressToRedis = async (clientId, status, type = 'progress', payload = null) => {
    if (!clientId) return;
    const message = JSON.stringify({ clientId, type, status, payload });
    await redisPublisher.publish('ws_progress', message);
};

const processVideoJob = async (jobData) => {
    const { videoId, clientId, forceRefresh } = jobData;
    try {
        await sendProgressToRedis(clientId, "Initializing pipeline (Worker)...");
        const { data: videoRecord, error: videoError } = await dbService.getVideoRecord(videoId);
        let shouldFetchFromYouTube = false;
        
        if (videoError && videoError.code !== 'PGRST116') throw videoError;

        if (!videoRecord || forceRefresh) {
            shouldFetchFromYouTube = true;
        } else {
            await sendProgressToRedis(clientId, "Calculating Dynamic Cache TTL...");
            try {
                const videoDetails = await youtubeService.fetchVideoDetails(videoId);
                if (videoDetails && videoDetails.snippet) {
                    const publishedAt = new Date(videoDetails.snippet.publishedAt);
                    const videoAgeDays = (new Date() - publishedAt) / (1000 * 60 * 60 * 24);
                    const cacheAgeDays = (new Date() - new Date(videoRecord.fetched_at)) / (1000 * 60 * 60 * 24);
                    
                    let dynamicTtlDays = 7;
                    if (videoAgeDays < 7) dynamicTtlDays = 0.5;
                    else if (videoAgeDays < 30) dynamicTtlDays = 2;
                    else if (videoAgeDays < 365) dynamicTtlDays = 7;
                    else dynamicTtlDays = 30;
                    
                    if (cacheAgeDays > dynamicTtlDays) shouldFetchFromYouTube = true;
                }
            } catch (err) {
                console.warn("Worker: Could not calculate dynamic TTL", err.message);
                const timeDifference = new Date() - new Date(videoRecord.fetched_at);
                if (timeDifference > 7 * 24 * 60 * 60 * 1000) shouldFetchFromYouTube = true;
            }
        }

        if (!shouldFetchFromYouTube) {
            await sendProgressToRedis(clientId, "Loading cached comments...");
            const { data: cachedComments, error: commentsError } = await dbService.getCachedComments(videoId);
            if (commentsError) throw commentsError;
            await sendProgressToRedis(clientId, "Comments ready", 'comments_ready', cachedComments);
            return;
        }

        await sendProgressToRedis(clientId, "Fetching comments from YouTube...");
        const items = await youtubeService.fetchYoutubeComments(videoId);
        let rawCommentsPool = [];

        items.forEach(item => {
            const topSnippet = item.snippet.topLevelComment.snippet;
            const topText = (topSnippet.textDisplay || '').replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();
            if (topText.length > 3) rawCommentsPool.push({ video_id: videoId, author: topSnippet.authorDisplayName, comment_text: topText, published_at: topSnippet.publishedAt });
            if (item.replies && item.replies.comments) {
                item.replies.comments.forEach(replyItem => {
                    const replyText = (replyItem.snippet.textDisplay || '').replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();
                    if (replyText.length > 3) rawCommentsPool.push({ video_id: videoId, author: replyItem.snippet.authorDisplayName, comment_text: "[REPLY] " + replyText, published_at: replyItem.snippet.publishedAt });
                });
            }
        });

        const commentsTextArray = rawCommentsPool.map(c => c.comment_text);
        let scores = [];
        if (commentsTextArray.length > 0) {
            await sendProgressToRedis(clientId, "Filtering comments via Fast AI...");
            scores = await aiService.scoreCommentsBatch(commentsTextArray);
        }

        rawCommentsPool = rawCommentsPool.map((c, i) => ({ ...c, score: scores[i] || 0 }));
        const rankedComments = rawCommentsPool.sort((a, b) => b.score - a.score).slice(0, 100);
        
        await dbService.clearVideoCache(videoId);
        await sendProgressToRedis(clientId, "Generating vector embeddings...");
        
        const delay = ms => new Promise(res => setTimeout(res, ms));
        const dbPayload = [];
        
        for (let i = 0; i < rankedComments.length; i++) {
            const comment = rankedComments[i];
            let vectorArray = null;
            try { vectorArray = await aiService.generateEmbedding(comment.comment_text); } 
            catch (err) { console.warn("Embed err:", err.message); }
            dbPayload.push({ ...comment, embedding: vectorArray });
            await delay(100); 
        }

        await dbService.saveComments(dbPayload);
        await sendProgressToRedis(clientId, "Comments ready", 'comments_ready', dbPayload);

    } catch (error) {
        console.error("Worker Error:", error.message);
        await sendProgressToRedis(clientId, "Failed to process video", 'error', error.message);
    }
};

const run = async () => {
    await initRedis();
    await consumer.connect();
    await consumer.subscribe({ topic: 'video-analysis', fromBeginning: false });
    console.log('Worker listening for Kafka messages...');
    await consumer.run({
        eachMessage: async ({ message }) => {
            const jobData = JSON.parse(message.value.toString());
            console.log("Worker picked up job for:", jobData.videoId);
            await processVideoJob(jobData);
        },
    });
};

run().catch(console.error);
