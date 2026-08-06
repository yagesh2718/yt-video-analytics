import * as youtubeService from '../services/youtube.service.js';
import * as dbService from '../services/db.service.js';
import * as aiService from '../services/ai.service.js';
import { sendProgress } from '../services/ws.service.js';

export const fetchComments = async (req, res) => {
    const { forceRefresh, clientId } = req.body;
    const videoId = req.videoId;

    try {
        sendProgress(clientId, "Initializing pipeline...");
        const { data: videoRecord, error: videoError } = await dbService.getVideoRecord(videoId);
        let shouldFetchFromYouTube = false;
        
        if (videoError && videoError.code !== 'PGRST116') throw videoError;

        if (!videoRecord || forceRefresh) {
            shouldFetchFromYouTube = true;
        } else {
            sendProgress(clientId, "Calculating Dynamic Cache TTL...");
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
                    
                    console.log(`⏳ Video Age: ${videoAgeDays.toFixed(1)}d | Cache Age: ${cacheAgeDays.toFixed(1)}d | Target TTL: ${dynamicTtlDays}d`);
                    
                    if (cacheAgeDays > dynamicTtlDays) shouldFetchFromYouTube = true;
                } else {
                    throw new Error("Missing video snippet");
                }
            } catch (err) {
                console.warn("Could not calculate dynamic TTL, falling back to 7 days.", err.message);
                const timeDifference = new Date() - new Date(videoRecord.fetched_at);
                if (timeDifference > 7 * 24 * 60 * 60 * 1000) shouldFetchFromYouTube = true;
            }
        }

        if (!shouldFetchFromYouTube) {
            sendProgress(clientId, "Loading cached comments...");
            const { data: cachedComments, error: commentsError } = await dbService.getCachedComments(videoId);
            if (commentsError) throw commentsError;
            return res.json({ success: true, source: "database_cache", metadata: { videoId, totalServed: cachedComments.length }, comments: cachedComments });
        }

        sendProgress(clientId, "Fetching comments from YouTube...");
        const items = await youtubeService.fetchYoutubeComments(videoId);
        let rawCommentsPool = [];

        items.forEach(item => {
            const topSnippet = item.snippet.topLevelComment.snippet;
            const topText = (topSnippet.textDisplay || '').replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();
            const topLikes = topSnippet.likeCount || 0;

            if (topText.length > 3) {
                rawCommentsPool.push({
                    video_id: videoId,
                    author: topSnippet.authorDisplayName,
                    comment_text: topText,
                    published_at: topSnippet.publishedAt
                });
            }

            if (item.replies && item.replies.comments) {
                item.replies.comments.forEach(replyItem => {
                    const replySnippet = replyItem.snippet;
                    const replyText = (replySnippet.textDisplay || '').replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();

                    if (replyText.length > 3) {
                        rawCommentsPool.push({
                            video_id: videoId,
                            author: replySnippet.authorDisplayName,
                            comment_text: `[REPLY] ${replyText}`, 
                            published_at: replySnippet.publishedAt
                        });
                    }
                });
            }
        });

        const commentsTextArray = rawCommentsPool.map(c => c.comment_text);
        let scores = [];
        if (commentsTextArray.length > 0) {
            sendProgress(clientId, "Filtering comments via Fast AI...");
            console.log(`🤖 [Fast AI] Scoring ${commentsTextArray.length} comments...`);
            scores = await aiService.scoreCommentsBatch(commentsTextArray);
        }

        rawCommentsPool = rawCommentsPool.map((c, i) => ({
            ...c,
            score: scores[i] || 0
        }));

        const rankedComments = rawCommentsPool.sort((a, b) => b.score - a.score).slice(0, 100);
        
        await dbService.clearVideoCache(videoId);
        sendProgress(clientId, "Generating vector embeddings...");
        console.log(`Generating Vector Embeddings for database hydration...`);
        
        const delay = ms => new Promise(res => setTimeout(res, ms));
        const dbPayload = [];
        
        for (let i = 0; i < rankedComments.length; i++) {
            const comment = rankedComments[i];
            let vectorArray = null;
            try {
                vectorArray = await aiService.generateEmbedding(comment.comment_text);
            } catch (err) {
                console.warn(`Failed to embed comment ${i}:`, err.message);
            }

            dbPayload.push({
                video_id: comment.video_id,
                author: comment.author,
                comment_text: comment.comment_text,
                published_at: comment.published_at,
                embedding: vectorArray 
            });
            await delay(100); 
        }

        const { error: insertCommentsError } = await dbService.saveComments(dbPayload);
        if (insertCommentsError) throw insertCommentsError;

        res.json({
            success: true,
            source: "live_fetch_ranked",
            metadata: { videoId, totalFetched: rawCommentsPool.length, totalRetained: dbPayload.length },
            comments: dbPayload
        });

    } catch (error) {
        console.error("Pipeline Error:", error.message);
        res.status(500).json({ success: false, error: "Internal processing error." });
    }
};

export const analyzeVideo = async (req, res) => {
    const { clientId } = req.body;
    const videoId = req.videoId;

    try {
        sendProgress(clientId, "Checking for cached analysis...");
        const { data: cachedAnalysis } = await dbService.getCachedAnalytics(videoId);

        if (cachedAnalysis) {
            console.log(`💾 [Cache Hit] Serving video analysis directly from Supabase memory store.`);
            return res.json({
                success: true,
                videoId: videoId,
                source: "database_cache",
                analytics: cachedAnalysis.analytics
            });
        }

        const { data: comments, error: dbError } = await dbService.getCommentTexts(videoId);
        if (dbError) throw dbError;
        
        if (!comments || comments.length === 0) {
            return res.status(404).json({ success: false, error: "No comments found. Please fetch comments first." });
        }

        const payload = comments.map((c, index) => `[Comment ${index + 1}] ${c.comment_text}`).join('\n');
        sendProgress(clientId, "Generating AI Summary...");
        console.log(`🧠 [Cache Miss] Sending ${comments.length} comments to Gemini for fresh analysis...`);

        const systemPrompt = `
You are an expert AI video analyst. Analyze the provided YouTube comments data. You must format your final response strictly as a JSON object matching the exact schema below.

### INSTRUCTIONS FOR FIELDS:
- "whatsCovered": Scan comments carefully. If users submitted timestamps (e.g. "02:40 introduction"), list as objects. If none exist, return [].
- "pros": Short praise points with "heading" and "detail".
- "cons": Short critique points with "heading" and "detail".
- "corrections": Explicit user code bug reports/fixes. If none, return [].
- "summary": Summary of the audience consensus. Exactly 2 sentences long.
- "rating": Sentiment mathematical score out of 5 (e.g. 4.2). Return ONLY the number.

### REQUIRED JSON SCHEMA:
{
    "whatsCovered": [{ "time": "string", "description": "string" }],
    "pros": [{ "heading": "string", "detail": "string" }],
    "cons": [{ "heading": "string", "detail": "string" }],
    "corrections": [{ "heading": "string", "detail": "string" }],
    "summary": "string",
    "rating": number
}

Comments data:
${payload}
`;

        const aiAnalytics = await aiService.generateAnalysis(systemPrompt);
        const { error: insertError } = await dbService.saveAnalytics(videoId, aiAnalytics);

        if (insertError) console.error("Failed to cache analytics to database:", insertError.message);

        res.json({
            success: true,
            videoId: videoId,
            source: "live_generation",
            analyzedCommentCount: comments.length,
            analytics: aiAnalytics
        });

    } catch (error) {
        console.error("Gemini Analysis Error:", error.message || error);
        res.status(500).json({ success: false, error: "Failed to generate AI analytics.", details: error.message });
    }
};