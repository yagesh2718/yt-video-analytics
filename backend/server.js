import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import ws from 'ws';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({}); 

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY,
    {
        auth: { persistSession: false },
        realtime: { transport: ws }
    }
);

function getYouTubeVideoId(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

const POSITIVE_SIGNALS = new Set([
    "good", "nice", "great", "amazing", "masterpiece", "awesome", "brilliant", 
    "excellent", "fantastic", "perfect", "helpful", "useful", "loved", "incredible", 
    "best", "beautiful", "wow", "thanks", "thank you", "tq", "ty", "appreciate", 
    "glad", "clear", "understood", "finally", "saved", "lifesaver",
    "goat", "goated", "w", "dub", "peak", "super", "op", "banger", "legend", 
    "based", "underrated", "gem", "mast", "ek number", "zabardast", "kadak", 
    "sir", "bhai", "bawal", "🔥", "❤️", "🐐", "💯", "👏", "🤩", "🙌", "🚀", "🌟", "✨"
]);

const NEGATIVE_SIGNALS = new Set([
    "bad", "terrible", "trash", "waste", "boring", "worst", "awful", "garbage", 
    "useless", "fake", "clickbait", "scam", "hate", "disappointed", "suck", 
    "sucks", "unhelpful", "lost", "confusing", "confused", "wrong", "incorrect",
    "l", "ratio", "mid", "yap", "yapping", "cap", "cringe", "clueless", "bro", 
    "womp", "bakwas", "bekar", "ghatiya", "faltu", "👎", "🤮", "🗑️", "🤡", "😡", "🤬", "💀"
]);

const UTILITY_SIGNALS = new Set([
    "error", "bug", "explain", "code", "why", "help", "question", 
    "problem", "issue", "fix", "solution", "alternative", "suggestion", 
    "typo", "mistake", "update", "link", "tutorial", "guide", "github", 
    "source", "repo", "download", "stuck", "logic", "syntax", "compile",
    "audio", "video", "volume", "mic", "resolution", "screen", "blur", "echo",
    "timestamp", "part 2", "next", "doubt", "review", "skip", "intro", "outro",
    "⏱️", "⏰", "🕒", "💡", "❓", "🛠️", "🔧", "🐛"
]);

function calculateCommentScore(commentText, likes) {
    let score = 0;
    const lowerText = commentText.toLowerCase();
    let hasValuableWord = false;

    [...POSITIVE_SIGNALS, ...NEGATIVE_SIGNALS].forEach(word => {
        if (lowerText.includes(word)) {
            score += 40; 
            hasValuableWord = true;
        }
    });

    UTILITY_SIGNALS.forEach(word => {
        if (lowerText.includes(word)) {
            score += 60;
            hasValuableWord = true;
        }
    });

    const len = commentText.length;
    if (len < 15) {
        if (!hasValuableWord) score -= 100;
        else score += 20; 
    } else if (len >= 50 && len <= 400) {
        score += 30; 
    } else if (len > 800) {
        score -= 50; 
    }

    score += Math.log10(likes + 1) * 20;

    if (/\d{1,2}:\d{2}/.test(commentText)) {
        score += 100; 
    }

    return score;
}

app.post('/api/fetch-comments', async (req, res) => {
    const { videoUrl, forceRefresh } = req.body;
    if (!videoUrl) return res.status(400).json({ success: false, error: "Missing videoUrl parameter." });

    const videoId = getYouTubeVideoId(videoUrl);
    if (!videoId) return res.status(400).json({ success: false, error: "Invalid YouTube URL format." });

    try {
        const { data: videoRecord, error: videoError } = await supabase
            .from('videos')
            .select('fetched_at')
            .eq('video_id', videoId)
            .single();

        let shouldFetchFromYouTube = false;
        if (videoError && videoError.code !== 'PGRST116') throw videoError;

        if (!videoRecord || forceRefresh) {
            shouldFetchFromYouTube = true;
        } else {
            const timeDifference = new Date() - new Date(videoRecord.fetched_at);
            if (timeDifference > 7 * 24 * 60 * 60 * 1000) shouldFetchFromYouTube = true;
        }

        if (!shouldFetchFromYouTube) {
            const { data: cachedComments, error: commentsError } = await supabase
                .from('comments')
                .select('comment_id:id, author, text:comment_text, published_at')
                .eq('video_id', videoId);

            if (commentsError) throw commentsError;
            return res.json({ success: true, source: "database_cache", metadata: { videoId, totalServed: cachedComments.length }, comments: cachedComments });
        }

        const youtubeResponse = await axios.get('https://www.googleapis.com/youtube/v3/commentThreads', {
            params: {
                part: 'snippet,replies', 
                videoId: videoId,
                maxResults: 100,
                textFormat: 'plainText',
                key: process.env.YOUTUBE_API_KEY
            }
        });

        let rawCommentsPool = [];

        youtubeResponse.data.items.forEach(item => {
            const topSnippet = item.snippet.topLevelComment.snippet;
            const topText = (topSnippet.textDisplay || '').replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();
            const topLikes = topSnippet.likeCount || 0;

            if (topText.length > 3) {
                rawCommentsPool.push({
                    video_id: videoId,
                    author: topSnippet.authorDisplayName,
                    comment_text: topText,
                    published_at: topSnippet.publishedAt,
                    score: calculateCommentScore(topText, topLikes)
                });
            }

            if (item.replies && item.replies.comments) {
                item.replies.comments.forEach(replyItem => {
                    const replySnippet = replyItem.snippet;
                    const replyText = (replySnippet.textDisplay || '').replace(/<[^>]*>?/gm, '').replace(/\s+/g, ' ').trim();
                    const replyLikes = replySnippet.likeCount || 0;

                    if (replyText.length > 3) {
                        rawCommentsPool.push({
                            video_id: videoId,
                            author: replySnippet.authorDisplayName,
                            comment_text: `[REPLY] ${replyText}`, 
                            published_at: replySnippet.publishedAt,
                            score: calculateCommentScore(replyText, replyLikes)
                        });
                    }
                });
            }
        });

        const rankedComments = rawCommentsPool
            .sort((a, b) => b.score - a.score)
            .slice(0, 100);

        await supabase.from('videos').upsert({ video_id: videoId, fetched_at: new Date().toISOString() });
        await supabase.from('comments').delete().eq('video_id', videoId);
        await supabase.from('video_analytics').delete().eq('video_id', videoId);
        console.log(`Generating Vector Embeddings for database hydration...`);
        
        const delay = ms => new Promise(res => setTimeout(res, ms));
        
        const dbPayload = [];
        
        for (let i = 0; i < rankedComments.length; i++) {
            const comment = rankedComments[i];
            let vectorArray = null;

            try {
                const embedRes = await ai.models.embedContent({
                    model: 'gemini-embedding-001', 
                    contents: comment.comment_text,
                    config: { outputDimensionality: 768 }
                });
                vectorArray = embedRes.embeddings[0].values; 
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

        const { error: insertCommentsError } = await supabase.from('comments').insert(dbPayload);
        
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
});

app.post('/api/analyze-video', async (req, res) => {
    const { videoUrl } = req.body;

    if (!videoUrl) return res.status(400).json({ success: false, error: "Missing videoUrl parameter." });

    const videoId = getYouTubeVideoId(videoUrl);
    if (!videoId) return res.status(400).json({ success: false, error: "Invalid YouTube URL format." });

    try {
        const { data: cachedAnalysis, error: cacheError } = await supabase
            .from('video_analytics')
            .select('analytics')
            .eq('video_id', videoId)
            .single();

        if (cachedAnalysis) {
            console.log(`💾 [Cache Hit] Serving video analysis directly from Supabase memory store.`);
            return res.json({
                success: true,
                videoId: videoId,
                source: "database_cache",
                analytics: cachedAnalysis.analytics
            });
        }

        const { data: comments, error: dbError } = await supabase
            .from('comments')
            .select('comment_text')
            .eq('video_id', videoId);

        if (dbError) throw dbError;
        
        if (!comments || comments.length === 0) {
            return res.status(404).json({ success: false, error: "No comments found. Please fetch comments first." });
        }

        const payload = comments.map((c, index) => `[Comment ${index + 1}] ${c.comment_text}`).join('\n');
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

        let response;
        let retries = 5;
        let delay = 3000;

        for (let i = 0; i < retries; i++) {
            try {
                response = await ai.models.generateContent({
                    model: 'gemini-3.5-flash',
                    contents: systemPrompt,
                    config: { responseMimeType: "application/json" }
                });
                break; 
            } catch (apiError) {
                if ((apiError.status === 503 || apiError.status === 429) && i < retries - 1) {
                    console.warn(`Analysis engine busy (${apiError.status}). Retrying in ${delay / 1000}s...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    delay *= 2;
                } else {
                    throw apiError;
                }
            }
        }

        if (!response || !response.text) throw new Error("No text response generated by Gemini.");
        const aiAnalytics = JSON.parse(response.text);

        const { error: insertError } = await supabase
            .from('video_analytics')
            .insert({ video_id: videoId, analytics: aiAnalytics });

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
});

app.post('/api/chat', async (req, res) => {
    const { videoUrl, question } = req.body;

    if (!videoUrl || !question) {
        return res.status(400).json({ success: false, error: "Missing videoUrl or question parameter." });
    }

    const videoId = getYouTubeVideoId(videoUrl);
    if (!videoId) return res.status(400).json({ success: false, error: "Invalid YouTube URL format." });

    try {
        console.log(`User asked: "${question}"`);

        const queryEmbedRes = await ai.models.embedContent({
            model: 'gemini-embedding-001', 
            contents: question,
            config: { outputDimensionality: 768 } 
        });
        const queryVector = queryEmbedRes.embeddings[0].values;

        const vectorString = `[${queryVector.join(',')}]`;

        const { data: matchedComments, error: matchError } = await supabase.rpc('match_comments', {
            query_embedding: vectorString,
            match_threshold: 0.15,
            match_count: 15,
            p_video_id: videoId
        });

        if (matchError) throw matchError;

        if (!matchedComments || matchedComments.length === 0) {
            return res.json({ 
                success: true, 
                answer: "I couldn't find any comments from the audience discussing this specific topic." 
            });
        }

        const contextText = matchedComments.map(c => `- ${c.author} said: "${c.comment_text}"`).join('\n');

        const systemPrompt = `
You are an AI assistant helping a user understand a YouTube video based ONLY on the viewer comments provided below.
Answer the user's question conversationally. If the provided comments do not contain the answer, politely state that the audience did not mention it.

USER QUESTION: "${question}"

RELEVANT VIEWER COMMENTS:
${contextText}
`;

        let response;
        let retries = 5;
        let delay = 3000; 

        for (let i = 0; i < retries; i++) {
            try {
                response = await ai.models.generateContent({
                    model: 'gemini-3.5-flash',
                    contents: systemPrompt
                });
                break; 
            } catch (apiError) {
                if ((apiError.status === 503 || apiError.status === 429) && i < retries - 1) {
                    console.warn(`Chat API busy (${apiError.status}). Retrying in ${delay / 1000}s... (Attempt ${i + 1}/${retries})`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    delay *= 2; 
                } else {
                    throw apiError; 
                }
            }
        }

        res.json({
            success: true,
            sources_used: matchedComments.length,
            answer: response.text
        });

    } catch (error) {
        console.error("RAG Chat Error:", error.message || error);
        res.status(500).json({ success: false, error: "Failed to process chat query after multiple attempts." });
    }
});

app.listen(port, () => {
    console.log(`System active on http://localhost:${port}`);
    console.log(`Supabase URL loaded: ${process.env.SUPABASE_URL ? 'Yes' : 'No'}`);
    console.log(`Gemini API Key loaded: ${process.env.GEMINI_API_KEY ? 'Yes' : 'No'}`);
    console.log(`YouTube API Key loaded: ${process.env.YOUTUBE_API_KEY ? 'Yes' : 'No'}`);
});