import { useMemo, useState, type FormEvent } from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  GraduationCap,
  Heart,
  Plane,
  Send,
  Star,
  Target,
  Trophy,
  Utensils,
  Volume2,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS } from '../data/vocabulary';
import { formatShortUzDate, getLastNDaysKeys, speakEnglish } from '../lib/speech';
import {
  AITutorMascotArt,
  HeroLondonIllustration,
  PlacementClipboardArt,
} from './DashboardIllustrations';
import type { AppView, StudyLogRecord, UserProfileData, VocabWord } from '../types';

interface DashboardViewProps {
  profile: UserProfileData;
  signedIn: boolean;
  darkMode: boolean;
  hasUnsyncedLocal: boolean;
  syncing: boolean;
  stats: {
    learnedCount: number;
    learningCount: number;
    unlearnedCount: number;
    favoriteCount: number;
    mistakeWordIds: string[];
    todayLog: { wordsStudied: number; xpEarned: number };
    goalPercent: number;
    totalWordsCount: number;
    customCount: number;
    quizzesCount: number;
    overallAccuracy: number;
  };
  allWords: VocabWord[];
  studyLogs: Record<string, StudyLogRecord>;
  onNavigate: (view: AppView) => void;
  onOpenTopic: (topic: string) => void;
  onQuickAIAsk: (prompt: string) => void;
  onStartMistakesQuiz: () => void;
  onOpenNewCard: () => void;
  onSignIn: () => void;
  onSyncLocal: () => void;
}

const TOPIC_TILES = [
  {
    topic: 'Sayohat',
    label: 'Sayohat',
    bg: 'bg-[#DFF4FC] dark:bg-sky-950/50',
    iconColor: 'text-sky-600 dark:text-sky-300',
    icon: Plane,
  },
  {
    topic: 'Ish va biznes',
    label: 'Ish va kasb',
    bg: 'bg-[#FDEBD7] dark:bg-amber-950/45',
    iconColor: 'text-amber-600 dark:text-amber-300',
    icon: Briefcase,
  },
  {
    topic: 'Ta’lim',
    label: 'Ta’lim',
    bg: 'bg-[#E1EAFF] dark:bg-indigo-950/50',
    iconColor: 'text-indigo-600 dark:text-indigo-300',
    icon: GraduationCap,
  },
  {
    topic: 'Kundalik hayot',
    label: 'Hayot',
    bg: 'bg-[#FDE4EE] dark:bg-rose-950/45',
    iconColor: 'text-rose-500 dark:text-rose-300',
    icon: Heart,
  },
  {
    topic: 'Oziq-ovqat',
    label: 'Oziq-ovqat',
    bg: 'bg-[#E6ECFF] dark:bg-blue-950/50',
    iconColor: 'text-blue-600 dark:text-blue-300',
    icon: Utensils,
  },
];

export function DashboardView({
  profile,
  signedIn,
  darkMode,
  hasUnsyncedLocal,
  syncing,
  stats,
  allWords,
  studyLogs,
  onNavigate,
  onOpenTopic,
  onQuickAIAsk,
  onSyncLocal,
}: DashboardViewProps) {
  const [miniIdx, setMiniIdx] = useState(0);
  const [miniFlipped, setMiniFlipped] = useState(false);
  const [chartRange, setChartRange] = useState<7 | 14>(7);
  const [quickPrompt, setQuickPrompt] = useState('');

  // Pick a focused mini deck matching user's level or fallback to all words
  const miniDeck = useMemo(() => {
    const levelWords = allWords.filter((w) => w.level === profile.level);
    return (levelWords.length >= 4 ? levelWords : allWords).slice(0, 10);
  }, [allWords, profile.level]);

  const safeMiniIdx = miniDeck.length > 0 ? miniIdx % miniDeck.length : 0;
  const miniCard = miniDeck[safeMiniIdx];

  // Count unlocked achievements dynamically from real user metrics
  const unlockedCount = useMemo(() => {
    return ACHIEVEMENTS.filter((a) => {
      if (a.metric === 'learned') return stats.learnedCount >= a.target;
      if (a.metric === 'streak') return Math.max(profile.streak, profile.longestStreak) >= a.target;
      if (a.metric === 'custom') return stats.customCount >= a.target;
      if (a.metric === 'quizzes') return stats.quizzesCount >= a.target;
      if (a.metric === 'xp') return profile.totalXP >= a.target;
      return false;
    }).length;
  }, [profile.longestStreak, profile.streak, profile.totalXP, stats.customCount, stats.learnedCount, stats.quizzesCount]);

  // Real topic counts from library
  const topicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allWords.forEach((w) => {
      counts[w.topic] = (counts[w.topic] || 0) + 1;
    });
    return counts;
  }, [allWords]);

  // Real weekly/biweekly chart series from studyLogs
  const chartData = useMemo(() => {
    const uzDays = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
    return getLastNDaysKeys(chartRange).map((dateKey) => {
      const log = studyLogs[dateKey];
      const dt = new Date(`${dateKey}T12:00:00`);
      const label =
        chartRange === 7 ? uzDays[dt.getDay()] : formatShortUzDate(dateKey);
      return {
        label,
        words: log?.wordsStudied || 0,
        xp: log?.xpEarned || 0,
      };
    });
  }, [chartRange, studyLogs]);

  // Circular ring SVG math
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.goalPercent / 100);

  const handleQuickAISubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = quickPrompt.trim();
    if (!cleaned) {
      onNavigate('ai_tutor');
      return;
    }
    setQuickPrompt('');
    onQuickAIAsk(cleaned);
  };

  return (
    <div className="space-y-5 animate-view-in">
      {/* Unsynced local banner when user signs in */}
      {signedIn && hasUnsyncedLocal && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800">
          <p className="text-sm text-indigo-900 dark:text-indigo-200">
            Brauzerda saqlangan avvalgi natijalaringiz topildi — bulutga ko‘chirib olishingiz mumkin.
          </p>
          <button
            type="button"
            onClick={onSyncLocal}
            disabled={syncing}
            className="px-4 py-2 rounded-xl fl-btn-gradient text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {syncing ? 'Ko‘chirilmoqda...' : 'Bulutga ko‘chirish'}
          </button>
        </div>
      )}

      {/* HERO BANNER */}
      <section className="relative rounded-3xl fl-hero-gradient text-white overflow-hidden min-h-[168px] flex flex-col lg:flex-row items-stretch lg:items-center justify-between p-6 sm:p-7 gap-6">
        {/* Background illustration behind right side */}
        <div className="hidden md:block absolute right-0 bottom-0 top-0 w-[56%] pointer-events-none select-none opacity-95">
          <HeroLondonIllustration className="w-full h-full" />
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-white">
            Yangi bilimlar – katta imkoniyatlar!
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-blue-100">
            Ingliz tilini o‘rgan, orzularingga yaqinlash! · {profile.level}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('flashcards')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-indigo-700 hover:bg-blue-50 text-sm font-semibold shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            Boshlash
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Translucent Daily Goal Card inside Hero */}
        <div className="relative z-10 lg:w-56 shrink-0 rounded-2xl bg-white/18 backdrop-blur-md border border-white/25 p-4 text-white">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-50">
            <span className="w-6 h-6 rounded-full bg-rose-500/90 flex items-center justify-center shrink-0">
              <Target className="w-3.5 h-3.5 text-white" />
            </span>
            Kunlik maqsad
          </div>
          <p className="mt-2.5 text-xl font-bold tabular-nums">
            {profile.dailyGoal} ta <span className="text-sm font-medium text-blue-100">so‘z</span>
          </p>
          <div className="mt-2.5 h-2 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-transform duration-500 origin-left"
              style={{ transform: `scaleX(${Math.max(0.03, stats.goalPercent / 100)})` }}
            />
          </div>
          <p className="mt-1.5 text-right text-xs font-mono tabular-nums text-blue-100">
            {stats.todayLog.wordsStudied} / {profile.dailyGoal}
          </p>
        </div>
      </section>

      {/* ROW 1: 4 Compact KPI Cards */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Learned words */}
        <div className="bg-white dark:bg-[#131C31] rounded-2xl p-4 sm:p-5 fl-card border border-white dark:border-slate-800/80 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/25">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              O‘rganilgan so‘zlar
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {stats.learnedCount}
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                +{stats.todayLog.wordsStudied}
              </span>
            </div>
          </div>
        </div>

        {/* Streak */}
        <div className="bg-white dark:bg-[#131C31] rounded-2xl p-4 sm:p-5 fl-card border border-white dark:border-slate-800/80 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-500/25">
            <Flame className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Ketma-ket kunlar
            </p>
            <p className="mt-0.5 text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {profile.streak} kun
            </p>
          </div>
          <Calendar className="hidden sm:block w-6 h-6 text-rose-400/80 shrink-0" />
        </div>

        {/* Achievements */}
        <div className="bg-white dark:bg-[#131C31] rounded-2xl p-4 sm:p-5 fl-card border border-white dark:border-slate-800/80 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-green-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/25">
            <Star className="w-6 h-6 fill-current" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Yutuqlar
            </p>
            <p className="mt-0.5 text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {unlockedCount} ta
            </p>
          </div>
          <Trophy className="hidden sm:block w-6 h-6 text-amber-400 shrink-0" />
        </div>

        {/* XP & Accuracy */}
        <div className="bg-white dark:bg-[#131C31] rounded-2xl p-4 sm:p-5 fl-card border border-white dark:border-slate-800/80 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-sky-400 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/25">
            <Clock className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              To‘plangan XP
            </p>
            <p className="mt-0.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {profile.totalXP} XP
            </p>
          </div>
          <BarChart3 className="hidden sm:block w-6 h-6 text-blue-500/80 shrink-0" />
        </div>
      </section>

      {/* ROW 2: Placement Test + Interactive Mini Flashcard + Daily Goal Ring */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Placement Test Card */}
        <div className="lg:col-span-4 bg-white dark:bg-[#131C31] rounded-3xl p-5 fl-card border border-white dark:border-slate-800/80 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Darajani aniqlash testi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ingliz tili darajangizni bilib oling
              </p>
            </div>
          </div>

          <div className="my-3 flex items-center justify-center">
            <PlacementClipboardArt className="w-44 h-36" />
          </div>

          <button
            type="button"
            onClick={() => onNavigate('placement')}
            className="w-full py-2.5 px-4 rounded-full fl-btn-gradient text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            Testni boshlash
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Mini Interactive Flashcard Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#131C31] rounded-3xl p-5 fl-card border border-white dark:border-slate-800/80 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-500 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Flashcard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                So‘zlarni tez va oson yodda saqlang
              </p>
            </div>
          </div>

          {miniCard ? (
            <div className="my-4 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMiniFlipped(false);
                  setMiniIdx((i) => (i - 1 + miniDeck.length) % miniDeck.length);
                }}
                aria-label="Oldingi so‘z"
                className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-slate-700 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div
                role="button"
                tabIndex={0}
                onClick={() => setMiniFlipped((f) => !f)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setMiniFlipped((f) => !f);
                  }
                }}
                className="flex-1 min-w-0 bg-gradient-to-br from-[#F7F9FF] to-[#EEF2FF] dark:from-[#1A2440] dark:to-[#162039] border border-indigo-100 dark:border-slate-700 rounded-2xl px-4 py-5 text-center shadow-sm cursor-pointer transition-transform hover:scale-[1.01] select-none"
              >
                <div className="flex items-center justify-center gap-2.5">
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 truncate">
                    {miniCard.english}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(miniCard.english);
                    }}
                    aria-label="Talaffuzni tinglash"
                    className="w-8 h-8 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-sm"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                {miniCard.transcription && (
                  <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                    {miniCard.transcription}
                  </p>
                )}
                <p className="mt-2.5 text-sm font-medium text-indigo-700 dark:text-indigo-300">
                  {miniFlipped ? miniCard.uzbek : 'Tarjimani ko‘rish uchun bosing'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMiniFlipped(false);
                  setMiniIdx((i) => (i + 1) % miniDeck.length);
                }}
                aria-label="Keyingi so‘z"
                className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-slate-700 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {safeMiniIdx + 1} / {miniDeck.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setMiniFlipped(false);
                setMiniIdx((i) => (i + 1) % Math.max(1, miniDeck.length));
              }}
              className="px-5 py-2 rounded-full fl-btn-gradient text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
            >
              Keyingisi
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daily Goal Circular Ring Card */}
        <div className="lg:col-span-3 bg-white dark:bg-[#131C31] rounded-3xl p-5 fl-card border border-white dark:border-slate-800/80 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kunlik maqsad
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Bugun {profile.dailyGoal} ta so‘z
              </p>
            </div>
            <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
          </div>

          <div className="my-4 flex items-center justify-center gap-4">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                <defs>
                  <linearGradient id="goalRingGrad" x1="0" y1="0" x2="112" y2="112" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#3B82F6" />
                    <stop offset="1" stopColor="#14B8A6" />
                  </linearGradient>
                </defs>
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke={darkMode ? '#1E293B' : '#E6ECFA'}
                  strokeWidth="12"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#goalRingGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {stats.goalPercent}%
              </span>
            </div>

            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {stats.todayLog.wordsStudied} / {profile.dailyGoal}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                so‘z
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('flashcards')}
            className="w-full py-2.5 px-4 rounded-full fl-btn-gradient text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            Davom etish
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ROW 3: Topic Tiles + Smooth Stats Area Chart + AI Assistant Quick Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Vocabulary Topics Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#131C31] rounded-3xl p-5 fl-card border border-white dark:border-slate-800/80 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  So‘zlar kutubxonasi
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mavzular bo‘yicha so‘zlar to‘plami
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Barchasi <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {TOPIC_TILES.map((item) => {
              const Icon = item.icon;
              const count = topicCounts[item.topic] || 0;
              return (
                <button
                  key={item.topic}
                  type="button"
                  onClick={() => onOpenTopic(item.topic)}
                  className={`${item.bg} rounded-2xl p-3 flex flex-col items-center text-center gap-2 hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer`}
                >
                  <span className={`w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-900/40 flex items-center justify-center ${item.iconColor}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 w-full">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      ({count} so‘z)
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Learning Stats Smooth Area Chart */}
        <div className="lg:col-span-4 bg-white dark:bg-[#131C31] rounded-3xl p-5 fl-card border border-white dark:border-slate-800/80 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                O‘quv statistikasi
              </h2>
            </div>

            <select
              value={chartRange}
              onChange={(e) => setChartRange(Number(e.target.value) as 7 | 14)}
              aria-label="Davrni tanlash"
              className="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              <option value={7}>Hafta</option>
              <option value={14}>14 kun</option>
            </select>
          </div>

          <div className="h-[142px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 6, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="flStatsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F6EF7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#4F6EF7" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: darkMode ? '#94A3B8' : '#64748B', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                    borderColor: darkMode ? '#334155' : '#E2E8F0',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: darkMode ? '#F1F5F9' : '#0F172A',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="words"
                  name="So‘zlar"
                  stroke="#4361EE"
                  strokeWidth={3}
                  fill="url(#flStatsFill)"
                  dot={{ r: 3.5, fill: '#4361EE', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Assistant Quick Card */}
        <div className="lg:col-span-3 rounded-3xl p-5 fl-card bg-gradient-to-br from-[#EDE9FE] via-[#E0E7FF] to-[#DDD6FE] dark:from-[#231E4F] dark:via-[#1E254F] dark:to-[#2B1F54] border border-indigo-200/60 dark:border-indigo-800/60 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-base font-bold text-indigo-950 dark:text-white">
              AI Yordamchi
            </h2>
            <p className="text-xs text-indigo-900/75 dark:text-indigo-200/80 mt-1 max-w-[160px] leading-relaxed">
              Savollaringiz bormi? O‘zbekcha yoki inglizcha yozing!
            </p>
          </div>

          <div className="absolute -right-1 bottom-12 pointer-events-none select-none">
            <AITutorMascotArt className="w-24 h-24 sm:w-28 sm:h-28" />
          </div>

          <form onSubmit={handleQuickAISubmit} className="relative z-10 mt-12 flex items-center gap-2">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Savol bering..."
              className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white/95 dark:bg-[#0F172A]/90 border border-indigo-200/70 dark:border-indigo-700/60 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 shadow-sm"
            />
            <button
              type="submit"
              aria-label="AI ga yuborish"
              className="w-9 h-9 rounded-full fl-btn-gradient text-white flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
