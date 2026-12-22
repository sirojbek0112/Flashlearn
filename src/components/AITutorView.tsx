import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Send,
  Loader2,
  Volume2,
  Trash2,
  AlertCircle,
  Plus,
  History,
  MessageSquare,
  X,
} from 'lucide-react';
import { sendTutorMessage } from '../lib/aiClient';
import { makeSafeId, speakText } from '../lib/speech';
import { AITutorMascotArt } from './DashboardIllustrations';
import type { AIChatMessage, CEFRLevel, TutorLanguage } from '../types';

interface ChatSession {
  id: string;
  title: string;
  language: TutorLanguage;
  mode: 'conversation' | 'vocab_coach';
  messages: AIChatMessage[];
  updatedAt: string; // ISO string
}

interface AITutorViewProps {
  userId?: string;
  userLevel: CEFRLevel;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
  onPracticeActivity: () => void;
}

const STARTER_PROMPTS = [
  'O‘zbekcha gaplashamizmi?',
  'Let’s speak in English!',
  'Menga 3 ta foydali so‘z o‘rgat.',
];

function sessionsKey(userId?: string): string {
  return `flashlearn_ai_sessions_${userId || 'guest'}`;
}

function legacyKey(userId?: string): string {
  return `flashlearn_ai_chat_${userId || 'guest'}`;
}

function buildTitleFromText(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  return cleaned.length > 36 ? `${cleaned.slice(0, 36)}…` : cleaned || 'Yangi suhbat';
}

function loadSessions(userId?: string): ChatSession[] {
  try {
    const raw = localStorage.getItem(sessionsKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (s): s is ChatSession =>
            Boolean(s) &&
            typeof s.id === 'string' &&
            typeof s.title === 'string' &&
            Array.isArray(s.messages),
        );
      }
    }

    // One-time seamless migration from single-thread legacy storage
    const oldRaw = localStorage.getItem(legacyKey(userId));
    if (oldRaw) {
      const oldMsgs = JSON.parse(oldRaw);
      if (Array.isArray(oldMsgs)) {
        const clean = oldMsgs.filter(
          (m): m is AIChatMessage =>
            Boolean(m) &&
            typeof m.id === 'string' &&
            m.id !== 'welcome' &&
            typeof m.text === 'string',
        );
        if (clean.length > 0) {
          const firstUser = clean.find((m) => m.role === 'user');
          const migrated: ChatSession = {
            id: makeSafeId('chat'),
            title: buildTitleFromText(firstUser?.text || clean[0].text),
            language: 'auto',
            mode: 'conversation',
            messages: clean,
            updatedAt: new Date().toISOString(),
          };
          localStorage.setItem(sessionsKey(userId), JSON.stringify([migrated]));
          localStorage.removeItem(legacyKey(userId));
          return [migrated];
        }
      }
    }
  } catch {
    // Ignore parse/storage errors gracefully
  }
  return [];
}

function saveSessions(userId: string | undefined, sessions: ChatSession[]): void {
  try {
    const trimmed = sessions.slice(0, 40).map((s) => ({
      ...s,
      messages: s.messages.slice(-80),
    }));
    if (trimmed.length === 0) {
      localStorage.removeItem(sessionsKey(userId));
    } else {
      localStorage.setItem(sessionsKey(userId), JSON.stringify(trimmed));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function formatSessionDate(iso: string): string {
  try {
    const d = new Date(iso);
    const today = new Date();
    const isSameDay =
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate();
    if (isSameDay) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('uz-UZ', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
}

export function AITutorView({
  userId,
  userLevel,
  initialPrompt,
  onConsumeInitialPrompt,
  onPracticeActivity,
}: AITutorViewProps) {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions(userId));
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const initial = loadSessions(userId);
    return initial[0]?.id ?? null;
  });
  const [mode, setMode] = useState<'conversation' | 'vocab_coach'>('conversation');
  const [language, setLanguage] = useState<TutorLanguage>('auto');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpenMobile, setHistoryOpenMobile] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const consumedPromptRef = useRef<string>('');
  const prevUserIdRef = useRef<string | undefined>(userId);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;
  const messages = activeSession?.messages ?? [];

  // Reload sessions if account changes
  useEffect(() => {
    if (prevUserIdRef.current !== userId) {
      prevUserIdRef.current = userId;
      const loaded = loadSessions(userId);
      setSessions(loaded);
      setActiveSessionId(loaded[0]?.id ?? null);
      setError(null);
      setConfirmClearAll(false);
    }
  }, [userId]);

  // Persist sessions automatically
  useEffect(() => {
    saveSessions(userId, sessions);
  }, [userId, sessions]);

  useEffect(() => {
    if (messages.length > 0 || loading) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, loading, activeSessionId]);

  const handleStartNewChat = () => {
    setActiveSessionId(null);
    setInput('');
    setError(null);
    setHistoryOpenMobile(false);
    setConfirmClearAll(false);
  };

  const handleSelectSession = (session: ChatSession) => {
    setActiveSessionId(session.id);
    setMode(session.mode);
    setLanguage(session.language);
    setError(null);
    setHistoryOpenMobile(false);
    setConfirmClearAll(false);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSessionId === id) {
        setActiveSessionId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleClearAll = () => {
    setSessions([]);
    setActiveSessionId(null);
    setError(null);
    setConfirmClearAll(false);
    saveSessions(userId, []);
  };

  const handleSend = async (rawText?: string, forceNew = false) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg: AIChatMessage = {
      id: makeSafeId('msg'),
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nowIso = new Date().toISOString();
    let targetSessionId = forceNew ? null : activeSessionId;
    let historyBeforeSend: AIChatMessage[] = [];

    if (!targetSessionId || !sessions.some((s) => s.id === targetSessionId)) {
      targetSessionId = makeSafeId('chat');
      const newSession: ChatSession = {
        id: targetSessionId,
        title: buildTitleFromText(text),
        language,
        mode,
        messages: [userMsg],
        updatedAt: nowIso,
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(targetSessionId);
      historyBeforeSend = [];
    } else {
      const existing = sessions.find((s) => s.id === targetSessionId);
      historyBeforeSend = existing?.messages ?? [];
      setSessions((prev) =>
        [
          {
            ...(existing as ChatSession),
            language,
            mode,
            messages: [...historyBeforeSend, userMsg],
            updatedAt: nowIso,
          },
          ...prev.filter((s) => s.id !== targetSessionId),
        ],
      );
    }

    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await sendTutorMessage(text, userLevel, mode, historyBeforeSend, language);
      const replyLang: 'uz' | 'en' | 'mixed' =
        res.replyLang === 'uz' || res.replyLang === 'en' || res.replyLang === 'mixed'
          ? res.replyLang
          : language === 'uz'
            ? 'uz'
            : 'en';

      const aiMsg: AIChatMessage = {
        id: makeSafeId('ai'),
        role: 'assistant',
        lang: replyLang,
        text: res.replyEn,
        uzHint: res.uzHint,
        correctionUz: res.correctionUz,
        suggestedReplies: Array.isArray(res.suggestedReplies)
          ? res.suggestedReplies.slice(0, 3)
          : [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      const finalId = targetSessionId;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === finalId
            ? {
                ...s,
                messages: [...s.messages, aiMsg],
                updatedAt: new Date().toISOString(),
              }
            : s,
        ),
      );
      onPracticeActivity();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'AI repetitor bilan bog‘lanishda xatolik yuz berdi.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const trimmed = initialPrompt?.trim();
    if (!trimmed || consumedPromptRef.current === trimmed) return;
    consumedPromptRef.current = trimmed;
    handleSend(trimmed, true);
    onConsumeInitialPrompt?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSend();
  };

  const lastAiMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  const placeholderText =
    language === 'en'
      ? 'Write in English (or ask "o‘zbekcha gapir")...'
      : language === 'uz'
        ? 'O‘zbekcha yozing (yoki "inglizcha gapir" deng)...'
        : 'O‘zbekcha yoki inglizcha yozing...';

  const historyPanelContent = (
    <div className="flex flex-col h-full">
      <div className="p-3.5 border-b border-indigo-100/80 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
          <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          Suhbatlar tarixi
        </span>
        <button
          type="button"
          onClick={() => setHistoryOpenMobile(false)}
          className="lg:hidden p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Yopish"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={handleStartNewChat}
          className="w-full py-2.5 px-3 rounded-xl fl-btn-gradient text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          Yangi suhbat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
        {sessions.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
            Hali saqlangan suhbatlar yo‘q
          </p>
        ) : (
          sessions.map((s) => {
            const isActive = s.id === activeSessionId;
            return (
              <div
                key={s.id}
                className={`group flex items-start gap-1 rounded-xl p-2 transition-colors ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/80'
                    : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectSession(s)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <MessageSquare
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <p
                      className={`text-xs font-semibold truncate ${
                        isActive
                          ? 'text-indigo-900 dark:text-indigo-100'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {s.title}
                    </p>
                  </div>
                  <p className="mt-1 pl-5 text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                    {s.messages.length} xabar · {formatSessionDate(s.updatedAt)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSession(s.id)}
                  aria-label="Suhbatni o‘chirish"
                  title="O‘chirish"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0 opacity-75 group-hover:opacity-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {sessions.length > 0 && (
        <div className="p-3 border-t border-indigo-100/80 dark:border-slate-800">
          {confirmClearAll ? (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-600 dark:text-slate-300 text-center">
                Barcha suhbatlar o‘chirilsinmi?
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Yo‘q
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  Ha, tozalash
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="w-full py-2 px-3 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Barchasini tozalash
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4 animate-view-in">
      {/* Header Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            AI Yordamchi
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Daraja: {userLevel} · Suhbatni tanlab, kelgan joyingizdan davom ettiring
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile history toggle */}
          <button
            type="button"
            onClick={() => setHistoryOpenMobile(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#131C31] border border-indigo-100 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 fl-card cursor-pointer"
          >
            <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Tarix ({sessions.length})
          </button>

          {/* Language Switcher */}
          <div
            className="flex items-center gap-1 p-1 bg-white dark:bg-[#131C31] border border-indigo-100 dark:border-slate-800 rounded-xl fl-card"
            role="group"
            aria-label="Suhbat tili"
          >
            {(
              [
                { id: 'auto', label: 'Avto' },
                { id: 'uz', label: 'O‘zbekcha' },
                { id: 'en', label: 'Inglizcha' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguage(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  language === opt.id
                    ? 'fl-btn-gradient text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131C31] border border-indigo-100 dark:border-slate-800 rounded-xl fl-card">
            <button
              type="button"
              onClick={() => setMode('conversation')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'conversation'
                  ? 'bg-indigo-50 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Erkin suhbat
            </button>
            <button
              type="button"
              onClick={() => setMode('vocab_coach')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'vocab_coach'
                  ? 'bg-indigo-50 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Yangi so‘z ustozi
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Chat + History Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[590px] max-h-[73vh]">
        {/* Desktop History Sidebar */}
        <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col bg-white dark:bg-[#131C31] border border-white dark:border-slate-800 rounded-3xl fl-card overflow-hidden">
          {historyPanelContent}
        </aside>

        {/* Active Chat Area */}
        <section className="lg:col-span-8 xl:col-span-9 bg-white dark:bg-[#131C31] border border-white dark:border-slate-800 rounded-3xl fl-card flex flex-col overflow-hidden min-h-0">
          {/* Active thread top bar */}
          {activeSession && (
            <div className="px-5 py-3 border-b border-indigo-100/80 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {activeSession.title}
                </p>
                <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                  {activeSession.messages.length} ta xabar · oxirgi faollik:{' '}
                  {formatSessionDate(activeSession.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteSession(activeSession.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Shu suhbatni tozalash"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Suhbatni o‘chirish</span>
              </button>
            </div>
          )}

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            {messages.length === 0 && !loading && (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6">
                <AITutorMascotArt className="w-24 h-24 mb-3 opacity-95" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Suhbatni boshlang
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md">
                  O‘zbekcha yoki inglizcha yozing — har bir suhbat alohida tarixda saqlanadi va xohlagan payt kelgan joyingizdan davom ettirasiz.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="px-4 py-2 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-slate-700 hover:bg-indigo-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const speechLang: 'uz' | 'en' = msg.lang === 'uz' ? 'uz' : 'en';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'fl-btn-gradient text-white rounded-br-sm'
                        : 'bg-indigo-50/70 dark:bg-[#0B1120] border border-indigo-100 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => speakText(msg.text, speechLang, 0.94)}
                          className="p-1 rounded text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0 cursor-pointer"
                          aria-label="Javobni eshitish"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {!isUser && msg.correctionUz && (
                      <div className="mt-2.5 pt-2.5 border-t border-indigo-100 dark:border-slate-800">
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                          Tuzatish:
                        </p>
                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {msg.correctionUz}
                        </p>
                      </div>
                    )}

                    {!isUser && msg.uzHint && (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {msg.uzHint}
                      </p>
                    )}
                  </div>
                  <span className="mt-1 px-1 text-[11px] font-mono text-slate-400 dark:text-slate-500">
                    {isUser ? 'Siz' : 'AI Repetitor'} · {msg.timestamp}
                  </span>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                Javob yozilmoqda...
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick suggested follow-ups */}
          {lastAiMsg?.suggestedReplies &&
            lastAiMsg.suggestedReplies.length > 0 &&
            !loading && (
              <div className="px-5 pb-3 flex items-center gap-2 overflow-x-auto">
                {lastAiMsg.suggestedReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => handleSend(reply)}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-full border border-indigo-100 dark:border-slate-700 bg-indigo-50/50 dark:bg-[#0B1120] hover:bg-indigo-100 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-indigo-100/80 dark:border-slate-800 flex items-center gap-2.5 bg-[#F8FAFF] dark:bg-[#0B1120]/60"
          >
            <input
              type="text"
              maxLength={600}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={placeholderText}
              className="flex-1 px-4 py-2.5 text-sm rounded-full bg-white dark:bg-[#131C31] border border-indigo-100 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full fl-btn-gradient disabled:opacity-50 text-white text-sm font-semibold transition-all cursor-pointer shrink-0"
              aria-label="Yuborish"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Yuborish</span>
            </button>
          </form>
        </section>
      </div>

      {/* Mobile History Drawer */}
      {historyOpenMobile && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex"
          onClick={() => setHistoryOpenMobile(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#131C31] border-r border-indigo-100 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            {historyPanelContent}
          </div>
        </div>
      )}
    </div>
  );
}
