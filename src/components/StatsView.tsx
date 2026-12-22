import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Award, CheckCircle2, Flame, Target } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/vocabulary';
import { formatShortUzDate, getLastNDaysKeys } from '../lib/speech';
import type {
  QuizResultRecord,
  StudyLogRecord,
  UserProfileData,
} from '../types';

interface StatsViewProps {
  profile: UserProfileData;
  studyLogs: Record<string, StudyLogRecord>;
  quizResults: QuizResultRecord[];
  darkMode: boolean;
  stats: {
    learnedCount: number;
    learningCount: number;
    unlearnedCount: number;
    customCount: number;
    quizzesCount: number;
    overallAccuracy: number;
    totalWordsCount: number;
  };
}

const QUIZ_LABEL_UZ: Record<string, string> = {
  vocabulary: 'Lug‘at testi',
  mistakes: 'Xatolar mashqi',
  ai_exercise: 'AI mashqi',
  placement: 'Daraja testi',
};

export function StatsView({
  profile,
  studyLogs,
  quizResults,
  darkMode,
  stats,
}: StatsViewProps) {
  const weeklyData = useMemo(() => {
    return getLastNDaysKeys(7).map((dateKey) => {
      const log = studyLogs[dateKey];
      return {
        label: formatShortUzDate(dateKey),
        words: log?.wordsStudied || 0,
        xp: log?.xpEarned || 0,
      };
    });
  }, [studyLogs]);

  const masteryData = useMemo(
    () => [
      { name: 'O‘rganilgan', value: stats.learnedCount, color: '#059669' },
      { name: 'Jarayonda', value: stats.learningCount, color: '#D97706' },
      {
        name: 'Yangi',
        value: Math.max(0, stats.totalWordsCount - stats.learnedCount - stats.learningCount),
        color: darkMode ? '#334155' : '#CBD5E1',
      },
    ],
    [darkMode, stats.learnedCount, stats.learningCount, stats.totalWordsCount],
  );

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';

  const getMetricValue = (metric: 'learned' | 'streak' | 'custom' | 'quizzes' | 'xp') => {
    switch (metric) {
      case 'learned':
        return stats.learnedCount;
      case 'streak':
        return Math.max(profile.streak, profile.longestStreak);
      case 'custom':
        return stats.customCount;
      case 'quizzes':
        return stats.quizzesCount;
      case 'xp':
        return profile.totalXP;
    }
  };

  return (
    <div className="space-y-8 animate-view-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Statistika va yutuqlar
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          So‘nggi 7 kunlik faollik, o‘zlashtirish ko‘rsatkichlari va test tarixi
        </p>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Jami XP ball</span>
            <Award className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {profile.totalXP}
          </p>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Eng uzun streak</span>
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {profile.longestStreak} kun
          </p>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>O‘rganilgan so‘z</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.learnedCount}
          </p>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>O‘rtacha aniqlik</span>
            <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.overallAccuracy}%
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            So‘nggi 7 kunlik faollik
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Har kuni o‘rganilgan so‘zlar va XP ball
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                    borderColor: darkMode ? '#334155' : '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: darkMode ? '#F1F5F9' : '#0F172A',
                  }}
                />
                <Bar dataKey="words" name="So‘zlar" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="xp" name="XP" fill="#D97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            So‘zlar holati
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Jami {stats.totalWordsCount} ta so‘z kesimida
          </p>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={masteryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {masteryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                    borderColor: darkMode ? '#334155' : '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: darkMode ? '#F1F5F9' : '#0F172A',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {masteryData.map((m) => (
              <div key={m.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: m.color }}
                  />
                  {m.name}
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {m.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Achievements */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Yutuqlar
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ACHIEVEMENTS.map((a) => {
            const val = getMetricValue(a.metric);
            const pct = Math.min(100, Math.round((val / a.target) * 100));
            const unlocked = val >= a.target;
            return (
              <div
                key={a.id}
                className={`rounded-xl p-4 border transition-colors ${
                  unlocked
                    ? 'bg-white dark:bg-[#131C31] border-emerald-300 dark:border-emerald-800/80'
                    : 'bg-white dark:bg-[#131C31] border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {a.title}
                  </span>
                  {unlocked && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {a.desc}
                </p>
                <div className="mt-3">
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-transform origin-left ${
                        unlocked ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}
                      style={{ transform: `scaleX(${Math.max(0.02, pct / 100)})` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {Math.min(val, a.target)} / {a.target}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiz History */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Testlar tarixi
          </h2>
        </div>

        {quizResults.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Hali birorta test yakunlanmagan. Testlar bo‘limiga o‘tib natijalaringizni yozib boring.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-[#0B1120] text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Tur</th>
                  <th className="px-6 py-3 font-medium">Daraja</th>
                  <th className="px-6 py-3 font-medium">Natija</th>
                  <th className="px-6 py-3 font-medium">Aniqlik</th>
                  <th className="px-6 py-3 font-medium">Sana</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {quizResults.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {QUIZ_LABEL_UZ[r.quizType] || r.quizType}
                    </td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {r.level}
                    </td>
                    <td className="px-6 py-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {r.score} / {r.total}
                    </td>
                    <td className="px-6 py-3 font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {r.accuracy}%
                    </td>
                    <td className="px-6 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(r.createdAtIso).toLocaleDateString('uz-UZ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
