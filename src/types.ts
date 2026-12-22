export type CEFRLevel =
  | 'Beginner'
  | 'Elementary'
  | 'Intermediate'
  | 'Upper-Intermediate'
  | 'Advanced';

export type WordTopic =
  | 'Kundalik hayot'
  | 'Sayohat'
  | 'Ish va biznes'
  | 'Texnologiya'
  | 'Ta’lim'
  | 'Sog‘liq'
  | 'Oziq-ovqat'
  | 'Muloqot';

export type WordStatus = 'new' | 'learning' | 'learned';

export type AppView =
  | 'dashboard'
  | 'library'
  | 'flashcards'
  | 'quiz'
  | 'ai_tutor'
  | 'grammar'
  | 'placement'
  | 'stats'
  | 'profile';

export interface VocabWord {
  id: string;
  english: string;
  uzbek: string;
  transcription: string;
  partOfSpeech: string;
  level: CEFRLevel;
  topic: string;
  exampleEn: string;
  exampleUz: string;
  isCustom?: boolean;
}

export interface WordProgressRecord {
  wordId: string;
  status: WordStatus;
  favorite: boolean;
  mistakes: number;
  correctCount: number;
  lastReviewedIso: string;
}

export interface StudyLogRecord {
  date: string; // YYYY-MM-DD
  wordsStudied: number;
  quizCorrect: number;
  quizTotal: number;
  xpEarned: number;
}

export type QuizType = 'vocabulary' | 'mistakes' | 'ai_exercise' | 'placement';

export interface QuizResultRecord {
  id: string;
  quizType: QuizType;
  level: CEFRLevel;
  score: number;
  total: number;
  accuracy: number;
  wrongWords: string[];
  createdAtIso: string;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  level: CEFRLevel;
  dailyGoal: number;
  reminderTime: string;
  reminderEnabled: boolean;
  streak: number;
  longestStreak: number;
  lastStudyDate: string;
  totalXP: number;
  placementCompleted: boolean;
}

export interface AIExplanationResponse {
  word: string;
  ipa: string;
  partOfSpeech: string;
  uzbekMeaning: string;
  explanationUz: string;
  usageTipUz: string;
  synonyms: string[];
  antonyms: string[];
  collocations: string[];
  examples: { en: string; uz: string }[];
}

export interface AIExerciseQuestion {
  type: string;
  promptEn: string;
  promptUz: string;
  options: string[];
  correctIndex: number;
  explanationUz: string;
}

export interface AIExerciseResponse {
  titleUz: string;
  questions: AIExerciseQuestion[];
}

export interface AIGrammarMistake {
  original: string;
  correction: string;
  categoryUz: string;
  explanationUz: string;
}

export interface AIGrammarResponse {
  isCorrect: boolean;
  correctedEn: string;
  naturalAlternativeEn: string;
  translationUz: string;
  summaryUz: string;
  mistakes: AIGrammarMistake[];
}

export type TutorLanguage = 'auto' | 'uz' | 'en';

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  lang?: 'uz' | 'en' | 'mixed';
  uzHint?: string;
  correctionUz?: string;
  suggestedReplies?: string[];
  timestamp: string;
}

export interface AIWordSuggestion {
  english: string;
  uzbek: string;
  transcription: string;
  partOfSpeech: string;
  exampleEn: string;
  exampleUz: string;
}
