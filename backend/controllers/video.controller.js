import * as dbService from '../services/db.service.js';
import * as aiService from '../services/ai.service.js';
import { sendProgress } from '../services/ws.service.js';
import { enqueueVideoJob } from '../services/kafka.service.js';

export const fetchComments = async (req, res) => {
    const { forceRefresh, clientId } = req.body;
    const videoId = req.videoId;

    try {
        await enqueueVideoJob({ videoId, clientId, forceRefresh });
        res.status(202).json({ success: true, message: "Job accepted and processing in background." });
    } catch (error) {
        console.error("Queue Error:", error.message);
        res.status(500).json({ success: false, error: "Failed to queue job." });
    }
};

export const analyzeVideo = async (req, res) => {
    const { clientId } = req.body;
    const videoId = req.videoId;

    try {
        sendProgress(clientId, "Checking for cached analysis...");
        const { data: cachedAnalysis } = await dbService.getCachedAnalytics(videoId);

        if (cachedAnalysis) {
            console.log([Cache Hit] Serving video analysis directly from Supabase.);
            return res.json({ success: true, videoId: videoId, source: "database_cache", analytics: cachedAnalysis.analytics });
        }

        const { data: comments, error: dbError } = await dbService.getCommentTexts(videoId);
        if (dbError) throw dbError;
        if (!comments || comments.length === 0) return res.status(404).json({ success: false, error: "No comments found. Please fetch comments first." });

        const payload = comments.map((c, index) => [Comment  + (index + 1) + ]  + c.comment_text).join('\n');
        sendProgress(clientId, "Generating AI Summary...");

        const systemPrompt = You are an expert AI video analyst... (Prompt omitted for brevity but keeping structure, wait I should use the actual prompt)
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
 + payload;

        const aiAnalytics = await aiService.generateAnalysis(systemPrompt);
        await dbService.saveAnalytics(videoId, aiAnalytics);

        res.json({ success: true, videoId: videoId, source: "live_generation", analyzedCommentCount: comments.length, analytics: aiAnalytics });

    } catch (error) {
        console.error("Gemini Analysis Error:", error.message || error);
        res.status(500).json({ success: false, error: "Failed to generate AI analytics.", details: error.message });
    }
};
