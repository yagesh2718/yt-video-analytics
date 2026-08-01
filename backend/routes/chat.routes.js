import express from 'express';
import { handleChat } from '../controllers/chat.controller.js';
import { validateVideoUrl, validateChatQuery } from '../middlewares/validation.middleware.js';

const router = express.Router();

router.post('/', validateVideoUrl, validateChatQuery, handleChat);

export default router;