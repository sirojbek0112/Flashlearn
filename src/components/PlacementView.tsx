import { useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { LEVEL_META, PLACEMENT_QUESTIONS } from '../data/vocabulary';
import type { CEFRLevel } from '../types';

interface PlacementViewProps {
  currentLevel: CEFRLevel;
  onSaveLevel: (level: CEFRLevel, score: number, total: number) => void;
}

function estimateLevel(score: number, total: number): CEFRLevel {
  const ratio = score / Math.max(1, total);
  if (ratio >= 0.9) return 'Advanced';
  if (ratio >= 0.72) return 'Upper-Intermediate';
  if (ratio >= 0.5) return 'Intermediate';
  if (ratio >= 0.3) return 'Elementary';
  return 'Beginner';
}

export function PlacementView({ currentLevel, onSaveLevel }: PlacementViewProps) {
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [resultLevel, setResultLevel] = useState<CEFRLevel>(currentLevel);
  const [score, setScore] = useState(0);

  const handleSelect = (optIdx: number) => {
    const nextAnswers = [...answers, optIdx];
    setAnswers(nextAnswers);

    if (index + 1 >= PLACEMENT_QUESTIONS.length) {
      let correct = 0;
      PLACEMENT_QUESTIONS.forEach((q, i) => {
        if (nextAnswers[i] === q.correctIndex) correct += 1;
      });
      const lvl = estimateLevel(correct, PLACEMENT_QUESTIONS.length);
      setScore(correct);
      setResultLevel(lvl);
      setDone(true);
      onSaveLevel(lvl, correct, PLACEMENT_QUESTIONS.length);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const reset = () => {
    setStarted(true);
    setIndex(0);
    setAnswers([]);
    setDone(false);
  };

  if (!started) {
    return (
      <div className="max-w-4xl animate-view-in grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        <div className="md:col-span-7 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              12 ta savol · Taxminan 3 daqiqa
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Darajani aniqlash testi
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Beginner (A1) dan Advanced (C1) gacha bo‘lgan savollar orqali ingliz tili darajangizni aniqlang. Natija asosida AI repetitor va mashqlar sizga moslashtiriladi.
            </p>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Hozirgi darajangiz: <span className="font-semibold text-slate-800 dark:text-slate-200">{currentLevel}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStarted(true)}
            className="mt-8 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer w-fit"
          >
            Testni boshlash
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="md:col-span-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F172A] min-h-[240px]">
          <img
            src="/src/assets/images/placement_compass_art_1797672860866.jpg"
            alt="Darajani aniqlash kompas va kitob illyustratsiyasi"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  if (done) {
    const info = LEVEL_META[resultLevel];
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-5 animate-view-in">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Natijangiz saqlandi · {score} / {PLACEMENT_QUESTIONS.length} to‘g‘ri
          </p>
          <h2 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
            {resultLevel} ({info.code})
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {info.descUz}. Endi AI mashqlar va suhbatlar shu darajaga mos olib boriladi.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Qayta topshirish
        </button>
      </div>
    );
  }

  const q = PLACEMENT_QUESTIONS[index];
  const progress = Math.round(((index + 1) / PLACEMENT_QUESTIONS.length) * 100);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-view-in">
      <div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Daraja testi · {q.level}</span>
          <span className="font-mono tabular-nums">
            {index + 1} / {PLACEMENT_QUESTIONS.length}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-700 dark:bg-blue-500 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {q.questionUz}
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {q.questionEn}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {q.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelect(idx)}
              className="px-4 py-3.5 text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1120] hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
