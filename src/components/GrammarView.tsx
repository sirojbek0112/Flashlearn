import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Volume2, ArrowRight } from 'lucide-react';
import { checkGrammarWithAI } from '../lib/aiClient';
import { speakEnglish } from '../lib/speech';
import type { AIGrammarResponse, CEFRLevel } from '../types';

interface GrammarViewProps {
  userLevel: CEFRLevel;
  onPracticeActivity: () => void;
}

const SAMPLE_SENTENCES = [
  'She go to school yesterday and meet her friends.',
  'I am learning English since two years for my job.',
  'He don’t have many time to finish this report.',
];

export function GrammarView({ userLevel, onPracticeActivity }: GrammarViewProps) {
  const [sentence, setSentence] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIGrammarResponse | null>(null);

  const analyze = async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await checkGrammarWithAI(clean, userLevel);
      setResult(res);
      onPracticeActivity();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Grammatika tahlilida xatolik yuz berdi.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    analyze(sentence);
  };

  return (
    <div className="space-y-6 animate-view-in max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Grammatika tahlili
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Inglizcha gapingizni kiriting — AI xatolarni topadi va o‘zbek tilida qoidasini tushuntiradi.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <label className="block">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Inglizcha gap yoki qisqa matn
          </span>
          <textarea
            rows={4}
            maxLength={600}
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder="Masalan: Yesterday I go to the market and buy fresh apples."
            className="mt-2 w-full px-4 py-3 text-sm sm:text-base rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none resize-none"
          />
        </label>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {sentence.length} / 600 belgi
          </span>
          <button
            type="submit"
            disabled={loading || sentence.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Tahlil qilinmoqda...
              </>
            ) : (
              'Xatolarni tekshirish'
            )}
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sinab ko‘rish uchun namunalar:
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_SENTENCES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSentence(s);
                  analyze(s);
                }}
                className="text-left px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6 animate-view-in">
          <div className="flex items-start gap-3">
            {result.isCorrect ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {result.isCorrect
                  ? 'Ajoyib! Gap grammatik jihatdan to‘g‘ri.'
                  : `${result.mistakes?.length || 1} ta tuzatish tavsiya etiladi`}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {result.summaryUz}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  To‘g‘ri variant
                </span>
                <button
                  type="button"
                  onClick={() => speakEnglish(result.correctedEn)}
                  className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded cursor-pointer"
                  aria-label="To‘g‘ri gapni tinglash"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-base font-medium text-slate-900 dark:text-slate-100">
                {result.correctedEn}
              </p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                {result.translationUz}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tabiiyroq uslub
                </span>
                <button
                  type="button"
                  onClick={() => speakEnglish(result.naturalAlternativeEn)}
                  className="p-1 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded cursor-pointer"
                  aria-label="Tabiiy gapni tinglash"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-base font-medium text-slate-900 dark:text-slate-100">
                {result.naturalAlternativeEn}
              </p>
            </div>
          </div>

          {result.mistakes && result.mistakes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Xatolar bo‘yicha batafsil izoh
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {result.mistakes.map((m, idx) => (
                  <div key={idx} className="p-4 space-y-1.5 bg-white dark:bg-[#0F172A]/40">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="line-through text-red-600 dark:text-red-400 font-medium">
                        {m.original}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {m.correction}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {m.categoryUz}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {m.explanationUz}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
