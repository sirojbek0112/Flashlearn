import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckSquare,
  ChevronDown,
  FileCheck2,
  Home,
  Layers,
  LogIn,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Star,
  Sun,
  User,
  X,
  Loader2,
} from 'lucide-react';
import { useFlashLearnStore } from './hooks/useFlashLearnStore';
import { DashboardView } from './components/DashboardView';
import { LibraryView, type LibraryStatusFilter } from './components/LibraryView';
import { FlashcardsView } from './components/FlashcardsView';
import { QuizView } from './components/QuizView';
import { AITutorView } from './components/AITutorView';
import { GrammarView } from './components/GrammarView';
import { PlacementView } from './components/PlacementView';
import { StatsView } from './components/StatsView';
import { ProfileView } from './components/ProfileView';
import { WordAIModal } from './components/WordAIModal';
import { CustomCardModal } from './components/CustomCardModal';
import { FlashLearnLogoMark } from './components/DashboardIllustrations';
import type { AppView, QuizType, VocabWord } from './types';

type NavKey = AppView | 'my_words';

const NAV_ITEMS: { id: NavKey; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Bosh sahifa', icon: Home },
  { id: 'library', label: 'So‘zlar kutubxonasi', icon: BookOpen },
  { id: 'flashcards', label: 'Flashcard', icon: Layers },
  { id: 'quiz', label: 'Testlar', icon: CheckSquare },
  { id: 'my_words', label: 'Mening so‘zlarim', icon: Star },
  { id: 'stats', label: 'Statistika', icon: BarChart3 },
  { id: 'ai_tutor', label: 'AI Yordamchi', icon: MessageSquare },
  { id: 'grammar', label: 'Grammatika', icon: FileCheck2 },
  { id: 'profile', label: 'Profil', icon: User },
];

const MOBILE_PRIMARY_NAV: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Asosiy', icon: Home },
  { id: 'library', label: 'Lug‘at', icon: BookOpen },
  { id: 'flashcards', label: 'Karta', icon: Layers },
  { id: 'quiz', label: 'Test', icon: CheckSquare },
  { id: 'ai_tutor', label: 'AI', icon: MessageSquare },
];

export default function App() {
  const store = useFlashLearnStore();
  const [view, setView] = useState<AppView>('dashboard');
  const [activeNavKey, setActiveNavKey] = useState<NavKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quizInitialMode, setQuizInitialMode] = useState<QuizType>('vocabulary');
  const [explainWord, setExplainWord] = useState<string | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<VocabWord | null>(null);

  // Cross-view deep links for global search, topic tiles, My Words, and AI quick prompt
  const [topSearch, setTopSearch] = useState('');
  const [libSearch, setLibSearch] = useState('');
  const [libTopic, setLibTopic] = useState('all');
  const [libStatus, setLibStatus] = useState<LibraryStatusFilter>('all');
  const [pendingAIPrompt, setPendingAIPrompt] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const reminderFiredDate = useRef<string>('');
  const notifRef = useRef<HTMLDivElement | null>(null);

  const navigate = (next: NavKey) => {
    setActiveNavKey(next);
    if (next === 'my_words') {
      setLibTopic('all');
      setLibSearch('');
      setLibStatus('favorites');
      setView('library');
    } else {
      if (next === 'library') {
        setLibTopic('all');
        setLibSearch('');
        setLibStatus('all');
      }
      setView(next);
    }
    setMobileMenuOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Close notification popover on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [notifOpen]);

  // Gentle in-app daily study reminder check
  useEffect(() => {
    if (!store.profile.reminderEnabled) return;
    const interval = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const today = now.toISOString().slice(0, 10);
      if (
        `${hh}:${mm}` === store.profile.reminderTime &&
        reminderFiredDate.current !== today &&
        store.stats.todayLog.wordsStudied < store.profile.dailyGoal
      ) {
        reminderFiredDate.current = today;
        store.showToast(
          `Bugungi maqsadingizdan ${store.profile.dailyGoal - store.stats.todayLog.wordsStudied} ta so‘z qoldi. Keling, mashq qilamiz!`,
          'info',
        );
      }
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [store]);

  const handleGlobalSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = topSearch.trim();
    setLibSearch(q);
    setLibTopic('all');
    setLibStatus('all');
    setActiveNavKey('library');
    setView('library');
  };

  const handleOpenTopic = (topic: string) => {
    setLibTopic(topic);
    setLibSearch('');
    setLibStatus('all');
    setActiveNavKey('library');
    setView('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickAIAsk = (prompt: string) => {
    setPendingAIPrompt(prompt);
    setActiveNavKey('ai_tutor');
    setView('ai_tutor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenNewCard = () => {
    setEditingCard(null);
    setCardModalOpen(true);
  };

  const handleEditCard = (card: VocabWord) => {
    setEditingCard(card);
    setCardModalOpen(true);
  };

  const handleStartMistakesQuiz = () => {
    setQuizInitialMode('mistakes');
    navigate('quiz');
  };

  // Real actionable notifications list
  const remainingToday = Math.max(
    0,
    store.profile.dailyGoal - store.stats.todayLog.wordsStudied,
  );
  const notifications: { id: string; title: string; action: () => void }[] = [];
  if (remainingToday > 0) {
    notifications.push({
      id: 'goal',
      title: `Kunlik maqsadingizdan ${remainingToday} ta so‘z qoldi`,
      action: () => navigate('flashcards'),
    });
  }
  if (store.stats.mistakeWordIds.length > 0) {
    notifications.push({
      id: 'mistakes',
      title: `${store.stats.mistakeWordIds.length} ta xato so‘z qayta mashq qilishni kutmoqda`,
      action: handleStartMistakesQuiz,
    });
  }
  if (!store.profile.placementCompleted) {
    notifications.push({
      id: 'placement',
      title: 'Ingliz tili darajangizni aniqlash testini topshiring',
      action: () => navigate('placement'),
    });
  }

  return (
    <div className="min-h-screen bg-[#F3F5FD] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-[#0F172A] border-r border-indigo-100/80 dark:border-slate-800/90 z-30 overflow-hidden">
        {/* Subtle bottom wave decoration matching reference */}
        <svg
          viewBox="0 0 260 64"
          className="pointer-events-none select-none absolute bottom-0 left-0 w-full opacity-90 dark:opacity-35"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          <path d="M0 36C45 14 95 52 155 30C200 14 232 24 260 18V64H0V36Z" fill="#60A5FA" fillOpacity="0.45" />
          <path d="M0 46C55 28 110 60 175 40C215 28 240 36 260 32V64H0V46Z" fill="#6366F1" fillOpacity="0.55" />
        </svg>

        {/* Brand Lockup */}
        <div className="px-6 pt-6 pb-5 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex flex-col items-center cursor-pointer group"
          >
            <FlashLearnLogoMark className="w-12 h-12 transition-transform group-hover:scale-105" />
            <span className="mt-2 text-2xl font-bold font-display tracking-tight whitespace-nowrap">
              <span className="text-slate-900 dark:text-white">Flash</span>
              <span className="text-indigo-600 dark:text-indigo-400">Learn</span>
            </span>
          </button>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-snug">
            Ingliz tilini o‘rganish endi oson!
          </p>
        </div>

        {/* Navigation */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-3.5 py-2 space-y-1" aria-label="Asosiy menyu">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              activeNavKey === item.id ||
              (view === 'library' && activeNavKey === 'my_words' && item.id === 'my_words');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'fl-btn-gradient text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-indigo-50/80 dark:hover:bg-slate-800/70 hover:text-indigo-700 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Controls */}
        <div className="relative z-10 p-4 space-y-3 pb-7">
          {!store.user && (
            <div className="rounded-2xl bg-gradient-to-br from-[#F7F3FF] to-[#EEF2FF] dark:from-[#1B1D3B] dark:to-[#162039] border border-indigo-100 dark:border-indigo-900/60 p-3.5 text-center">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Bulutda saqlash
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Natijalaringiz yo‘qolmasligi uchun Google bilan kiring.
              </p>
              <button
                type="button"
                onClick={store.handleGoogleSignIn}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full fl-btn-gradient text-white text-xs font-semibold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Kirish
              </button>
            </div>
          )}

          {/* Light / Dark pill switcher matching reference */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-indigo-50/90 dark:bg-slate-800/90 border border-indigo-100/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => store.setDarkMode(false)}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                !store.darkMode
                  ? 'bg-white text-amber-500 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => store.setDarkMode(true)}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                store.darkMode
                  ? 'bg-slate-900 text-indigo-300 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 inset-x-0 h-14 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-indigo-100 dark:border-slate-800 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="inline-flex items-center gap-2 cursor-pointer"
        >
          <FlashLearnLogoMark className="w-7 h-7" />
          <span className="text-lg font-bold font-display tracking-tight whitespace-nowrap">
            <span className="text-slate-900 dark:text-white">Flash</span>
            <span className="text-indigo-600 dark:text-indigo-400">Learn</span>
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => store.setDarkMode((d) => !d)}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Mavzuni almashtirish"
          >
            {store.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Menyuni ochish"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex justify-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#0F172A] border-l border-indigo-100 dark:border-slate-800 p-5 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="text-lg font-bold font-display text-slate-900 dark:text-slate-100">
                Bo‘limlar
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeNavKey === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'fl-btn-gradient text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            {!store.user && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  store.handleGoogleSignIn();
                }}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full fl-btn-gradient text-white text-sm font-semibold cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Google bilan kirish
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 pt-14 lg:pt-0 pb-20 lg:pb-10 min-w-0 flex flex-col">
        {/* Desktop Top Search & Profile Bar */}
        <header className="hidden lg:flex items-center justify-between gap-6 px-8 pt-5 pb-2 max-w-[1280px] w-full mx-auto">
          <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={topSearch}
              onChange={(e) => setTopSearch(e.target.value)}
              placeholder="So‘z yoki mavzuni qidiring..."
              className="w-full pl-11 pr-4 py-2.5 text-sm rounded-full bg-white dark:bg-[#131C31] border border-indigo-100/90 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none fl-card"
            />
          </form>

          <div className="flex items-center gap-3 shrink-0">
            {/* Real Reminders / Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Bildirishnomalar"
                className="relative w-10 h-10 rounded-full bg-white dark:bg-[#131C31] border border-indigo-100/90 dark:border-slate-800 fl-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {notifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#131C31] border border-indigo-100 dark:border-slate-800 shadow-xl p-4 z-40 animate-view-in">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2.5">
                    Eslatmalar
                  </p>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Bugungi barcha vazifalar bajarilgan!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={n.action}
                          className="w-full text-left p-2.5 rounded-xl bg-indigo-50/70 dark:bg-slate-800/70 hover:bg-indigo-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                        >
                          {n.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile Button */}
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-white dark:bg-[#131C31] border border-indigo-100/90 dark:border-slate-800 fl-card hover:border-indigo-300 dark:hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <div className="w-8 h-8 rounded-full fl-btn-gradient text-white text-xs font-bold flex items-center justify-center shrink-0">
                {(store.profile.displayName || 'O').slice(0, 1).toUpperCase()}
              </div>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 max-w-[140px] truncate">
                {store.profile.displayName}
              </span>
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 min-w-0">
          {store.loadingData ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600 dark:text-indigo-400 mb-3" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Ma’lumotlaringiz yuklanmoqda...
              </p>
            </div>
          ) : (
            <>
              {view === 'dashboard' && (
                <DashboardView
                  profile={store.profile}
                  signedIn={Boolean(store.user)}
                  darkMode={store.darkMode}
                  hasUnsyncedLocal={store.hasUnsyncedLocal}
                  syncing={store.syncing}
                  stats={store.stats}
                  allWords={store.allWords}
                  studyLogs={store.studyLogs}
                  onNavigate={(v) => navigate(v)}
                  onOpenTopic={handleOpenTopic}
                  onQuickAIAsk={handleQuickAIAsk}
                  onStartMistakesQuiz={handleStartMistakesQuiz}
                  onOpenNewCard={handleOpenNewCard}
                  onSignIn={store.handleGoogleSignIn}
                  onSyncLocal={store.syncLocalToCloud}
                />
              )}

              {view === 'library' && (
                <LibraryView
                  allWords={store.allWords}
                  wordProgress={store.wordProgress}
                  userLevel={store.profile.level}
                  initialSearch={libSearch}
                  initialTopic={libTopic}
                  initialStatusFilter={libStatus}
                  onSetStatus={store.setWordStatus}
                  onToggleFavorite={store.toggleFavorite}
                  onOpenAIExplain={(w) => setExplainWord(w)}
                  onOpenNewCard={handleOpenNewCard}
                  onEditCard={handleEditCard}
                  onDeleteCard={store.deleteCustomCard}
                  onQuickSaveCard={async (card) => {
                    await store.saveCustomCard(card);
                  }}
                />
              )}

              {view === 'flashcards' && (
                <FlashcardsView
                  allWords={store.allWords}
                  wordProgress={store.wordProgress}
                  onSetStatus={store.setWordStatus}
                  onToggleFavorite={store.toggleFavorite}
                  onOpenAIExplain={(w) => setExplainWord(w)}
                />
              )}

              {view === 'quiz' && (
                <QuizView
                  allWords={store.allWords}
                  wordProgress={store.wordProgress}
                  userLevel={store.profile.level}
                  initialMode={quizInitialMode}
                  onRecordAnswer={store.recordAnswerOutcome}
                  onCompleteQuiz={store.saveQuizResult}
                />
              )}

              {view === 'ai_tutor' && (
                <AITutorView
                  userId={store.user?.uid}
                  userLevel={store.profile.level}
                  initialPrompt={pendingAIPrompt}
                  onConsumeInitialPrompt={() => setPendingAIPrompt('')}
                  onPracticeActivity={() => {
                    store.recordPracticeXP(5);
                  }}
                />
              )}

              {view === 'grammar' && (
                <GrammarView
                  userLevel={store.profile.level}
                  onPracticeActivity={() => {
                    store.recordPracticeXP(5);
                  }}
                />
              )}

              {view === 'placement' && (
                <PlacementView
                  currentLevel={store.profile.level}
                  onSaveLevel={(lvl, score, total) => {
                    store.saveQuizResult('placement', lvl, score, total, []);
                    store.showToast(
                      `Darajangiz aniqlandi: ${lvl}!`,
                      'success',
                    );
                  }}
                />
              )}

              {view === 'stats' && (
                <StatsView
                  profile={store.profile}
                  studyLogs={store.studyLogs}
                  quizResults={store.quizResults}
                  darkMode={store.darkMode}
                  stats={store.stats}
                />
              )}

              {view === 'profile' && (
                <ProfileView
                  profile={store.profile}
                  signedIn={Boolean(store.user)}
                  darkMode={store.darkMode}
                  hasUnsyncedLocal={store.hasUnsyncedLocal}
                  syncing={store.syncing}
                  onToggleDark={() => store.setDarkMode((d) => !d)}
                  onSavePreferences={store.updateProfilePreferences}
                  onSignIn={store.handleGoogleSignIn}
                  onSignOut={store.handleSignOut}
                  onSyncLocal={store.syncLocalToCloud}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (compact <= 60px) */}
      <nav
        aria-label="Mobil navigatsiya"
        className="lg:hidden fixed bottom-0 inset-x-0 h-[60px] z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-t border-indigo-100 dark:border-slate-800 grid grid-cols-5"
      >
        {MOBILE_PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <WordAIModal
        word={explainWord}
        level={store.profile.level}
        onClose={() => setExplainWord(null)}
      />

      <CustomCardModal
        open={cardModalOpen}
        editingCard={editingCard}
        defaultLevel={store.profile.level}
        onClose={() => {
          setCardModalOpen(false);
          setEditingCard(null);
        }}
        onSave={async (card, id) => {
          await store.saveCustomCard(card, id);
        }}
      />

      {/* Toast Notification */}
      {store.toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-xl shadow-lg border text-sm font-medium animate-view-in ${
            store.toast.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : store.toast.type === 'error'
                ? 'bg-red-900 text-white border-red-700'
                : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {store.toast.message}
        </div>
      )}
    </div>
  );
}
