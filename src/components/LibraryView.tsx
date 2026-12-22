import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Edit3,
  Heart,
  Loader2,
  Plus,
  Search,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { CEFR_LEVELS, TOPICS } from '../data/vocabulary';
import { suggestNewWordsWithAI } from '../lib/aiClient';
import { speakEnglish } from '../lib/speech';
import type {
  AIWordSuggestion,
  CEFRLevel,
  VocabWord,
  WordProgressRecord,
  WordStatus,
} from '../types';

export type LibraryStatusFilter = 'all' | 'unlearned' | 'learning' | 'learned' | 'favorites' | 'custom' | 'mistakes';

interface LibraryViewProps {
  allWords: VocabWord[];
  wordProgress: Record<string, WordProgressRecord>;
  userLevel: CEFRLevel;
  initialSearch?: string;
  initialTopic?: string;
  initialStatusFilter?: LibraryStatusFilter;
  onSetStatus: (wordId: string, status: WordStatus) => void;
  onToggleFavorite: (wordId: string) => void;
  onOpenAIExplain: (word: string) => void;
  onOpenNewCard: () => void;
  onEditCard: (card: VocabWord) => void;
  onDeleteCard: (cardId: string) => void;
  onQuickSaveCard: (card: Omit<VocabWord, 'id' | 'isCustom'>) => Promise<void>;
}

export function LibraryView({
  allWords,
  wordProgress,
  userLevel,
  initialSearch = '',
  initialTopic = 'all',
  initialStatusFilter = 'all',
  onSetStatus,
  onToggleFavorite,
  onOpenAIExplain,
  onOpenNewCard,
  onEditCard,
  onDeleteCard,
  onQuickSaveCard,
}: LibraryViewProps) {
  const [search, setSearch] = useState(initialSearch);
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>(initialTopic);
  const [statusFilter, setStatusFilter] = useState<LibraryStatusFilter>(initialStatusFilter);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setTopicFilter(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  // AI Word Builder state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderTopic, setBuilderTopic] = useState<string>(TOPICS[0]);
  const [builderLevel, setBuilderLevel] = useState<CEFRLevel>(userLevel);
  const [builderLoading, setBuilderLoading] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AIWordSuggestion[]>([]);
  const [savedSuggestions, setSavedSuggestions] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allWords.filter((w) => {
      if (levelFilter !== 'all' && w.level !== levelFilter) return false;
      if (topicFilter !== 'all' && w.topic !== topicFilter) return false;

      const prog = wordProgress[w.id];
      const status = prog?.status || 'new';
      if (statusFilter === 'learned' && status !== 'learned') return false;
      if (statusFilter === 'learning' && status !== 'learning') return false;
      if (statusFilter === 'unlearned' && status === 'learned') return false;
      if (statusFilter === 'favorites' && !prog?.favorite) return false;
      if (statusFilter === 'custom' && !w.isCustom) return false;
      if (statusFilter === 'mistakes' && !(prog && prog.mistakes > 0 && status !== 'learned')) return false;

      if (q) {
        return (
          w.english.toLowerCase().includes(q) ||
          w.uzbek.toLowerCase().includes(q) ||
          w.topic.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allWords, levelFilter, search, statusFilter, topicFilter, wordProgress]);

  const handleGenerateWords = async () => {
    setBuilderLoading(true);
    setBuilderError(null);
    setSuggestions([]);
    try {
      const existing = allWords.map((w) => w.english);
      const res = await suggestNewWordsWithAI(builderLevel, builderTopic, existing);
      setSuggestions(Array.isArray(res.words) ? res.words : []);
      setSavedSuggestions({});
    } catch (err) {
      setBuilderError(
        err instanceof Error
          ? err.message
          : 'Yangi so‘zlar yaratishda xatolik yuz berdi.',
      );
    } finally {
      setBuilderLoading(false);
    }
  };

  const handleAddSuggestion = async (s: AIWordSuggestion) => {
    await onQuickSaveCard({
      english: s.english,
      uzbek: s.uzbek,
      transcription: s.transcription,
      partOfSpeech: s.partOfSpeech,
      level: builderLevel,
      topic: builderTopic,
      exampleEn: s.exampleEn,
      exampleUz: s.exampleUz,
    });
    setSavedSuggestions((prev) => ({ ...prev, [s.english]: true }));
  };

  const statusTabs: { id: LibraryStatusFilter; label: string }[] = [
    { id: 'all', label: 'Barchasi' },
    { id: 'unlearned', label: 'O‘rganilmagan' },
    { id: 'learned', label: 'O‘rganilgan' },
    { id: 'favorites', label: 'Sevimlilar' },
    { id: 'mistakes', label: 'Xatolar' },
    { id: 'custom', label: 'Shaxsiy' },
  ];

  return (
    <div className="space-y-6 animate-view-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            So‘zlar kutubxonasi
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Daraja, mavzu va o‘rganish holati bo‘yicha qidiring · {filtered.length} ta so‘z topildi
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setBuilderOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wand2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            AI so‘z taklifi
          </button>
          <button
            type="button"
            onClick={onOpenNewCard}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Yangi kartochka
          </button>
        </div>
      </div>

      {/* Collapsible AI Word Builder */}
      {builderOpen && (
        <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 animate-view-in">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Daraja
                </span>
                <select
                  value={builderLevel}
                  onChange={(e) => setBuilderLevel(e.target.value as CEFRLevel)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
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
                  value={builderTopic}
                  onChange={(e) => setBuilderTopic(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={handleGenerateWords}
              disabled={builderLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {builderLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Tayyorlanmoqda...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  5 ta yangi so‘z topish
                </>
              )}
            </button>
          </div>

          {builderError && (
            <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-4 py-3">
              {builderError}
            </p>
          )}

          {suggestions.length > 0 && (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {suggestions.map((s) => {
                const isAdded = savedSuggestions[s.english];
                return (
                  <div
                    key={s.english}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#0B1120]/60"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {s.english}
                        </span>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {s.transcription}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {s.partOfSpeech}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
                        {s.uzbek}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {s.exampleEn} — {s.exampleUz}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isAdded}
                      onClick={() => handleAddSuggestion(s)}
                      className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 cursor-default'
                          : 'bg-blue-700 hover:bg-blue-800 text-white'
                      }`}
                    >
                      {isAdded ? 'Qo‘shildi' : 'Kutubxonaga qo‘shish'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Inglizcha yoki o‘zbekcha so‘z qidiring..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              aria-label="Daraja bo‘yicha filtrlash"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Barcha darajalar</option>
              {CEFR_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              aria-label="Mavzu bo‘yicha filtrlash"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Barcha mavzular</option>
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg overflow-x-auto">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid or Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <BookOpenCheck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Hech qanday so‘z topilmadi
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Qidiruv so‘zini o‘zgartiring, filtrlarni tozalang yoki yangi shaxsiy kartochka yarating.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setLevelFilter('all');
              setTopicFilter('all');
              setStatusFilter('all');
            }}
            className="mt-4 px-4 py-2 text-sm font-medium rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
          >
            Filtrlarni tozalash
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((word) => {
            const prog = wordProgress[word.id];
            const isLearned = prog?.status === 'learned';
            const isFav = Boolean(prog?.favorite);

            return (
              <article
                key={word.id}
                className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {word.level} · {word.topic}
                        {word.isCustom ? ' · Shaxsiy' : ''}
                      </p>
                      <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                        {word.english}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        {word.transcription || '—'} · {word.partOfSpeech}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakEnglish(word.english)}
                        className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        aria-label={`${word.english} talaffuzi`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(word.id)}
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          isFav
                            ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                            : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        aria-label={isFav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 text-base font-semibold text-blue-800 dark:text-blue-300">
                    {word.uzbek}
                  </p>

                  {word.exampleEn && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {word.exampleEn}
                      </p>
                      {word.exampleUz && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {word.exampleUz}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSetStatus(word.id, isLearned ? 'learning' : 'learned')}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isLearned
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isLearned ? 'O‘rganildi' : 'Belgilash'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenAIExplain(word.english)}
                      className="px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      AI tahlil
                    </button>
                    {word.isCustom && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditCard(word)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          aria-label="Tahrirlash"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCard(word.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
