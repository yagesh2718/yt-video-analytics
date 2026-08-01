import * as aiService from '../services/ai.service.js';
import * as dbService from '../services/db.service.js';

export const handleChat = async (req, res) => {
    const { question } = req.body;
    const videoId = req.videoId;

    try {
        console.log(`User asked: "${question}"`);

        const queryVector = await aiService.generateEmbedding(question);
        const vectorString = `[${queryVector.join(',')}]`;

        const { data: matchedComments, error: matchError } = await dbService.matchComments(vectorString, videoId);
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

        const answerText = await aiService.generateChatResponse(systemPrompt);

        res.json({
            success: true,
            sources_used: matchedComments.length,
            answer: answerText
        });

    } catch (error) {
        console.error("RAG Chat Error:", error.message || error);
        res.status(500).json({ success: false, error: "Failed to process chat query after multiple attempts." });
    }
};