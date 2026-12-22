import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const ALLOWED_LEVELS = new Set([
  'Beginner',
  'Elementary',
  'Intermediate',
  'Upper-Intermediate',
  'Advanced',
]);

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }
  cachedApiKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedClient;
}

// Lightweight bounded in-memory cache for repeated word explanations
const EXPLAIN_CACHE_TTL_MS = 30 * 60_000;
const EXPLAIN_CACHE_MAX = 200;
const explainCache = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

function getCachedExplain(key: string): Record<string, unknown> | null {
  const entry = explainCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    explainCache.delete(key);
    return null;
  }
  // Refresh insertion order for basic LRU behavior
  explainCache.delete(key);
  explainCache.set(key, entry);
  return entry.data;
}

function setCachedExplain(key: string, data: Record<string, unknown>): void {
  if (explainCache.size >= EXPLAIN_CACHE_MAX) {
    const oldestKey = explainCache.keys().next().value;
    if (oldestKey) explainCache.delete(oldestKey);
  }
  explainCache.set(key, { data, expiresAt: Date.now() + EXPLAIN_CACHE_TTL_MS });
}

// Lightweight per-IP rate limiter to prevent accidental abuse of the Gemini API
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 35;

function checkRateLimit(req: Request, res: Response): boolean {
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      error:
        'Juda ko‘p so‘rov yuborildi. Iltimos, bir daqiqa kutib qayta urinib ko‘ring.',
      code: 'RATE_LIMIT',
    });
    return false;
  }
  entry.count += 1;
  return true;
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeLevel(value: unknown): string {
  const s = cleanText(value, 32);
  return ALLOWED_LEVELS.has(s) ? s : 'Intermediate';
}

function parseJsonSafe<T>(raw: string | undefined, fallbackError: string): T {
  const text = (raw ?? '').trim();
  if (!text) {
    throw new Error(fallbackError);
  }
  const stripped = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(stripped) as T;
}

async function callWithRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('timeout');
      if (i < retries && retryable) {
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function handleGeminiError(res: Response, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error('[FlashLearn Gemini Error]', message);

  if (
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('403')
  ) {
    res.status(403).json({
      error:
        'Gemini API kaliti noto‘g‘ri yoki ruxsat etilmagan. Settings > Secrets bo‘limidan GEMINI_API_KEY sozlamasini tekshiring.',
      code: 'API_KEY_INVALID',
    });
    return;
  }

  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error:
        'Gemini API so‘rovlar limiti tugadi. Bir ozdan so‘ng qayta urinib ko‘ring yoki tarifingizni tekshiring.',
      code: 'QUOTA_EXCEEDED',
    });
    return;
  }

  res.status(502).json({
    error:
      'AI xizmati bilan bog‘lanishda xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.',
    code: 'UPSTREAM_ERROR',
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '128kb' }));

  // Lightweight security headers (no X-Frame-Options because preview runs inside an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health check endpoint (never leaks secret values)
  app.get('/api/health', (_req, res) => {
    const aiReady = Boolean(getGeminiClient());
    res.json({ ok: true, aiConfigured: aiReady });
  });

  // 1. Explain an English word in Uzbek with example sentences and translations
  app.post('/api/gemini/explain', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY server muhitida sozlanmagan. Settings > Secrets paneliga kalitni kiriting.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const word = cleanText(req.body?.word, 80);
    const level = normalizeLevel(req.body?.level);
    if (!word) {
      res.status(400).json({ error: 'So‘z kiritilishi shart.', code: 'BAD_REQUEST' });
      return;
    }

    const cacheKey = `${level}:${word.toLowerCase()}`;
    const cached = getCachedExplain(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          store: false,
          system_instruction:
            'You are an English-to-Uzbek teacher (Latin Uzbek script: o‘, g‘, sh, ch). Be clear, accurate, and concise. Never put markdown inside JSON strings.',
          input: `Explain "${word}" for a ${level} Uzbek learner: Uzbek meaning, concise usage explanation in Uzbek, short tip in Uzbek, IPA, part of speech, 3 synonyms, 2 antonyms, 3 collocations, 3 example sentences with Uzbek translations.`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                word: { type: 'string' },
                ipa: { type: 'string' },
                partOfSpeech: { type: 'string' },
                uzbekMeaning: { type: 'string' },
                explanationUz: { type: 'string' },
                usageTipUz: { type: 'string' },
                synonyms: { type: 'array', items: { type: 'string' } },
                antonyms: { type: 'array', items: { type: 'string' } },
                collocations: { type: 'array', items: { type: 'string' } },
                examples: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      en: { type: 'string' },
                      uz: { type: 'string' },
                    },
                    required: ['en', 'uz'],
                  },
                },
              },
              required: [
                'word',
                'ipa',
                'partOfSpeech',
                'uzbekMeaning',
                'explanationUz',
                'usageTipUz',
                'synonyms',
                'antonyms',
                'collocations',
                'examples',
              ],
            },
          },
        }),
      );

      const data = parseJsonSafe<Record<string, unknown>>(
        interaction.output_text,
        'AI javobini tahlil qilib bo‘lmadi.',
      );
      setCachedExplain(cacheKey, data);
      res.json(data);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // 2. Generate tailored exercises based on learner level, topic, and focus words
  app.post('/api/gemini/exercise', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY server muhitida sozlanmagan. Settings > Secrets paneliga kalitni kiriting.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const level = normalizeLevel(req.body?.level);
    const topic = cleanText(req.body?.topic, 60) || 'Kundalik hayot';
    const rawFocus = Array.isArray(req.body?.focusWords) ? req.body.focusWords : [];
    const focusWords = rawFocus
      .slice(0, 8)
      .map((w: unknown) => cleanText(w, 40))
      .filter(Boolean);

    try {
      const focusNote =
        focusWords.length > 0
          ? `Prioritize incorporating these words: ${focusWords.join(', ')}.`
          : `Focus on practical high-frequency vocabulary for topic "${topic}".`;

      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          store: false,
          system_instruction:
            'You are an experienced English teacher creating interactive multiple-choice exercises for Uzbek students (Latin Uzbek). Every explanation must be concise and written in natural Uzbek. Exactly one option must match correctIndex (0..3).',
          input: `Create exactly 5 varied English exercises (fill-in-the-blank, contextual vocabulary, grammar usage, or Uzbek-to-English phrase choice) for a ${level} level learner. Topic: "${topic}". ${focusNote}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                titleUz: { type: 'string' },
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      type: { type: 'string' },
                      promptEn: { type: 'string' },
                      promptUz: { type: 'string' },
                      options: { type: 'array', items: { type: 'string' } },
                      correctIndex: { type: 'integer' },
                      explanationUz: { type: 'string' },
                    },
                    required: [
                      'type',
                      'promptEn',
                      'promptUz',
                      'options',
                      'correctIndex',
                      'explanationUz',
                    ],
                  },
                },
              },
              required: ['titleUz', 'questions'],
            },
          },
        }),
      );

      const data = parseJsonSafe<Record<string, unknown>>(
        interaction.output_text,
        'Mashqlar ro‘yxatini olishda xatolik yuz berdi.',
      );
      res.json(data);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // 3. Check English grammar and explain mistakes in Uzbek
  app.post('/api/gemini/grammar', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY server muhitida sozlanmagan. Settings > Secrets paneliga kalitni kiriting.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const sentence = cleanText(req.body?.sentence, 600);
    const level = normalizeLevel(req.body?.level);
    if (sentence.length < 2) {
      res.status(400).json({
        error: 'Tekshirish uchun inglizcha gap kiriting.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    try {
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          store: false,
          system_instruction:
            'You are a careful English grammar coach for Uzbek learners (Latin Uzbek script). Identify every grammar, spelling, preposition, article, or word-order issue accurately and explain clearly in Uzbek. If the sentence is already correct, set isCorrect true and mistakes to an empty array.',
          input: `Analyze this English text written by a ${level} level Uzbek learner:\n"${sentence}"\nProvide corrected English, natural native phrasing, Uzbek translation, overall feedback in Uzbek, and each specific mistake with rule explanation in Uzbek.`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                isCorrect: { type: 'boolean' },
                correctedEn: { type: 'string' },
                naturalAlternativeEn: { type: 'string' },
                translationUz: { type: 'string' },
                summaryUz: { type: 'string' },
                mistakes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      original: { type: 'string' },
                      correction: { type: 'string' },
                      categoryUz: { type: 'string' },
                      explanationUz: { type: 'string' },
                    },
                    required: [
                      'original',
                      'correction',
                      'categoryUz',
                      'explanationUz',
                    ],
                  },
                },
              },
              required: [
                'isCorrect',
                'correctedEn',
                'naturalAlternativeEn',
                'translationUz',
                'summaryUz',
                'mistakes',
              ],
            },
          },
        }),
      );

      const data = parseJsonSafe<Record<string, unknown>>(
        interaction.output_text,
        'Grammatika tahlilini olishda xatolik yuz berdi.',
      );
      res.json(data);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // 4. Multi-turn Bilingual AI Tutor Chat (Uzbek & English, auto-switching on user request)
  app.post('/api/gemini/chat', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY server muhitida sozlanmagan. Settings > Secrets paneliga kalitni kiriting.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const message = cleanText(req.body?.message, 600);
    const level = normalizeLevel(req.body?.level);
    const mode = cleanText(req.body?.mode, 32) || 'conversation';
    const rawLang = cleanText(req.body?.language, 16);
    const language: 'auto' | 'uz' | 'en' =
      rawLang === 'uz' || rawLang === 'en' ? rawLang : 'auto';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!message) {
      res.status(400).json({ error: 'Xabar matni bo‘sh.', code: 'BAD_REQUEST' });
      return;
    }

    const historyLines = rawHistory
      .slice(-6)
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return null;
        const row = item as { role?: unknown; text?: unknown };
        const role = row.role === 'assistant' ? 'Tutor' : 'Learner';
        const text = cleanText(row.text, 300);
        return text ? `${role}: ${text}` : null;
      })
      .filter((line: string | null): line is string => Boolean(line));

    const modeInstruction =
      mode === 'vocab_coach'
        ? 'Introduce 1 useful English word with its brief meaning.'
        : 'Be warm, concise (2-3 short sentences), and ask 1 short follow-up question.';

    const languageInstruction =
      language === 'uz'
        ? 'LANGUAGE: Reply in natural Latin Uzbek (o‘, g‘, sh, ch). Switch to English only if the learner explicitly asks ("inglizcha gapir", "speak English").'
        : language === 'en'
          ? 'LANGUAGE: Reply in clear natural English matching the learner level. Put a short Uzbek hint/translation in uzHint. Switch to Uzbek only if the learner explicitly asks ("o‘zbekcha gapir").'
          : 'LANGUAGE: Mirror the learner’s latest message language! Uzbek message or request ("o‘zbekcha gapir") -> reply strictly in natural Latin Uzbek (and set replyLang to "uz"). English message or request ("inglizcha gapir", "speak English") -> reply strictly in English (and set replyLang to "en"). Mixed request -> use both (replyLang "mixed"). Never refuse Uzbek.';

    try {
      const conversationContext =
        historyLines.length > 0
          ? `Recent chat:\n${historyLines.join('\n')}\n\n`
          : '';

      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          store: false,
          system_instruction: `You are FlashLearn's fast bilingual (Uzbek & English) tutor for an Uzbek learner (${level}). ${languageInstruction} ${modeInstruction}`,
          input: `${conversationContext}Learner: ${message}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                replyEn: {
                  type: 'string',
                  description:
                    'Your main reply text in the chosen language (Uzbek if replying in Uzbek, English if replying in English). Keep it concise (2-3 sentences).',
                },
                replyLang: {
                  type: 'string',
                  enum: ['uz', 'en', 'mixed'],
                  description: 'Language code of replyEn: strictly "uz", "en", or "mixed".',
                },
                uzHint: {
                  type: 'string',
                  description:
                    'Optional short helper tip (for English replies: brief Uzbek translation; for Uzbek replies: 1 useful English phrase or empty string).',
                },
                correctionUz: {
                  type: 'string',
                  description:
                    'Only if the learner wrote an English sentence with a real grammar mistake, explain the correction briefly in Uzbek; otherwise empty string "".',
                },
                suggestedReplies: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '2-3 short follow-up replies in the SAME language as replyEn.',
                },
              },
              required: ['replyEn', 'replyLang', 'uzHint', 'correctionUz', 'suggestedReplies'],
            },
          },
        }),
      );

      const data = parseJsonSafe<Record<string, unknown>>(
        interaction.output_text,
        'AI suhbat javobini olishda xatolik yuz berdi.',
      );
      res.json(data);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  // 5. AI Word Builder — suggest new words to save directly as flashcards
  app.post('/api/gemini/word-builder', async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY server muhitida sozlanmagan. Settings > Secrets paneliga kalitni kiriting.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const level = normalizeLevel(req.body?.level);
    const topic = cleanText(req.body?.topic, 60) || 'Kundalik hayot';
    const existingRaw = Array.isArray(req.body?.existingWords)
      ? req.body.existingWords
      : [];
    const existingWords = existingRaw
      .slice(0, 40)
      .map((w: unknown) => cleanText(w, 40))
      .filter(Boolean);

    try {
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          store: false,
          system_instruction:
            'You are a bilingual English-Uzbek lexicographer (Latin Uzbek script). Suggest high-utility vocabulary words matching the learner level and topic.',
          input: `Suggest exactly 5 useful English vocabulary words for a ${level} level Uzbek learner on topic "${topic}". Avoid repeating these words: ${existingWords.join(', ') || 'none'}. Provide accurate Uzbek translation, IPA, partOfSpeech, and one natural example sentence with Uzbek translation.`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                words: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      english: { type: 'string' },
                      uzbek: { type: 'string' },
                      transcription: { type: 'string' },
                      partOfSpeech: { type: 'string' },
                      exampleEn: { type: 'string' },
                      exampleUz: { type: 'string' },
                    },
                    required: [
                      'english',
                      'uzbek',
                      'transcription',
                      'partOfSpeech',
                      'exampleEn',
                      'exampleUz',
                    ],
                  },
                },
              },
              required: ['words'],
            },
          },
        }),
      );

      const data = parseJsonSafe<Record<string, unknown>>(
        interaction.output_text,
        'Yangi so‘zlar ro‘yxatini yaratib bo‘lmadi.',
      );
      res.json(data);
    } catch (error) {
      handleGeminiError(res, error);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FlashLearn server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FlashLearn server:', err);
  process.exit(1);
});
