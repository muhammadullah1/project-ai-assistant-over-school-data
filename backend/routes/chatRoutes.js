import { streamReply } from './streamReply.js';
import { transcribe } from '../services/transcription.js';
import { query } from '../db/pool.js';
import { raw, Router } from 'express';
import { askSchoolAssistant } from '../services/chatService.js';

export const chatRoutes = Router();

chatRoutes.post(
  '/transcribe',
  raw({ type: 'audio/mp4', limit: '2mb' }),
  transcribe,
);

chatRoutes.post('/chat', async (req, res, next) => {
  try {
    const question = req.body?.question;
    if (
      typeof question !== 'string' ||
      !question.trim() ||
      question.length > 500
    ) {
      return res
        .status(400)
        .json({ error: 'Enter a question of up to 500 characters.' });
    }
    const context = req.body?.roster;
    const roster =
      typeof context?.question === 'string' &&
      context.question.length <= 500 &&
      Number.isSafeInteger(context.page) &&
      context.page > 0
        ? {
            question: context.question,
            page: context.page,
            detailed: context.detailed === true,
          }
        : undefined;
    const previous =
      typeof req.body?.previous === 'string' && req.body.previous.length <= 500
        ? req.body.previous
        : undefined;
    res.vary('Accept');
    if (req.get('accept')?.includes('application/x-ndjson')) {
      await streamReply(question, res, roster, previous);
      return;
    }
    const result = await askSchoolAssistant(
      question,
      undefined,
      roster,
      previous,
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
});

chatRoutes.get('/overview', async (_req, res, next) => {
  try {
    const {
      rows: [info],
    } = await query(`
      SELECT current_database()='school_demo' AS demo,
        count(distinct metadata->>'adm_num') FILTER (WHERE current_database()<>'school_demo' OR metadata->>'dataset'='az26') AS students
      FROM school_documents`);
    res.json(info);
  } catch (error) {
    next(error);
  }
});
