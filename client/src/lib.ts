import type { WordEntry } from "./data";

export function todayTaipei(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

export function formatDateZh(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 星期${WEEKDAYS[d.getUTCDay()] ?? ""}`;
}

export function dayNumber(date: string): number {
  return Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86400000);
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

let cachedVoice: SpeechSynthesisVoice | null | undefined;

function englishVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined) return cachedVoice;
  const voices = window.speechSynthesis?.getVoices() ?? [];
  cachedVoice =
    voices.find((v) => v.lang === "en-US") ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null;
  if (voices.length === 0) cachedVoice = undefined;
  return cachedVoice ?? null;
}

export function speak(text: string, ratePct: number, onEnd?: () => void): boolean {
  if (!("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = Math.max(0.4, Math.min(1.4, ratePct / 100));
  const voice = englishVoice();
  if (voice) u.voice = voice;
  if (onEnd) u.onend = onEnd;
  window.speechSynthesis.speak(u);
  return true;
}

export function speakTimes(text: string, ratePct: number, times: number): void {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  for (let i = 0; i < times; i++) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = Math.max(0.4, Math.min(1.4, ratePct / 100));
    const voice = englishVoice();
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
  }
}

export type QuizType = "en2zh" | "zh2en" | "listen" | "spell";

export interface QuizQuestion {
  word: WordEntry;
  type: QuizType;
  options: WordEntry[];
  isReview: boolean;
  requeued: boolean;
}

export const QUIZ_TYPE_LABEL: Record<QuizType, string> = {
  en2zh: "看英文選中文",
  zh2en: "看中文選英文",
  listen: "聽發音選中文",
  spell: "拼字挑戰",
};

function distractors(word: WordEntry, all: WordEntry[], n: number): WordEntry[] {
  // Sample instead of shuffling the whole 10,000-word bank per question:
  // prefer same theme + level, then same level, then anything.
  const picked: WordEntry[] = [];
  const tryPick = (match: (w: WordEntry) => boolean, attempts: number) => {
    for (let i = 0; i < attempts && picked.length < n; i++) {
      const cand = all[Math.floor(Math.random() * all.length)];
      if (!cand || cand.key === word.key || cand.zh === word.zh) continue;
      if (!match(cand)) continue;
      if (picked.some((p) => p.zh === cand.zh || p.word === cand.word)) continue;
      picked.push(cand);
    }
  };
  tryPick((w) => w.theme === word.theme && w.level === word.level, 120);
  tryPick((w) => w.level === word.level, 120);
  tryPick(() => true, 200);
  // Deterministic fallback (tiny banks / unlucky sampling).
  for (const cand of all) {
    if (picked.length >= n) break;
    if (cand.key === word.key || cand.zh === word.zh) continue;
    if (!picked.some((p) => p.zh === cand.zh || p.word === cand.word)) picked.push(cand);
  }
  return picked;
}

export function buildQuiz(
  newWords: WordEntry[],
  reviewWords: WordEntry[],
  all: WordEntry[],
): QuizQuestion[] {
  const pool: { word: WordEntry; isReview: boolean }[] = [
    ...newWords.map((word) => ({ word, isReview: false })),
    ...reviewWords.map((word) => ({ word, isReview: true })),
  ];
  const typeCycle: QuizType[] = ["en2zh", "listen", "zh2en", "spell"];
  const offset = Math.floor(Math.random() * typeCycle.length);
  const questions = pool.map((item, i) => {
    let type = typeCycle[(i + offset) % typeCycle.length] ?? "en2zh";
    const spellable = /^[a-zA-Z]+$/.test(item.word.word) && item.word.word.length >= 3;
    if (type === "spell" && !spellable) type = "zh2en";
    const options =
      type === "spell"
        ? []
        : shuffle([item.word, ...distractors(item.word, all, 3)]);
    return { word: item.word, type, options, isReview: item.isReview, requeued: false };
  });
  // Keep today's new words first-ish but interleaved with review.
  return shuffle(questions);
}

export function blankExample(word: WordEntry): string {
  if (!word.example) return "";
  const escaped = word.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\b${escaped}\\b`, "i");
  if (re.test(word.example)) return word.example.replace(re, "＿＿＿＿");
  return word.example;
}
