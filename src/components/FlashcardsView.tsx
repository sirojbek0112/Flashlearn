import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  RotateCcw,
  Shuffle,
  Volume2,
  Wand2,
} from 'lucide-react';
import { CEFR_LEVELS, TOPICS } from '../data/vocabulary';
import { speakEnglish } from '../lib/speech';
import type { VocabWord, WordProgressRecord, WordStatus } from '../types';

interface FlashcardsViewProps {
  allWords: VocabWord[];
  wordProgress: Record<string, WordProgressRecord>;
  onSetStatus: (wordId: string, status: WordStatus) => void;
  onToggleFavorite: (wordId: string) => void;
  onOpenAIExplain: (word: string) => void;
}

export function FlashcardsView({
  allWords,
  wordProgress,
  onSetStatus,
  onToggleFavorite,
  onOpenAIExplain,
}: FlashcardsViewProps) {
  const [deckLevel, setDeckLevel] = useState<string>('all');
  const [deckTopic, setDeckTopic] = useState<string>('all');
  const [deckScope, setDeckScope] = useState<'all' | 'unlearned' | 'favorites' | 'mistakes' | 'custom'>('all');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);

  const deck = useMemo(() => {
    const base = allWords.filter((w) => {
      if (deckLevel !== 'all' && w.level !== deckLevel) return false;
      if (deckTopic !== 'all' && w.topic !== deckTopic) return false;
      const prog = wordProgress[w.id];
      const status = prog?.status || 'new';
      if (deckScope === 'unlearned' && status === 'learned') return false;
      if (deckScope === 'favorites' && !prog?.favorite) return false;
      if (deckScope === 'mistakes' && !(prog && prog.mistakes > 0 && status !== 'learned')) return false;
      if (deckScope === 'custom' && !w.isCustom) return false;
      return true;
    });

    if (!shuffledOrder) return base;
    const rank = new Map(shuffledOrder.map((id, i) => [id, i]));
    return [...base].sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
  }, [allWords, deckLevel, deckScope, deckTopic, shuffledOrder, wordProgress]);

  const safeIndex = deck.length > 0 ? Math.min(index, deck.length - 1) : 0;
  const current = deck[safeIndex] || null;
  const currentProg = current ? wordProgress[current.id] : undefined;

  const goNext = useCallback(() => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev + 1) % deck.length);
  }, [deck.length]);

  const goPrev = useCallback(() => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev - 1 + deck.length) % deck.length);
  }, [deck.length]);

  const handleShuffle = () => {
    const ids = deck.map((w) => w.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setIndex(0);
    setFlipped(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev]);

  const progressPct = deck.length > 0 ? Math.round(((safeIndex + 1) / deck.length) * 100) : 0;

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Flashcard mashqlari
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kartochkani bosing yoki Space tugmasi orqali ag‘daring
          </p>
        </div>

        <button
          type="button"
          onClick={handleShuffle}
          disabled={deck.length < 2}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 w-fit"
        >
          <Shuffle className="w-4 h-4" />
          Aralashtirish
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <select
          value={deckScope}
          onChange={(e) => {
            setDeckScope(e.target.value as typeof deckScope);
            setIndex(0);
            setFlipped(false);
          }}
          aria-label="To‘plam turi"
          className="px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
        >
          <option value="all">Barcha so‘zlar</option>
          <option value="unlearned">O‘rganilmaganlar</option>
          <option value="favorites">Sevimlilar</option>
          <option value="mistakes">Xato qilinganlar</option>
          <option value="custom">Shaxsiy kartochkalar</option>
        </select>

        <select
          value={deckLevel}
          onChange={(e) => {
            setDeckLevel(e.target.value);
            setIndex(0);
            setFlipped(false);
          }}
          aria-label="Daraja"
          className="px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
        >
          <option value="all">Barcha darajalar</option>
          {CEFR_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <select
          value={deckTopic}
          onChange={(e) => {
            setDeckTopic(e.target.value);
            setIndex(0);
            setFlipped(false);
          }}
          aria-label="Mavzu"
          className="px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
        >
          <option value="all">Barcha mavzular</option>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {!current ? (
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Tanlangan filtrda kartochka topilmadi
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Boshqa to‘plam yoki darajani tanlab ko‘ring.
          </p>
          <button
            type="button"
            onClick={() => {
              setDeckScope('all');
              setDeckLevel('all');
              setDeckTopic('all');
              setIndex(0);
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            Barcha so‘zlarni ochish
          </button>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Progress header */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
              <span>
                {current.level} · {current.topic}
              </span>
              <span className="font-mono tabular-nums">
                {safeIndex + 1} / {deck.length}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-700 dark:bg-blue-500 transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
          </div>

          {/* 3D Flip Card */}
          <div className="perspective-1200">
            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setFlipped((f) => !f);
              }}
              aria-label="Kartochkani ag‘darish"
              className={`flashcard-inner relative w-full min-h-[340px] sm:min-h-[370px] cursor-pointer select-none ${
                flipped ? 'is-flipped' : ''
              }`}
            >
              {/* Front */}
              <div className="backface-hidden absolute inset-0 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 flex flex-col justify-between shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Inglizcha · {current.partOfSpeech}
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => speakEnglish(current.english, 0.95)}
                      className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      aria-label="Oddiy tezlikda eshitish"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(current.english, 0.68)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Sekin talaffuz"
                    >
                      0.7x
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(current.id)}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        currentProg?.favorite
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                      }`}
                      aria-label="Sevimliga qo‘shish"
                    >
                      <Heart className={`w-5 h-5 ${currentProg?.favorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="text-center py-6">
                  <p className="text-4xl sm:text-5xl font-bold font-display tracking-tight text-slate-900 dark:text-slate-100">
                    {current.english}
                  </p>
                  {current.transcription && (
                    <p className="mt-3 text-base font-mono text-slate-500 dark:text-slate-400">
                      {current.transcription}
                    </p>
                  )}
                </div>

                <p className="text-center text-xs text-slate-400 dark:text-slate-500">
                  Tarjima va misolni ko‘rish uchun bosing
                </p>
              </div>

              {/* Back */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 bg-slate-900 dark:bg-[#19253F] border border-slate-800 dark:border-slate-700 rounded-2xl p-8 flex flex-col justify-between text-white shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-blue-300">
                    O‘zbekcha tarjimasi
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAIExplain(current.english);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    AI tushuntirish
                  </button>
                </div>

                <div className="text-center py-4 space-y-5">
                  <p className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-white">
                    {current.uzbek}
                  </p>
                  {current.exampleEn && (
                    <div className="max-w-lg mx-auto space-y-1.5 pt-4 border-t border-white/15">
                      <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
                        {current.exampleEn}
                      </p>
                      {current.exampleUz && (
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {current.exampleUz}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
                  <span>{current.english}</span>
                  {current.transcription && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{current.transcription}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card Actions */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onSetStatus(current.id, 'learning');
                goNext();
              }}
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-300 text-sm font-medium hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Yana takrorlash
            </button>

            <button
              type="button"
              onClick={() => {
                onSetStatus(current.id, 'learned');
                goNext();
              }}
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Bildim (O‘rganildi)
            </button>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Oldingi
            </button>
            <button
              type="button"
              onClick={() => onOpenAIExplain(current.english)}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              AI misol gaplar yaratish
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Keyingi
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
