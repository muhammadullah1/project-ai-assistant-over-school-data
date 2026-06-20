import { Router } from 'express';
import { askSchoolAssistant } from '../services/chatService.js';

export const chatRoutes = Router();

chatRoutes.post('/chat', async (req, res, next) => {
  try {
    const { question } = req.body;
    const result = await askSchoolAssistant(question);
    res.json(result);
  } catch (error) {
    next(error);
  }
});
