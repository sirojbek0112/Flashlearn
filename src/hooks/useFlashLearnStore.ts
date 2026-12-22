import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from '../lib/firebase';
import { getTodayKey, getYesterdayKey, makeSafeId } from '../lib/speech';
import { CORE_VOCABULARY } from '../data/vocabulary';
import type {
  CEFRLevel,
  QuizResultRecord,
  QuizType,
  StudyLogRecord,
  UserProfileData,
  VocabWord,
  WordProgressRecord,
  WordStatus,
} from '../types';

const LS_KEY = 'flashlearn_local_state_v1';
const THEME_KEY = 'flashlearn_theme';

interface LocalSnapshot {
  profile: UserProfileData;
  wordProgress: Record<string, WordProgressRecord>;
  customCards: VocabWord[];
  studyLogs: Record<string, StudyLogRecord>;
  quizResults: QuizResultRecord[];
}

function defaultProfile(overrides?: Partial<UserProfileData>): UserProfileData {
  return {
    uid: 'guest',
    displayName: 'O‘rganuvchi',
    email: '',
    level: 'Intermediate',
    dailyGoal: 10,
    reminderTime: '20:00',
    reminderEnabled: false,
    streak: 0,
    longestStreak: 0,
    lastStudyDate: '',
    totalXP: 0,
    placementCompleted: false,
    ...overrides,
  };
}

function loadLocalSnapshot(): LocalSnapshot {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) {
      return {
        profile: defaultProfile(),
        wordProgress: {},
        customCards: [],
        studyLogs: {},
        quizResults: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    return {
      profile: { ...defaultProfile(), ...(parsed.profile || {}) },
      wordProgress: parsed.wordProgress || {},
      customCards: Array.isArray(parsed.customCards) ? parsed.customCards : [],
      studyLogs: parsed.studyLogs || {},
      quizResults: Array.isArray(parsed.quizResults) ? parsed.quizResults : [],
    };
  } catch {
    return {
      profile: defaultProfile(),
      wordProgress: {},
      customCards: [],
      studyLogs: {},
      quizResults: [],
    };
  }
}

function saveLocalSnapshot(snap: LocalSnapshot): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function tsToIso(val: unknown): string {
  if (val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function safeLevel(val: unknown): CEFRLevel {
  const valid: CEFRLevel[] = [
    'Beginner',
    'Elementary',
    'Intermediate',
    'Upper-Intermediate',
    'Advanced',
  ];
  return valid.includes(val as CEFRLevel) ? (val as CEFRLevel) : 'Intermediate';
}

export function useFlashLearnStore() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const initialLocal = useMemo(() => loadLocalSnapshot(), []);
  const [profile, setProfile] = useState<UserProfileData>(initialLocal.profile);
  const [wordProgress, setWordProgress] = useState<Record<string, WordProgressRecord>>(
    initialLocal.wordProgress,
  );
  const [customCards, setCustomCards] = useState<VocabWord[]>(initialLocal.customCards);
  const [studyLogs, setStudyLogs] = useState<Record<string, StudyLogRecord>>(
    initialLocal.studyLogs,
  );
  const [quizResults, setQuizResults] = useState<QuizResultRecord[]>(initialLocal.quizResults);
  const [hasUnsyncedLocal, setHasUnsyncedLocal] = useState<boolean>(() => {
    const hasProgress = Object.keys(initialLocal.wordProgress).length > 0;
    const hasCustom = initialLocal.customCards.length > 0;
    return hasProgress || hasCustom;
  });

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      setToast({ message, type });
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 3600);
    },
    [],
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Persist guest snapshot in localStorage when signed out
  useEffect(() => {
    if (!authReady || user) return;
    const snap: LocalSnapshot = {
      profile,
      wordProgress,
      customCards,
      studyLogs,
      quizResults,
    };
    saveLocalSnapshot(snap);
    setHasUnsyncedLocal(
      Object.keys(wordProgress).length > 0 || customCards.length > 0,
    );
  }, [authReady, user, profile, wordProgress, customCards, studyLogs, quizResults]);

  // Boot connection check once
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Auth listener & cloud loader
  const loadCloudData = useCallback(
    async (firebaseUser: User) => {
      setLoadingData(true);
      const uid = firebaseUser.uid;
      try {
        const profileRef = doc(db, 'users', uid);
        const profileSnap = await getDoc(profileRef);

        if (profileSnap.exists()) {
          const d = profileSnap.data();
          setProfile({
            uid,
            displayName: String(d.displayName || firebaseUser.displayName || 'O‘rganuvchi'),
            email: String(d.email || firebaseUser.email || ''),
            level: safeLevel(d.level),
            dailyGoal: Number(d.dailyGoal) || 10,
            reminderTime: String(d.reminderTime || '20:00'),
            reminderEnabled: Boolean(d.reminderEnabled),
            streak: Number(d.streak) || 0,
            longestStreak: Number(d.longestStreak) || 0,
            lastStudyDate: String(d.lastStudyDate || ''),
            totalXP: Number(d.totalXP) || 0,
            placementCompleted: Boolean(d.placementCompleted),
          });
        } else {
          const fresh = defaultProfile({
            uid,
            displayName: clampStr(firebaseUser.displayName || 'O‘rganuvchi', 80) || 'O‘rganuvchi',
            email: clampStr(firebaseUser.email || '', 160),
          });
          await setDoc(profileRef, {
            ...fresh,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(fresh);
        }

        // Load wordProgress (bounded)
        const wpPath = `users/${uid}/wordProgress`;
        const wpSnap = await getDocs(query(collection(db, wpPath), limit(400)));
        const wpMap: Record<string, WordProgressRecord> = {};
        wpSnap.forEach((docSnap) => {
          const d = docSnap.data();
          wpMap[docSnap.id] = {
            wordId: docSnap.id,
            status: (d.status as WordStatus) || 'new',
            favorite: Boolean(d.favorite),
            mistakes: Number(d.mistakes) || 0,
            correctCount: Number(d.correctCount) || 0,
            lastReviewedIso: tsToIso(d.lastReviewed),
          };
        });
        setWordProgress(wpMap);

        // Load customCards (bounded)
        const ccPath = `users/${uid}/customCards`;
        const ccSnap = await getDocs(query(collection(db, ccPath), limit(200)));
        const ccList: VocabWord[] = [];
        ccSnap.forEach((docSnap) => {
          const d = docSnap.data();
          ccList.push({
            id: docSnap.id,
            english: String(d.english || ''),
            uzbek: String(d.uzbek || ''),
            transcription: String(d.transcription || ''),
            partOfSpeech: String(d.partOfSpeech || 'ot'),
            level: safeLevel(d.level),
            topic: String(d.topic || 'Kundalik hayot'),
            exampleEn: String(d.exampleEn || ''),
            exampleUz: String(d.exampleUz || ''),
            isCustom: true,
          });
        });
        setCustomCards(ccList);

        // Load recent 30 studyLogs
        const slPath = `users/${uid}/studyLogs`;
        const slSnap = await getDocs(query(collection(db, slPath), limit(35)));
        const slMap: Record<string, StudyLogRecord> = {};
        slSnap.forEach((docSnap) => {
          const d = docSnap.data();
          slMap[docSnap.id] = {
            date: String(d.date || docSnap.id),
            wordsStudied: Number(d.wordsStudied) || 0,
            quizCorrect: Number(d.quizCorrect) || 0,
            quizTotal: Number(d.quizTotal) || 0,
            xpEarned: Number(d.xpEarned) || 0,
          };
        });
        setStudyLogs(slMap);

        // Load recent 25 quizResults
        const qrPath = `users/${uid}/quizResults`;
        const qrSnap = await getDocs(
          query(collection(db, qrPath), orderBy('createdAt', 'desc'), limit(25)),
        );
        const qrList: QuizResultRecord[] = [];
        qrSnap.forEach((docSnap) => {
          const d = docSnap.data();
          qrList.push({
            id: docSnap.id,
            quizType: (d.quizType as QuizType) || 'vocabulary',
            level: safeLevel(d.level),
            score: Number(d.score) || 0,
            total: Number(d.total) || 1,
            accuracy: Number(d.accuracy) || 0,
            wrongWords: Array.isArray(d.wrongWords) ? d.wrongWords.slice(0, 20) : [],
            createdAtIso: tsToIso(d.createdAt),
          });
        });
        setQuizResults(qrList);
      } catch (err) {
        console.error('Cloud load error:', err);
        showToast('Bulut ma’lumotlarini yuklashda xatolik yuz berdi.', 'error');
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch {
          // already logged
        }
      } finally {
        setLoadingData(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        await loadCloudData(firebaseUser);
      } else {
        const local = loadLocalSnapshot();
        setProfile(local.profile);
        setWordProgress(local.wordProgress);
        setCustomCards(local.customCards);
        setStudyLogs(local.studyLogs);
        setQuizResults(local.quizResults);
      }
    });
    return unsub;
  }, [loadCloudData]);

  // All combined words (core catalog + user custom cards)
  const allWords = useMemo<VocabWord[]>(() => {
    return [...customCards, ...CORE_VOCABULARY];
  }, [customCards]);

  // Compute updated streak helper
  const computeStreakUpdate = useCallback(
    (current: UserProfileData, xpDelta: number, extra?: Partial<UserProfileData>) => {
      const today = getTodayKey();
      const yesterday = getYesterdayKey();
      let nextStreak = current.streak;
      if (current.lastStudyDate !== today) {
        nextStreak = current.lastStudyDate === yesterday ? current.streak + 1 : 1;
      }
      const nextLongest = Math.max(current.longestStreak, nextStreak);
      return {
        streak: Math.min(10000, nextStreak),
        longestStreak: Math.min(10000, nextLongest),
        lastStudyDate: today,
        totalXP: Math.min(10000000, current.totalXP + xpDelta),
        ...extra,
      };
    },
    [],
  );

  // Record daily activity log (both state & cloud)
  const bumpStudyLog = useCallback(
    async (wordsDelta: number, correctDelta: number, totalDelta: number, xpDelta: number) => {
      const today = getTodayKey();
      const curLog = studyLogs[today];
      const nextLog: StudyLogRecord = {
        date: today,
        wordsStudied: Math.min(5000, (curLog?.wordsStudied || 0) + wordsDelta),
        quizCorrect: Math.min(5000, (curLog?.quizCorrect || 0) + correctDelta),
        quizTotal: Math.min(5000, (curLog?.quizTotal || 0) + totalDelta),
        xpEarned: Math.min(500000, (curLog?.xpEarned || 0) + xpDelta),
      };
      setStudyLogs((prev) => ({ ...prev, [today]: nextLog }));

      const profileUpdate: Partial<UserProfileData> = computeStreakUpdate(profile, xpDelta);
      setProfile((prev) => ({ ...prev, ...computeStreakUpdate(prev, xpDelta) }));

      if (user) {
        const logPath = `users/${user.uid}/studyLogs/${today}`;
        try {
          await setDoc(doc(db, logPath), {
            ...nextLog,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('StudyLog write failed:', err);
        }
        try {
          await updateDoc(doc(db, `users/${user.uid}`), {
            ...profileUpdate,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Profile streak update failed:', err);
        }
      }
    },
    [computeStreakUpdate, profile, studyLogs, user],
  );

  // Update word status (learned / learning / new)
  const updateWordProgress = useCallback(
    async (
      wordId: string,
      patch: Partial<Pick<WordProgressRecord, 'status' | 'favorite' | 'mistakes' | 'correctCount'>>,
      recordStudy = false,
      xpReward = 0,
    ) => {
      const nowIso = new Date().toISOString();
      let nextRecord: WordProgressRecord = {
        wordId,
        status: 'new',
        favorite: false,
        mistakes: 0,
        correctCount: 0,
        lastReviewedIso: nowIso,
      };
      setWordProgress((prev) => {
        const cur = prev[wordId] || nextRecord;
        nextRecord = {
          wordId,
          status: patch.status ?? cur.status,
          favorite: patch.favorite ?? cur.favorite,
          mistakes: Math.min(100000, Math.max(0, patch.mistakes ?? cur.mistakes)),
          correctCount: Math.min(100000, Math.max(0, patch.correctCount ?? cur.correctCount)),
          lastReviewedIso: nowIso,
        };
        return { ...prev, [wordId]: nextRecord };
      });

      if (user) {
        const path = `users/${user.uid}/wordProgress/${wordId}`;
        try {
          await setDoc(doc(db, path), {
            wordId: nextRecord.wordId,
            status: nextRecord.status,
            favorite: nextRecord.favorite,
            mistakes: nextRecord.mistakes,
            correctCount: nextRecord.correctCount,
            lastReviewed: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Word progress write failed:', err);
          showToast('O‘zgarishni bulutga saqlab bo‘lmadi.', 'error');
        }
      }

      if (recordStudy || xpReward > 0) {
        await bumpStudyLog(recordStudy ? 1 : 0, 0, 0, xpReward);
      }
    },
    [bumpStudyLog, showToast, user],
  );

  const setWordStatus = useCallback(
    async (wordId: string, status: WordStatus) => {
      const prevStatus = wordProgress[wordId]?.status;
      const isNewlyLearned = status === 'learned' && prevStatus !== 'learned';
      await updateWordProgress(
        wordId,
        { status },
        isNewlyLearned || status === 'learning',
        isNewlyLearned ? 15 : 5,
      );
      if (isNewlyLearned) {
        showToast('Ajoyib! So‘z o‘rganilganlar ro‘yxatiga qo‘shildi (+15 XP).', 'success');
      }
    },
    [showToast, updateWordProgress, wordProgress],
  );

  const toggleFavorite = useCallback(
    async (wordId: string) => {
      const nextFav = !wordProgress[wordId]?.favorite;
      await updateWordProgress(wordId, { favorite: nextFav }, false, 0);
      showToast(
        nextFav ? 'So‘z sevimlilarga qo‘shildi.' : 'So‘z sevimlilardan olib tashlandi.',
        'info',
      );
    },
    [showToast, updateWordProgress, wordProgress],
  );

  const recordAnswerOutcome = useCallback(
    async (wordId: string, isCorrect: boolean) => {
      const cur = wordProgress[wordId];
      const nextCorrect = (cur?.correctCount || 0) + (isCorrect ? 1 : 0);
      const nextMistakes = (cur?.mistakes || 0) + (isCorrect ? 0 : 1);
      const nextStatus: WordStatus =
        isCorrect && nextCorrect >= 2 ? 'learned' : isCorrect ? cur?.status === 'learned' ? 'learned' : 'learning' : 'learning';
      await updateWordProgress(
        wordId,
        {
          correctCount: nextCorrect,
          mistakes: nextMistakes,
          status: nextStatus,
        },
        false,
        0,
      );
    },
    [updateWordProgress, wordProgress],
  );

  const saveQuizResult = useCallback(
    async (
      quizType: QuizType,
      level: CEFRLevel,
      score: number,
      total: number,
      wrongWords: string[],
    ) => {
      const safeTotal = Math.max(1, total);
      const safeScore = Math.min(safeTotal, Math.max(0, score));
      const accuracy = Math.round((safeScore / safeTotal) * 100);
      const resultId = makeSafeId('quiz');
      const clampedWrong = wrongWords.slice(0, 20).map((w) => clampStr(w, 80));
      const record: QuizResultRecord = {
        id: resultId,
        quizType,
        level,
        score: safeScore,
        total: safeTotal,
        accuracy,
        wrongWords: clampedWrong,
        createdAtIso: new Date().toISOString(),
      };

      setQuizResults((prev) => [record, ...prev].slice(0, 30));

      const xpEarned = safeScore * 10 + (accuracy >= 80 ? 25 : 10);
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.uid}/quizResults/${resultId}`), {
            id: resultId,
            quizType,
            level,
            score: safeScore,
            total: safeTotal,
            accuracy,
            wrongWords: clampedWrong,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Quiz result save failed:', err);
        }
      }

      if (quizType === 'placement') {
        await updateProfilePreferences({ level, placementCompleted: true });
      }
      await bumpStudyLog(0, safeScore, safeTotal, xpEarned);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bumpStudyLog, user],
  );

  // Create or update a custom card
  const saveCustomCard = useCallback(
    async (
      card: Omit<VocabWord, 'id' | 'isCustom'>,
      existingId?: string,
    ): Promise<VocabWord> => {
      const id = existingId || makeSafeId('card');
      const normalized: VocabWord = {
        id,
        english: clampStr(card.english, 100),
        uzbek: clampStr(card.uzbek, 160),
        transcription: clampStr(card.transcription || '', 80),
        partOfSpeech: clampStr(card.partOfSpeech || 'ot', 40) || 'ot',
        level: safeLevel(card.level),
        topic: clampStr(card.topic || 'Kundalik hayot', 60) || 'Kundalik hayot',
        exampleEn: clampStr(card.exampleEn || '', 320),
        exampleUz: clampStr(card.exampleUz || '', 320),
        isCustom: true,
      };

      setCustomCards((prev) => {
        const exists = prev.some((c) => c.id === id);
        if (exists) return prev.map((c) => (c.id === id ? normalized : c));
        return [normalized, ...prev];
      });

      if (user) {
        const path = `users/${user.uid}/customCards/${id}`;
        try {
          if (existingId) {
            await updateDoc(doc(db, path), {
              english: normalized.english,
              uzbek: normalized.uzbek,
              transcription: normalized.transcription,
              partOfSpeech: normalized.partOfSpeech,
              level: normalized.level,
              topic: normalized.topic,
              exampleEn: normalized.exampleEn,
              exampleUz: normalized.exampleUz,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, path), {
              id: normalized.id,
              english: normalized.english,
              uzbek: normalized.uzbek,
              transcription: normalized.transcription,
              partOfSpeech: normalized.partOfSpeech,
              level: normalized.level,
              topic: normalized.topic,
              exampleEn: normalized.exampleEn,
              exampleUz: normalized.exampleUz,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.error('Custom card save failed:', err);
          showToast('Kartochkani bulutga saqlab bo‘lmadi.', 'error');
          throw err;
        }
      }

      if (!existingId) {
        await bumpStudyLog(1, 0, 0, 10);
        showToast('Yangi kartochka yaratildi (+10 XP).', 'success');
      } else {
        showToast('Kartochka yangilandi.', 'success');
      }
      return normalized;
    },
    [bumpStudyLog, showToast, user],
  );

  const deleteCustomCard = useCallback(
    async (cardId: string) => {
      setCustomCards((prev) => prev.filter((c) => c.id !== cardId));
      if (user) {
        try {
          await deleteDoc(doc(db, `users/${user.uid}/customCards/${cardId}`));
        } catch (err) {
          console.error('Custom card delete failed:', err);
          showToast('Kartochkani o‘chirib bo‘lmadi.', 'error');
          return;
        }
      }
      showToast('Shaxsiy kartochka o‘chirildi.', 'info');
    },
    [showToast, user],
  );

  const updateProfilePreferences = useCallback(
    async (patch: Partial<UserProfileData>) => {
      let merged: UserProfileData | null = null;
      setProfile((prev) => {
        merged = {
          ...prev,
          ...patch,
          displayName: clampStr(patch.displayName ?? prev.displayName, 80) || 'O‘rganuvchi',
          dailyGoal: Math.min(100, Math.max(5, Number(patch.dailyGoal ?? prev.dailyGoal) || 10)),
        };
        return merged;
      });

      if (user && merged) {
        const m = merged as UserProfileData;
        try {
          await updateDoc(doc(db, `users/${user.uid}`), {
            displayName: m.displayName,
            level: m.level,
            dailyGoal: m.dailyGoal,
            reminderTime: m.reminderTime,
            reminderEnabled: m.reminderEnabled,
            placementCompleted: m.placementCompleted,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Profile update failed:', err);
          showToast('Sozlamalarni bulutga saqlashda xatolik.', 'error');
        }
      }
    },
    [showToast, user],
  );

  const handleGoogleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Hisobga muvaffaqiyatli kirdingiz!', 'success');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user') {
        showToast('Kirish amalga oshmadi. Qayta urinib ko‘ring.', 'error');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      showToast('Hisobdan chiqdingiz.', 'info');
    } catch {
      showToast('Chiqishda xatolik yuz berdi.', 'error');
    }
  }, [showToast]);

  const syncLocalToCloud = useCallback(async () => {
    if (!user) return;
    const local = loadLocalSnapshot();
    const wpEntries = Object.values(local.wordProgress);
    if (wpEntries.length === 0 && local.customCards.length === 0) {
      setHasUnsyncedLocal(false);
      return;
    }

    setSyncing(true);
    try {
      for (const wp of wpEntries.slice(0, 120)) {
        await setDoc(doc(db, `users/${user.uid}/wordProgress/${wp.wordId}`), {
          wordId: wp.wordId,
          status: wp.status,
          favorite: wp.favorite,
          mistakes: wp.mistakes,
          correctCount: wp.correctCount,
          lastReviewed: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const c of local.customCards.slice(0, 50)) {
        await setDoc(doc(db, `users/${user.uid}/customCards/${c.id}`), {
          id: c.id,
          english: clampStr(c.english, 100),
          uzbek: clampStr(c.uzbek, 160),
          transcription: clampStr(c.transcription || '', 80),
          partOfSpeech: clampStr(c.partOfSpeech || 'ot', 40) || 'ot',
          level: safeLevel(c.level),
          topic: clampStr(c.topic || 'Kundalik hayot', 60) || 'Kundalik hayot',
          exampleEn: clampStr(c.exampleEn || '', 320),
          exampleUz: clampStr(c.exampleUz || '', 320),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      localStorage.removeItem(LS_KEY);
      setHasUnsyncedLocal(false);
      await loadCloudData(user);
      showToast('Mahalliy ma’lumotlaringiz bulutga ko‘chirildi!', 'success');
    } catch (err) {
      console.error('Sync failed:', err);
      showToast('Ko‘chirishda xatolik yuz berdi.', 'error');
    } finally {
      setSyncing(false);
    }
  }, [loadCloudData, showToast, user]);

  // Derived real statistics
  const stats = useMemo(() => {
    let learnedCount = 0;
    let learningCount = 0;
    let favoriteCount = 0;
    let mistakeWordIds: string[] = [];

    Object.values(wordProgress).forEach((wp) => {
      if (wp.status === 'learned') learnedCount += 1;
      else if (wp.status === 'learning') learningCount += 1;
      if (wp.favorite) favoriteCount += 1;
      if (wp.mistakes > 0 && wp.status !== 'learned') mistakeWordIds.push(wp.wordId);
    });

    const todayKey = getTodayKey();
    const todayLog = studyLogs[todayKey] || {
      date: todayKey,
      wordsStudied: 0,
      quizCorrect: 0,
      quizTotal: 0,
      xpEarned: 0,
    };

    const goalPercent = Math.min(
      100,
      Math.round((todayLog.wordsStudied / Math.max(1, profile.dailyGoal)) * 100),
    );

    const totalWordsCount = allWords.length;
    const unlearnedCount = Math.max(0, totalWordsCount - learnedCount);
    const totalQuizQuestions = quizResults.reduce((acc, r) => acc + r.total, 0);
    const totalQuizCorrect = quizResults.reduce((acc, r) => acc + r.score, 0);
    const overallAccuracy =
      totalQuizQuestions > 0 ? Math.round((totalQuizCorrect / totalQuizQuestions) * 100) : 0;

    return {
      learnedCount,
      learningCount,
      unlearnedCount,
      favoriteCount,
      mistakeWordIds,
      todayLog,
      goalPercent,
      totalWordsCount,
      customCount: customCards.length,
      quizzesCount: quizResults.length,
      overallAccuracy,
    };
  }, [allWords.length, customCards.length, profile.dailyGoal, quizResults, studyLogs, wordProgress]);

  return {
    darkMode,
    setDarkMode,
    user,
    authReady,
    loadingData,
    syncing,
    toast,
    showToast,
    profile,
    wordProgress,
    customCards,
    allWords,
    studyLogs,
    quizResults,
    stats,
    hasUnsyncedLocal,
    setWordStatus,
    toggleFavorite,
    recordAnswerOutcome,
    saveQuizResult,
    saveCustomCard,
    deleteCustomCard,
    updateProfilePreferences,
    handleGoogleSignIn,
    handleSignOut,
    syncLocalToCloud,
    recordPracticeXP: (xp = 5) => bumpStudyLog(0, 0, 0, xp),
  };
}
