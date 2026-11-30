import cors from 'cors';
import express from 'express';

import { geminiJson, loadLocalEnv } from './gemini.js';
import { LONG_PLAN_SYSTEM, buildLongPlanPrompt, formatToday } from './longPlanPrompt.js';
import { SYSTEM_PROMPT, buildUserPrompt } from './planPrompt.js';

loadLocalEnv();

const app = express();
const port = Number(process.env.PORT || 8788);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'huanhuan-api',
    gemini: Boolean(String(process.env.GEMINI_API_KEY || '').trim()),
  });
});

app.post('/v1/plan', async (req, res) => {
  try {
    const input = String(req.body?.input || '').trim();
    const date = String(req.body?.date || '').trim();
    const bufferMinutes = Math.max(15, Math.min(30, Number(req.body?.bufferMinutes) || 20));
    if (!input) {
      res.status(400).json({ error: 'missing_input', message: '先随便说一句今天想做的事。' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'bad_date', message: '日期格式不对。' });
      return;
    }

    const now = req.body?.nowIso ? new Date(String(req.body.nowIso)) : new Date();
    const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
    const userPrompt = buildUserPrompt(input, date, safeNow, bufferMinutes);
    const plan = await geminiJson(SYSTEM_PROMPT, userPrompt, {
      timeoutMs: 45000,
      perAttemptMs: 18000,
      liteOnly: true,
    });
    res.json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gemini 这次没有接上';
    const status = /missing/i.test(message) ? 503 : 502;
    res.status(status).json({ error: 'plan_failed', message });
  }
});

app.post('/v1/long-plan', async (req, res) => {
  try {
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const cleaned = messages
      .map((message) => ({
        role: message?.role === 'assistant' ? 'assistant' : 'user',
        content: String(message?.content || '').trim().slice(0, 6000),
      }))
      .filter((message) => message.content)
      .slice(-8);
    if (!cleaned.some((message) => message.role === 'user')) {
      res.status(400).json({ error: 'missing_input', message: '先说说这段时间想做成什么。' });
      return;
    }
    const now = req.body?.nowIso ? new Date(String(req.body.nowIso)) : new Date();
    const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
    const calendar = String(req.body?.calendar || '').slice(0, 8000);
    const plan = await geminiJson(LONG_PLAN_SYSTEM, buildLongPlanPrompt(cleaned, formatToday(safeNow), safeNow, calendar), {
      timeoutMs: 55000,
      perAttemptMs: 28000,
      preferFlash: true,
      maxOutputTokens: 8192,
    });
    res.json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : '长期计划这次没有接上';
    const status = /missing/i.test(message) ? 503 : 502;
    res.status(status).json({ error: 'long_plan_failed', message });
  }
});

app.listen(port, () => {
  console.log(`huanhuan api listening on http://localhost:${port}`);
});
