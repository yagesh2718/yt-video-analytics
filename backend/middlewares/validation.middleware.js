import { getYouTubeVideoId } from '../utils/youtube.util.js';

export const validateVideoUrl = (req, res, next) => {
    const { videoUrl } = req.body;
    if (!videoUrl) return res.status(400).json({ success: false, error: "Missing videoUrl parameter." });

    const videoId = getYouTubeVideoId(videoUrl);
    if (!videoId) return res.status(400).json({ success: false, error: "Invalid YouTube URL format." });

    req.videoId = videoId; 
    next();
};

export const validateChatQuery = (req, res, next) => {
    const { question } = req.body;
    if (!question) return res.status(400).json({ success: false, error: "Missing question parameter." });
    next();
};