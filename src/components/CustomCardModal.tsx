import { useEffect, useState, type FormEvent } from 'react';
import { X, Save } from 'lucide-react';
import { CEFR_LEVELS, TOPICS } from '../data/vocabulary';
import type { CEFRLevel, VocabWord } from '../types';

interface CustomCardModalProps {
  open: boolean;
  editingCard?: VocabWord | null;
  defaultLevel: CEFRLevel;
  onClose: () => void;
  onSave: (card: Omit<VocabWord, 'id' | 'isCustom'>, existingId?: string) => Promise<void>;
}

export function CustomCardModal({
  open,
  editingCard,
  defaultLevel,
  onClose,
  onSave,
}: CustomCardModalProps) {
  const [english, setEnglish] = useState('');
  const [uzbek, setUzbek] = useState('');
  const [transcription, setTranscription] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState('ot');
  const [level, setLevel] = useState<CEFRLevel>(defaultLevel);
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [exampleEn, setExampleEn] = useState('');
  const [exampleUz, setExampleUz] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCard) {
      setEnglish(editingCard.english);
      setUzbek(editingCard.uzbek);
      setTranscription(editingCard.transcription);
      setPartOfSpeech(editingCard.partOfSpeech);
      setLevel(editingCard.level);
      setTopic(editingCard.topic);
      setExampleEn(editingCard.exampleEn);
      setExampleUz(editingCard.exampleUz);
    } else {
      setEnglish('');
      setUzbek('');
      setTranscription('');
      setPartOfSpeech('ot');
      setLevel(defaultLevel);
      setTopic(TOPICS[0]);
      setExampleEn('');
      setExampleUz('');
    }
    setError('');
  }, [open, editingCard, defaultLevel]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!english.trim() || !uzbek.trim()) {
      setError('Inglizcha so‘z va uning o‘zbekcha tarjimasi kiritilishi shart.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          english: english.trim(),
          uzbek: uzbek.trim(),
          transcription: transcription.trim(),
          partOfSpeech: partOfSpeech.trim() || 'ot',
          level,
          topic,
          exampleEn: exampleEn.trim(),
          exampleUz: exampleUz.trim(),
        },
        editingCard?.id,
      );
      onClose();
    } catch {
      setError('Saqlashda xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shaxsiy kartochka"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-view-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {editingCard ? 'Kartochkani tahrirlash' : 'Yangi shaxsiy kartochka'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Inglizcha so‘z *
              </span>
              <input
                type="text"
                maxLength={100}
                value={english}
                onChange={(e) => setEnglish(e.target.value)}
                placeholder="Masalan: resilience"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                O‘zbekcha tarjima *
              </span>
              <input
                type="text"
                maxLength={160}
                value={uzbek}
                onChange={(e) => setUzbek(e.target.value)}
                placeholder="Masalan: chidamlilik, qat’iyat"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                required
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Transkripsiya (ixtiyoriy)
              </span>
              <input
                type="text"
                maxLength={80}
                value={transcription}
                onChange={(e) => setTranscription(e.target.value)}
                placeholder="/rɪˈzɪljəns/"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                So‘z turkumi
              </span>
              <select
                value={partOfSpeech}
                onChange={(e) => setPartOfSpeech(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                <option value="ot">ot (noun)</option>
                <option value="fe’l">fe’l (verb)</option>
                <option value="sifat">sifat (adjective)</option>
                <option value="ravish">ravish (adverb)</option>
                <option value="ibora">ibora (phrase)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Daraja
              </span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as CEFRLevel)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Mavzu
              </span>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Inglizcha misol gap
            </span>
            <input
              type="text"
              maxLength={320}
              value={exampleEn}
              onChange={(e) => setExampleEn(e.target.value)}
              placeholder="She showed remarkable resilience."
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Misol gapning o‘zbekcha tarjimasi
            </span>
            <input
              type="text"
              maxLength={320}
              value={exampleUz}
              onChange={(e) => setExampleUz(e.target.value)}
              placeholder="U ajoyib chidamlilik ko‘rsatdi."
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
