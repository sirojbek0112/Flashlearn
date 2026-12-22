import { useEffect, useState, type FormEvent } from 'react';
import { Bell, LogIn, LogOut, Moon, Save, Sun } from 'lucide-react';
import { CEFR_LEVELS, LEVEL_META } from '../data/vocabulary';
import type { CEFRLevel, UserProfileData } from '../types';

interface ProfileViewProps {
  profile: UserProfileData;
  signedIn: boolean;
  darkMode: boolean;
  hasUnsyncedLocal: boolean;
  syncing: boolean;
  onToggleDark: () => void;
  onSavePreferences: (patch: Partial<UserProfileData>) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncLocal: () => void;
}

export function ProfileView({
  profile,
  signedIn,
  darkMode,
  hasUnsyncedLocal,
  syncing,
  onToggleDark,
  onSavePreferences,
  onSignIn,
  onSignOut,
  onSyncLocal,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [level, setLevel] = useState<CEFRLevel>(profile.level);
  const [dailyGoal, setDailyGoal] = useState(profile.dailyGoal);
  const [reminderEnabled, setReminderEnabled] = useState(profile.reminderEnabled);
  const [reminderTime, setReminderTime] = useState(profile.reminderTime);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setDisplayName(profile.displayName);
    setLevel(profile.level);
    setDailyGoal(profile.dailyGoal);
    setReminderEnabled(profile.reminderEnabled);
    setReminderTime(profile.reminderTime);
  }, [
    profile.displayName,
    profile.level,
    profile.dailyGoal,
    profile.reminderEnabled,
    profile.reminderTime,
  ]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await onSavePreferences({
        displayName: displayName.trim() || 'O‘rganuvchi',
        level,
        dailyGoal,
        reminderEnabled,
        reminderTime,
      });
      setSavedMsg('Sozlamalar saqlandi.');
      window.setTimeout(() => setSavedMsg(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl animate-view-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profil va sozlamalar
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Hisobingiz, kunlik maqsad, eslatmalar va ko‘rinish rejimini boshqaring.
        </p>
      </div>

      {/* Account Card */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {signedIn ? 'Bulut bilan ulangan (Firebase)' : 'Mahalliy rejim (LocalStorage)'}
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
            {profile.displayName}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {signedIn ? profile.email : 'Natijalaringiz barcha qurilmalarda saqlanishi uchun Google orqali kiring.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {signedIn && hasUnsyncedLocal && (
            <button
              type="button"
              disabled={syncing}
              onClick={onSyncLocal}
              className="px-4 py-2 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
            >
              {syncing ? 'Ko‘chirilmoqda...' : 'Mahalliy ma’lumotni yuklash'}
            </button>
          )}

          {signedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Chiqish
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Google bilan kirish
            </button>
          )}
        </div>
      </section>

      {/* Preferences Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Ismingiz
            </span>
            <input
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Ingliz tili darajasi
            </span>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as CEFRLevel)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l} ({LEVEL_META[l].code}) — {LEVEL_META[l].labelUz}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Kunlik maqsad (so‘z soni)
            </span>
            <span className="text-xs font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
              {dailyGoal} so‘z / kun
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={5}
            value={dailyGoal}
            onChange={(e) => setDailyGoal(Number(e.target.value))}
            className="mt-2.5 w-full accent-blue-700 cursor-pointer"
          />
        </label>

        {/* Reminder Settings */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Kunlik o‘rganish eslatmasi
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ilova ochiq paytda tanlangan vaqtda eslatma ko‘rsatadi
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReminderEnabled((v) => !v)}
              aria-pressed={reminderEnabled}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                reminderEnabled ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  reminderEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {reminderEnabled && (
            <label className="block max-w-xs">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Eslatma vaqti
              </span>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </label>
          )}
        </div>

        {/* Theme Switch */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Interfeys mavzusi
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {darkMode ? 'Qorong‘i rejim (Dark Mode)' : 'Yorug‘ rejim (Light Mode)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDark}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Yorug‘' : 'Qorong‘i'}
          </button>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            {savedMsg}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
          </button>
        </div>
      </form>
    </div>
  );
}
