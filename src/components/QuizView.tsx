import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Volume2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { CEFR_LEVELS, TOPICS } from '../data/vocabulary';
import { generateExerciseWithAI } from '../lib/aiClient';
import { speakEnglish } from '../lib/speech';
import type {
  CEFRLevel,
  QuizType,
  VocabWord,
  WordProgressRecord,
} from '../types';

interface QuizQuestion {
  id: string;
  wordId?: string;
  promptEn: string;
  promptUz: string;
  options: string[];
  correctIndex: number;
  explanationUz: string;
  wordLabel: string;
}

interface QuizViewProps {
  allWords: VocabWord[];
  wordProgress: Record<string, WordProgressRecord>;
  userLevel: CEFRLevel;
  initialMode?: QuizType;
  onRecordAnswer: (wordId: string, isCorrect: boolean) => void;
  onCompleteQuiz: (
    type: QuizType,
    level: CEFRLevel,
    score: number,
    total: number,
    wrongWords: string[],
  ) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function QuizView({
  allWords,
  wordProgress,
  userLevel,
  initialMode = 'vocabulary',
  onRecordAnswer,
  onCompleteQuiz,
}: QuizViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel>(userLevel);
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [mode, setMode] = useState<QuizType>(initialMode);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [wrongWords, setWrongWords] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [titleUz, setTitleUz] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mistakeWords = useMemo(() => {
    return allWords.filter((w) => {
      const p = wordProgress[w.id];
      return p && p.mistakes > 0 && p.status !== 'learned';
    });
  }, [allWords, wordProgress]);

  const startStandardQuiz = (quizMode: 'vocabulary' | 'mistakes') => {
    setError(null);
    let pool =
      quizMode === 'mistakes'
        ? mistakeWords
        : allWords.filter((w) => {
            if (w.level !== selectedLevel) return false;
            if (selectedTopic !== 'all' && w.topic !== selectedTopic) return false;
            return true;
          });

    if (quizMode === 'vocabulary' && pool.length < 4) {
      pool = allWords.filter((w) => w.level === selectedLevel);
    }
    if (pool.length === 0) {
      setError(
        quizMode === 'mistakes'
          ? 'Hozircha xato qilingan so‘zlar mavjud emas. Avval oddiy testdan boshlang.'
          : 'Bu filtr bo‘yicha yetarli so‘z topilmadi.',
      );
      return;
    }

    const picked = shuffle(pool).slice(0, Math.min(8, pool.length));
    const built: QuizQuestion[] = picked.map((target) => {
      const distractors = shuffle(
        allWords.filter((w) => w.id !== target.id && w.uzbek !== target.uzbek),
      )
        .slice(0, 3)
        .map((w) => w.uzbek);
      const options = shuffle([target.uzbek, ...distractors]);
      return {
        id: target.id,
        wordId: target.id,
        promptEn: target.english,
        promptUz: 'To‘g‘ri o‘zbekcha tarjimani tanlang:',
        options,
        correctIndex: options.indexOf(target.uzbek),
        explanationUz: target.exampleEn
          ? `${target.exampleEn} — ${target.exampleUz}`
          : `${target.english} — ${target.uzbek}`,
        wordLabel: target.english,
      };
    });

    setMode(quizMode);
    setTitleUz(
      quizMode === 'mistakes'
        ? 'Xato qilingan so‘zlarni qayta mashq qilish'
        : `${selectedLevel} bo‘yicha lug‘at testi`,
    );
    setQuestions(built);
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setWrongWords([]);
    setFinished(false);
  };

  const startAIQuiz = async () => {
    setError(null);
    setAiLoading(true);
    try {
      const topicLabel = selectedTopic === 'all' ? 'Kundalik hayot' : selectedTopic;
      const focusWords = shuffle(mistakeWords).slice(0, 4).map((w) => w.english);
      const res = await generateExerciseWithAI(selectedLevel, topicLabel, focusWords);
      const mapped: QuizQuestion[] = (res.questions || []).map((q, idx) => ({
        id: `ai-q-${idx}`,
        promptEn: q.promptEn,
        promptUz: q.promptUz,
        options: Array.isArray(q.options) ? q.options : [],
        correctIndex: Number(q.correctIndex) || 0,
        explanationUz: q.explanationUz,
        wordLabel: q.promptEn.slice(0, 50),
      }));
      if (mapped.length === 0) {
        throw new Error('AI savollar qaytara olmadi. Qayta urinib ko‘ring.');
      }
      setMode('ai_exercise');
      setTitleUz(res.titleUz || `${selectedLevel} AI mashqi`);
      setQuestions(mapped);
      setCurrentIdx(0);
      setSelectedOpt(null);
      setScore(0);
      setWrongWords([]);
      setFinished(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'AI mashqini yaratishda xatolik yuz berdi.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleChoose = (optIdx: number) => {
    if (selectedOpt !== null) return;
    const q = questions[currentIdx];
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === q.correctIndex;
    if (isCorrect) {
      setScore((s) => s + 1);
    } else {
      setWrongWords((prev) => [...prev, q.wordLabel]);
    }
    if (q.wordId) {
      onRecordAnswer(q.wordId, isCorrect);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
      onCompleteQuiz(mode, selectedLevel, score, questions.length, wrongWords);
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedOpt(null);
  };

  const resetQuiz = () => {
    setQuestions([]);
    setFinished(false);
    setSelectedOpt(null);
    setError(null);
  };

  // Setup Screen
  if (questions.length === 0) {
    return (
      <div className="space-y-6 animate-view-in max-w-4xl">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Test va savol-javob
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            O‘z bilimingizni sinang, xato so‘zlarni takrorlang yoki darajangizga mos AI mashq tuzing.
          </p>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Daraja
              </span>
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value as CEFRLevel)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                {CEFR_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Mavzu
              </span>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value="all">Barcha mavzular</option>
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <button
              type="button"
              onClick={() => startStandardQuiz('vocabulary')}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 bg-slate-50/60 dark:bg-[#0B1120]/60 transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Lug‘at testi
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedLevel} darajasidagi so‘zlardan 8 savolli tezkor tarjima testi.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
                Boshlash <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => startStandardQuiz('mistakes')}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-500 bg-slate-50/60 dark:bg-[#0B1120]/60 transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Xatolarni qaytarish
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Oldin xato qilingan {mistakeWords.length} ta so‘zni qayta mustahkamlang.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                Mashq qilish <RotateCcw className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              disabled={aiLoading}
              onClick={startAIQuiz}
              className="text-left p-5 rounded-xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer flex flex-col justify-between disabled:opacity-60"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-blue-950 dark:text-blue-100">
                    AI maxsus mashq
                  </h3>
                  {aiLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                  ) : (
                    <Wand2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  )}
                </div>
                <p className="mt-1.5 text-xs text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
                  Gemini AI sizning darajangizga mos 5 ta kontekstli savol yaratadi.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-800 dark:text-blue-300">
                {aiLoading ? 'Tuzilmoqda...' : 'AI mashq tuzish'} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Finished Summary Screen
  if (finished) {
    const accuracy = Math.round((score / Math.max(1, questions.length)) * 100);
    return (
      <div className="max-w-2xl mx-auto animate-view-in bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-6">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {titleUz}
          </p>
          <h2 className="mt-1 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {score} / {questions.length} ({accuracy}%)
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {accuracy >= 80
              ? 'Ajoyib natija! Bilimingiz mustahkam ekan.'
              : 'Yaxshi harakat! Xato qilingan so‘zlarni qayta takrorlab ko‘ring.'}
          </p>
        </div>

        {wrongWords.length > 0 && (
          <div className="text-left p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Takrorlash kerak bo‘lganlar:
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {wrongWords.join(' · ')}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={resetQuiz}
            className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Boshqa test tanlash
          </button>
        </div>
      </div>
    );
  }

  // Active Question
  const q = questions[currentIdx];
  const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-view-in">
      <div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>{titleUz}</span>
          <span className="font-mono tabular-nums">
            Savol {currentIdx + 1} / {questions.length}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-700 dark:bg-blue-500 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {q.promptUz}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {q.promptEn}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => speakEnglish(q.promptEn)}
            className="p-2.5 rounded-lg text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Savolni tinglash"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {q.options.map((opt, idx) => {
            const isSelected = selectedOpt === idx;
            const isCorrectOpt = idx === q.correctIndex;
            let styles =
              'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1120] hover:border-blue-400 dark:hover:border-blue-500 text-slate-900 dark:text-slate-100';
            if (selectedOpt !== null) {
              if (isCorrectOpt) {
                styles =
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200';
              } else if (isSelected) {
                styles =
                  'border-red-500 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200';
              } else {
                styles =
                  'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-[#0B1120]/40 text-slate-400 dark:text-slate-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={selectedOpt !== null}
                onClick={() => handleChoose(idx)}
                className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${styles}`}
              >
                <span>{opt}</span>
                {selectedOpt !== null && isCorrectOpt && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                {selectedOpt !== null && isSelected && !isCorrectOpt && (
                  <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {selectedOpt !== null && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {q.explanationUz}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {currentIdx + 1 >= questions.length ? 'Natijani ko‘rish' : 'Keyingi savol'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
