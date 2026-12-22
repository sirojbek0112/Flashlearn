import type {
  AIChatMessage,
  AIExerciseResponse,
  AIExplanationResponse,
  AIGrammarResponse,
  AIWordSuggestion,
  CEFRLevel,
} from '../types';

const REQUEST_TIMEOUT_MS = 25_000;
const explainClientCache = new Map<string, AIExplanationResponse>();

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
    if (!response.ok) {
      throw new Error(
        payload?.error || 'Server bilan bog‘lanishda xatolik yuz berdi. Qayta urinib ko‘ring.',
      );
    }
    return payload;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('AI javobi kutish vaqtidan oshib ketdi. Iltimos, qayta urinib ko‘ring.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function checkAiHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return false;
    const data = (await res.json()) as { aiConfigured?: boolean };
    return Boolean(data.aiConfigured);
  } catch {
    return false;
  }
}

export async function explainWordWithAI(
  word: string,
  level: CEFRLevel,
): Promise<AIExplanationResponse> {
  const key = `${level}:${word.trim().toLowerCase()}`;
  const cached = explainClientCache.get(key);
  if (cached) return cached;

  const data = await postJson<AIExplanationResponse>('/api/gemini/explain', { word, level });
  if (explainClientCache.size >= 100) {
    const oldest = explainClientCache.keys().next().value;
    if (oldest) explainClientCache.delete(oldest);
  }
  explainClientCache.set(key, data);
  return data;
}

export async function generateExerciseWithAI(
  level: CEFRLevel,
  topic: string,
  focusWords: string[],
): Promise<AIExerciseResponse> {
  return postJson<AIExerciseResponse>('/api/gemini/exercise', {
    level,
    topic,
    focusWords,
  });
}

export async function checkGrammarWithAI(
  sentence: string,
  level: CEFRLevel,
): Promise<AIGrammarResponse> {
  return postJson<AIGrammarResponse>('/api/gemini/grammar', { sentence, level });
}

export async function sendTutorMessage(
  message: string,
  level: CEFRLevel,
  mode: 'conversation' | 'vocab_coach',
  history: AIChatMessage[],
  language: 'auto' | 'uz' | 'en' = 'auto',
): Promise<{
  replyEn: string;
  replyLang?: 'uz' | 'en' | 'mixed';
  uzHint: string;
  correctionUz: string;
  suggestedReplies: string[];
}> {
  return postJson('/api/gemini/chat', {
    message,
    level,
    mode,
    language,
    history: history.slice(-6).map((m) => ({ role: m.role, text: m.text })),
  });
}

export async function suggestNewWordsWithAI(
  level: CEFRLevel,
  topic: string,
  existingWords: string[],
): Promise<{ words: AIWordSuggestion[] }> {
  return postJson<{ words: AIWordSuggestion[] }>('/api/gemini/word-builder', {
    level,
    topic,
    existingWords: existingWords.slice(0, 40),
  });
}
