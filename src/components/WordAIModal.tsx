import { useEffect, useState } from 'react';
import { Volume2, X, Loader2, AlertCircle, RotateCcw } from 'lucide-react';
import { explainWordWithAI } from '../lib/aiClient';
import { speakEnglish } from '../lib/speech';
import type { AIExplanationResponse, CEFRLevel } from '../types';

interface WordAIModalProps {
  word: string | null;
  level: CEFRLevel;
  onClose: () => void;
}

export function WordAIModal({ word, level, onClose }: WordAIModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AIExplanationResponse | null>(null);

  const loadExplanation = async (target: string) => {
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const res = await explainWordWithAI(target, level);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'AI tushuntirishini yuklashda xatolik yuz berdi.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (word) {
      loadExplanation(word);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, level]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (word) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [word, onClose]);

  if (!word) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="AI so‘z tushuntirishi"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-view-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-white/95 dark:bg-[#131C31]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              AI tushuntirish · {level}
            </p>
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {word}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => speakEnglish(word)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Talaffuzni tinglash"
            >
              <Volume2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {loading && (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-spin mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                So‘z tahlil qilinmoqda va misol gaplar tuzilmoqda...
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Bu bir necha soniya davom etadi
              </p>
            </div>
          )}

          {error && !loading && (
            <div className="py-10 text-center">
              <div className="w-12 h-12 mx-auto rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mb-3">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 max-w-md mx-auto mb-5">
                {error}
              </p>
              <button
                type="button"
                onClick={() => loadExplanation(word)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Qayta urinish
              </button>
            </div>
          )}

          {data && !loading && (
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span className="font-mono">{data.ipa}</span>
                  <span aria-hidden="true">·</span>
                  <span>{data.partOfSpeech}</span>
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {data.uzbekMeaning}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {data.explanationUz}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Qo‘llanish bo‘yicha maslahat
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {data.usageTipUz}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                  Misol gaplar va tarjimalari
                </h4>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {data.examples?.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-white dark:bg-[#0F172A]/60 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {ex.en}
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {ex.uz}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakEnglish(ex.en, 0.92)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                        aria-label="Gapni eshitish"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Sinonimlar
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {data.synonyms?.length ? data.synonyms.join(' · ') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Antonimlar
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {data.antonyms?.length ? data.antonyms.join(' · ') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Birikmalar
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {data.collocations?.length ? data.collocations.join(' · ') : '—'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
