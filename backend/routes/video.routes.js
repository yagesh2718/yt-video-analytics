import express from 'express';
import { fetchComments, analyzeVideo } from '../controllers/video.controller.js';
import { validateVideoUrl } from '../middlewares/validation.middleware.js';

const router = express.Router();

router.post('/fetch-comments', validateVideoUrl, fetchComments);
router.post('/analyze-video', validateVideoUrl, analyzeVideo);

export default router;