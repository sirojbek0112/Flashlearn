export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakText(
  text: string,
  lang: 'en' | 'uz' = 'en',
  rate = 0.95,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!isSpeechSupported()) {
      reject(new Error('Brauzeringiz ovozli talaffuzni qo‘llab-quvvatlamaydi.'));
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'uz' ? 'uz-UZ' : 'en-US';
      utterance.rate = rate;
      utterance.pitch = 1;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        lang === 'uz'
          ? voices.find((v) => v.lang.toLowerCase().startsWith('uz')) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('tr'))
          : voices.find(
              (v) => v.lang === 'en-US' && /natural|google|samantha|alex/i.test(v.name),
            ) ||
            voices.find((v) => v.lang === 'en-US') ||
            voices.find((v) => v.lang.startsWith('en'));

      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      reject(new Error('Talaffuzni ijro etishda xatolik yuz berdi.'));
    }
  });
}

export function speakEnglish(text: string, rate = 0.95): Promise<void> {
  return speakText(text, 'en', rate);
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getTodayKey(d);
}

export function getLastNDaysKeys(days = 7): string[] {
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    result.push(getTodayKey(d));
  }
  return result;
}

export function formatShortUzDate(dateKey: string): string {
  const months = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const day = Number(parts[2]);
  const monthIdx = Number(parts[1]) - 1;
  return `${day} ${months[monthIdx] || ''}`.trim();
}

export function makeSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}
