import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import {
AudioLines,
BookOpen,
Check,
ChevronLeft,
ChevronRight,
Eye,
EyeOff,
Flame,
Home,
ListChecks,
Mic,
Pause,
Play,
Plus,
Repeat,
RotateCcw,
Search,
Settings,
Square,
Timer,
Trash2,
TrendingUp,
Volume2,
X,
} from "lucide-react";
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import {
LEVELS,
SHADOW_SENTENCES,
SPEAKING_PROMPTS,
THEMES,
TOTAL_WORD_COUNT,
WORD_BANK,
levelLabel,
levelPrefLabel,
loadExtendedBank,
themeLabel,
type LevelPref,
type WordEntry,
} from "./data";
import {
QUIZ_TYPE_LABEL,
addDays,
blankExample,
buildQuiz,
dayNumber,
formatDateZh,
shuffle,
speak,
speakTimes,
todayTaipei,
type QuizQuestion,
} from "./lib";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Progress = State["progress"][number];
type Session = State["sessions"][number];
type Tab = "today" | "study" | "quiz" | "shadow" | "progress";

export function App() {
  const queryClient = useQueryClient();
  const today = useMemo(() => todayTaipei(), []);
  const [tab, setTab] = useState<Tab>("today");
  const [notice, setNotice] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Extended 9,707-word bank loads lazily as a separate asset after first
  // paint; the 293 core words are already in the bundle.
  const [extendedWords, setExtendedWords] = useState<WordEntry[]>([]);
  const [bankStatus, setBankStatus] = useState<"loading" | "ready" | "error">("loading");
  const [bankAttempt, setBankAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setBankStatus("loading");
    loadExtendedBank()
      .then((words) => {
        if (cancelled) return;
        setExtendedWords(words);
        setBankStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setBankStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [bankAttempt]);

  const stateQuery = useQuery({
    queryKey: ["state"],
    queryFn: () => api.getState({}),
  });
  const data = stateQuery.data;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const onError = (error: Error) => setNotice(error.message || "出了點問題，請再試一次");

  const ensureDaily = useMutation({
    mutationFn: (wordKeys: string[]) => api.ensureDaily({ date: today, wordKeys }),
    onError,
    onSettled: invalidate,
  });
  const replaceDaily = useMutation({
    mutationFn: (wordKeys: string[]) => api.replaceDaily({ date: today, wordKeys }),
    onError,
    onSettled: invalidate,
  });

  const derived = useMemo(() => derive(data, today, extendedWords), [data, today, extendedWords]);

  // Create today's word list on first open of the day.
  const attemptedRef = useRef<string>("");
  useEffect(() => {
    if (!data || !derived) return;
    // Wait for the extended bank so today's picks come from all 10,000 words;
    // if it failed to load, fall back to the core bank instead of blocking.
    if (bankStatus === "loading") return;
    const session = derived.todaySession;
    const needsWords = !session || (session.wordKeys.length === 0 && !session.studied);
    if (!needsWords) return;
    if (attemptedRef.current === today) return;
    attemptedRef.current = today;
    const picks = pickNewWords(
      data,
      derived,
      data.settings.dailyCount,
      data.settings.theme,
      data.settings.levelPref,
      new Set(),
    );
    if (!session) ensureDaily.mutate(picks.map((w) => w.key));
    else replaceDaily.mutate(picks.map((w) => w.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, derived, today, bankStatus]);

  if (stateQuery.isPending) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="px-5 py-16 text-center">
          <p className="font-en text-3xl">Ready?</p>
          <p className="mt-3 text-sm text-[var(--dim)]">正在準備今天的單字…</p>
        </main>
      </div>
    );
  }

  if (stateQuery.error || !data || !derived) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="px-5 py-16 text-center">
          <p className="text-lg font-semibold">載入失敗</p>
          <p className="mt-2 text-sm text-[var(--dim)]">網路可能不穩，請再試一次。</p>
          <button
            type="button"
            onClick={() => stateQuery.refetch()}
            className="mt-6 rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--on-accent)]"
          >
            重新載入
          </button>
        </main>
      </div>
    );
  }

  const ctx: AppCtx = {
    data,
    derived,
    today,
    bankStatus,
    retryBank: () => setBankAttempt((n) => n + 1),
    go: setTab,
    notify: setNotice,
    invalidate,
    onError,
    openSettings: () => setSettingsOpen(true),
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-4">
        <div>
          <p className="text-sm text-[var(--dim)]">{formatDateZh(today)}</p>
          <p className="font-en text-xl font-bold leading-tight">Daily English</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1.5 text-sm font-bold shadow-sm"
            aria-label={`連續練習 ${derived.streak} 天`}
          >
            <Flame size={18} className="text-[var(--accent)]" aria-hidden />
            {derived.streak} 天
          </span>
          <button
            type="button"
            aria-label="設定"
            onClick={() => setSettingsOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm"
          >
            <Settings size={20} aria-hidden />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 pb-32 pt-4">
        {notice && (
          <div
            role="status"
            className="mb-4 flex items-start justify-between gap-3 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm"
          >
            <span>{notice}</span>
            <button type="button" aria-label="關閉訊息" onClick={() => setNotice("")}>
              <X size={16} aria-hidden />
            </button>
          </div>
        )}
        {tab === "today" && <TodayView ctx={ctx} />}
        {tab === "study" && <StudyView ctx={ctx} />}
        {tab === "quiz" && <QuizView ctx={ctx} />}
        {tab === "shadow" && <ShadowView ctx={ctx} />}
        {tab === "progress" && <ProgressView ctx={ctx} />}
      </main>

      <nav
        aria-label="主要分頁"
        className="pb-safe fixed inset-x-0 bottom-0 border-t border-[var(--border)] bg-[var(--surface)]"
      >
        <div className="mx-auto grid w-full max-w-3xl grid-cols-5">
          <NavButton active={tab === "today"} label="今日" onClick={() => setTab("today")}>
            <Home size={22} aria-hidden />
          </NavButton>
          <NavButton active={tab === "study"} label="單字" onClick={() => setTab("study")}>
            <BookOpen size={22} aria-hidden />
          </NavButton>
          <NavButton
            active={tab === "quiz"}
            label="測驗"
            badge={derived.dueWords.length > 0 ? derived.dueWords.length : undefined}
            onClick={() => setTab("quiz")}
          >
            <ListChecks size={22} aria-hidden />
          </NavButton>
          <NavButton active={tab === "shadow"} label="跟讀" onClick={() => setTab("shadow")}>
            <AudioLines size={22} aria-hidden />
          </NavButton>
          <NavButton active={tab === "progress"} label="進度" onClick={() => setTab("progress")}>
            <TrendingUp size={22} aria-hidden />
          </NavButton>
        </div>
      </nav>

      {settingsOpen && (
        <SettingsSheet ctx={ctx} close={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}

function NavButton({
  active,
  label,
  badge,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  badge?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={badge ? `${label}，有 ${badge} 個複習單字到期` : label}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold ${
        active ? "text-[var(--accent)]" : "text-[var(--dim)]"
      }`}
    >
      {children}
      {label}
      {badge !== undefined && (
        <span className="absolute right-[18%] top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[11px] font-bold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

interface Derived {
  allWords: WordEntry[];
  bankWords: WordEntry[];
  wordByKey: Map<string, WordEntry>;
  progressByKey: Map<string, Progress>;
  todaySession: Session | null;
  todayWords: WordEntry[];
  dueWords: WordEntry[];
  streak: number;
  learnedCount: number;
  masteredCount: number;
  accuracy: number | null;
}

interface AppCtx {
  data: State;
  derived: Derived;
  today: string;
  bankStatus: "loading" | "ready" | "error";
  retryBank: () => void;
  go: (tab: Tab) => void;
  notify: (msg: string) => void;
  invalidate: () => void;
  onError: (error: Error) => void;
  openSettings: () => void;
}

function derive(data: State | undefined, today: string, extendedWords: WordEntry[]): Derived | null {
  if (!data) return null;
  const custom: WordEntry[] = data.customWords.map((c) => ({
    key: `custom:${c.id}`,
    word: c.word,
    phonetic: "",
    pos: c.pos,
    zh: c.zh,
    example: c.example,
    exampleZh: c.exampleZh,
    theme: "custom",
    level: 2,
    rank: 0,
    core: false,
  }));
  const bankWords = [...WORD_BANK, ...extendedWords];
  const allWords = [...bankWords, ...custom];
  const wordByKey = new Map(allWords.map((w) => [w.key, w]));
  const progressByKey = new Map(data.progress.map((p) => [p.wordKey, p]));
  const todaySession = data.sessions.find((s) => s.date === today) ?? null;
  const todayWords = (todaySession?.wordKeys ?? [])
    .map((k) => wordByKey.get(k))
    .filter((w): w is WordEntry => Boolean(w));

  const due = data.progress
    .filter(
      (p) =>
        !p.mastered &&
        p.dueOn !== null &&
        p.dueOn <= today &&
        p.learnedOn < today &&
        wordByKey.has(p.wordKey) &&
        !(todaySession?.wordKeys.includes(p.wordKey) ?? false),
    )
    .sort((a, b) => {
      if (a.dueOn !== b.dueOn) return (a.dueOn ?? "") < (b.dueOn ?? "") ? -1 : 1;
      return b.wrongCount - a.wrongCount || a.stage - b.stage;
    });
  const dueWords = due
    .map((p) => wordByKey.get(p.wordKey))
    .filter((w): w is WordEntry => Boolean(w));

  const activeDates = new Set(
    data.sessions
      .filter((s) => s.studied || s.quizDone || s.shadowingDone || s.speakingDone)
      .map((s) => s.date),
  );
  let streak = 0;
  let cursor = activeDates.has(today) ? today : addDays(today, -1);
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    allWords,
    bankWords,
    wordByKey,
    progressByKey,
    todaySession,
    todayWords,
    dueWords,
    streak,
    learnedCount: data.progress.filter((p) => wordByKey.has(p.wordKey)).length,
    masteredCount: data.progress.filter((p) => p.mastered && wordByKey.has(p.wordKey)).length,
    accuracy:
      data.totalAttempts > 0
        ? Math.round((data.correctAttempts / data.totalAttempts) * 100)
        : null,
  };
}

function pickNewWords(
  data: State,
  derived: Derived,
  count: number,
  theme: string,
  levelPref: string,
  exclude: Set<string>,
): WordEntry[] {
  const learned = new Set(data.progress.map((p) => p.wordKey));
  const fresh = derived.bankWords.filter((w) => !learned.has(w.key) && !exclude.has(w.key));
  const targetLevel =
    levelPref === "basic" ? 1 : levelPref === "intermediate" ? 2 : levelPref === "advanced" ? 3 : 0;
  const score = (w: WordEntry): [number, number, number] => {
    const themeRank = theme === "all" || w.theme === theme ? 0 : 1;
    // Auto: core curated set first (original order), then intermediate,
    // then basic, then advanced. Specific level: exact level first.
    const levelRank =
      targetLevel === 0
        ? w.core
          ? 0
          : w.level === 2
            ? 1
            : w.level === 1
              ? 2
              : 3
        : Math.abs(w.level - targetLevel);
    return [themeRank, levelRank, w.core ? w.rank : 100000 + w.rank];
  };
  const picked = fresh
    .map((w) => ({ w, s: score(w) }))
    .sort((a, b) => a.s[0] - b.s[0] || a.s[1] - b.s[1] || a.s[2] - b.s[2])
    .slice(0, count)
    .map((x) => x.w);
  if (picked.length >= count) return picked;
  // Bank exhausted: recycle the least-mastered learned words.
  const recycle = data.progress
    .filter((p) => !exclude.has(p.wordKey) && !picked.some((w) => w.key === p.wordKey))
    .sort((a, b) => Number(a.mastered) - Number(b.mastered) || a.stage - b.stage)
    .map((p) => derived.wordByKey.get(p.wordKey))
    .filter((w): w is WordEntry => w !== undefined && w.theme !== "custom");
  return [...picked, ...recycle].slice(0, count);
}

function SpeakButton({
  text,
  ratePct,
  label,
  size = 20,
  className = "",
}: {
  text: string;
  ratePct: number;
  label: string;
  size?: number;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        speak(text, ratePct);
      }}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] text-[var(--text)] active:scale-95 ${className}`}
    >
      <Volume2 size={size} aria-hidden />
    </button>
  );
}

function TodayView({ ctx }: { ctx: AppCtx }) {
  const { data, derived, today } = ctx;
  const session = derived.todaySession;
  const studied = session?.studied ?? false;
  const quizDone = session?.quizDone ?? false;
  const shadowDone = session?.shadowingDone ?? false;
  const speakingDone = session?.speakingDone ?? false;
  const stepsDone = [studied, quizDone, shadowDone].filter(Boolean).length;
  const sentence =
    SHADOW_SENTENCES[dayNumber(today) % SHADOW_SENTENCES.length] ?? SHADOW_SENTENCES[0];
  const reviewCap = data.settings.dailyCount;
  const quizCount = derived.todayWords.length + Math.min(derived.dueWords.length, reviewCap);

  const headline =
    stepsDone === 3
      ? "今天完成了，太棒了！"
      : stepsDone > 0
        ? "繼續加油，快完成了"
        : derived.learnedCount === 0
          ? "第一天，輕鬆開始"
          : "今天練英文了嗎？";

  return (
    <div className="space-y-5">
      {ctx.bankStatus === "loading" && (
        <p role="status" className="rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
          正在載入 {TOTAL_WORD_COUNT.toLocaleString()} 字庫…
        </p>
      )}
      {ctx.bankStatus === "error" && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
          <span>完整字庫載入失敗，先用核心單字練習。</span>
          <button type="button" onClick={ctx.retryBank} className="shrink-0 font-bold text-[var(--accent)]">
            重新載入字庫
          </button>
        </div>
      )}
      <section className="rounded-3xl bg-[var(--ink)] p-5 text-[var(--on-ink)]">
        <p className="text-sm opacity-70">今日三步驟 · 約 15 分鐘</p>
        <h1 className="mt-1 text-2xl font-bold">{headline}</h1>
        <div className="mt-4 flex items-center gap-2" aria-label={`已完成 ${stepsDone} / 3 步`}>
          {[studied, quizDone, shadowDone].map((done, i) => (
            <span
              key={i}
              className={`h-2 flex-1 rounded-full ${done ? "bg-[var(--teal)]" : "bg-white/25"}`}
            />
          ))}
          <span className="ml-1 text-sm font-bold">{stepsDone}/3</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm opacity-85">
          <span>
            累積單字 {derived.learnedCount} / {TOTAL_WORD_COUNT.toLocaleString()} 個
          </span>
          <span>已熟悉 {derived.masteredCount} 個</span>
          {derived.accuracy !== null && <span>測驗答對率 {derived.accuracy}%</span>}
        </div>
      </section>

      {derived.dueWords.length > 0 && (
        <p className="rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
          今天有 <strong>{derived.dueWords.length} 個複習單字</strong>
          到期（過去七天學的），會出現在測驗裡，答錯的優先。
        </p>
      )}

      <ol className="space-y-3">
        <StepCard
          step={1}
          title="背今日單字"
          desc={
            derived.todayWords.length > 0
              ? `${derived.todayWords.length} 個單字 · ${themeLabel(data.settings.theme)} · ${levelPrefLabel(data.settings.levelPref)} · 點喇叭聽發音`
              : ctx.bankStatus === "loading"
                ? "正在載入字庫…"
                : "正在準備單字…"
          }
          done={studied}
          actionLabel={studied ? "再看一次" : "開始背"}
          onAction={() => ctx.go("study")}
        />
        <StepCard
          step={2}
          title="測驗"
          desc={
            quizDone && session?.quizTotal
              ? `上次成績 ${session.quizScore ?? 0} / ${session.quizTotal} · 可以再測一次`
              : `共 ${quizCount} 題：今日單字＋到期複習，含聽力與拼字`
          }
          done={quizDone}
          actionLabel={quizDone ? "再測一次" : studied ? "開始測驗" : "先背單字"}
          onAction={() => ctx.go(studied || quizDone ? "quiz" : "study")}
        />
        <StepCard
          step={3}
          title="跟讀一句"
          desc={sentence ? `“${sentence.en}”` : ""}
          done={shadowDone}
          actionLabel={shadowDone ? "再練一次" : "開始跟讀"}
          onAction={() => ctx.go("shadow")}
        />
      </ol>

      <button
        type="button"
        onClick={() => ctx.go("shadow")}
        className="flex w-full items-center justify-between rounded-3xl bg-[var(--surface)] p-5 text-left shadow-sm"
      >
        <span>
          <span className="flex items-center gap-2 font-bold">
            <Mic size={18} className="text-[var(--accent)]" aria-hidden />
            開口說 2 分鐘
            {speakingDone && (
              <span className="rounded-full bg-[var(--teal)] px-2 py-0.5 text-xs font-bold text-white">
                已完成
              </span>
            )}
          </span>
          <span className="mt-1 block text-sm text-[var(--dim)]">
            用英文講今天的事，講錯沒關係，流利是講出來的。
          </span>
        </span>
        <ChevronRight className="shrink-0 text-[var(--dim)]" aria-hidden />
      </button>

      {derived.todayWords.length > 0 && (
        <section aria-label="今日單字預覽">
          <h2 className="mb-2 text-sm font-bold text-[var(--dim)]">今日單字</h2>
          <div className="flex flex-wrap gap-2">
            {derived.todayWords.map((w) => (
              <button
                key={w.key}
                type="button"
                aria-label={`聽 ${w.word} 的發音，意思是${w.zh}`}
                onClick={() => speak(w.word, data.settings.ratePct)}
                className="rounded-full bg-[var(--surface)] px-3.5 py-2 shadow-sm active:scale-95"
              >
                <span className="font-en font-bold">{w.word}</span>
                <span className="ml-1.5 text-sm text-[var(--dim)]">{w.zh}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function StepCard({
  step,
  title,
  desc,
  done,
  actionLabel,
  onAction,
}: {
  step: number;
  title: string;
  desc: string;
  done: boolean;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <li className="flex items-center gap-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
          done
            ? "bg-[var(--teal)] text-white"
            : "bg-[var(--surface-alt)] text-[var(--text)]"
        }`}
        aria-hidden
      >
        {done ? <Check size={22} /> : step}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">{title}</h2>
        <p className="mt-0.5 line-clamp-2 text-sm text-[var(--dim)]">{desc}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold ${
          done
            ? "bg-[var(--surface-alt)] text-[var(--text)]"
            : "bg-[var(--accent)] text-[var(--on-accent)]"
        }`}
      >
        {actionLabel}
      </button>
    </li>
  );
}

function StudyView({ ctx }: { ctx: AppCtx }) {
  const { data, derived, today } = ctx;
  const rate = data.settings.ratePct;
  const [mode, setMode] = useState<"card" | "list">("card");
  const [queue, setQueue] = useState<WordEntry[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [weakKeys, setWeakKeys] = useState<Set<string>>(new Set());
  const [autoPlay, setAutoPlay] = useState(true);

  const list = queue ?? derived.todayWords;
  const current = list[index];
  const finished = list.length > 0 && index >= list.length;
  const studied = derived.todaySession?.studied ?? false;

  const markStudied = useMutation({
    mutationFn: () => api.markStudied({ date: today }),
    onError: ctx.onError,
    onSettled: ctx.invalidate,
  });

  useEffect(() => {
    if (mode === "card" && autoPlay && current && !finished) {
      speak(current.word, rate);
    }
    // Only when the card changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, queue, mode]);

  const advance = (weak: boolean) => {
    if (current && weak) {
      setWeakKeys((prev) => new Set(prev).add(current.key));
    }
    if (current && !weak) {
      setWeakKeys((prev) => {
        const next = new Set(prev);
        next.delete(current.key);
        return next;
      });
    }
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  const restart = (words: WordEntry[] | null) => {
    setQueue(words);
    setIndex(0);
    setRevealed(false);
  };

  const finishAndQuiz = async () => {
    if (!studied) await markStudied.mutateAsync().catch(() => undefined);
    ctx.go("quiz");
  };

  if (derived.todayWords.length === 0) {
    return (
      <EmptyState
        title={ctx.bankStatus === "loading" ? "正在載入字庫…" : "今天的單字還沒準備好"}
        desc={
          ctx.bankStatus === "loading"
            ? `${TOTAL_WORD_COUNT.toLocaleString()} 個單字載入中，馬上就好。`
            : "等一下下，或回到今日頁面重新整理。"
        }
        actionLabel="回今日"
        onAction={() => ctx.go("today")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">今日單字 {derived.todayWords.length} 個</h1>
        <div className="flex rounded-full bg-[var(--surface-alt)] p-1" role="group" aria-label="顯示方式">
          {(
            [
              ["card", "卡片"],
              ["list", "列表"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                mode === m ? "bg-[var(--surface)] shadow-sm" : "text-[var(--dim)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === "list" ? (
        <>
          <ul className="divide-y divide-[var(--border)] rounded-3xl bg-[var(--surface)] px-5 shadow-sm">
            {derived.todayWords.map((w) => (
              <WordRow key={w.key} ctx={ctx} word={w} showExample />
            ))}
          </ul>
          <CustomWordForm ctx={ctx} />
          <button
            type="button"
            onClick={finishAndQuiz}
            disabled={markStudied.isPending}
            className="w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)] disabled:opacity-60"
          >
            {studied ? "去測驗" : "背完了，去測驗"}
          </button>
        </>
      ) : finished ? (
        <section className="rounded-3xl bg-[var(--surface)] p-6 text-center shadow-sm">
          <p className="font-en text-3xl font-bold">Well done!</p>
          <p className="mt-2 text-sm text-[var(--dim)]">
            {weakKeys.size > 0
              ? `有 ${weakKeys.size} 個還不熟，測驗會幫你加強，之後七天也會重複出現。`
              : "全部都記住了，來測驗驗收一下。"}
          </p>
          {weakKeys.size > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[...weakKeys].map((k) => {
                const w = derived.wordByKey.get(k);
                if (!w) return null;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-label={`聽 ${w.word} 的發音`}
                    onClick={() => speak(w.word, rate)}
                    className="rounded-full bg-[var(--surface-alt)] px-3 py-1.5 text-sm"
                  >
                    <span className="font-en font-bold">{w.word}</span> {w.zh}
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={finishAndQuiz}
              disabled={markStudied.isPending}
              className="w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)] disabled:opacity-60"
            >
              {studied ? "去測驗" : "完成背單字，去測驗"}
            </button>
            {weakKeys.size > 0 && (
              <button
                type="button"
                onClick={() =>
                  restart(
                    derived.todayWords.filter((w) => weakKeys.has(w.key)),
                  )
                }
                className="w-full rounded-full bg-[var(--surface-alt)] py-3 font-bold"
              >
                再看一次不熟的
              </button>
            )}
            <button
              type="button"
              onClick={() => restart(null)}
              className="w-full rounded-full py-2.5 text-sm font-bold text-[var(--dim)]"
            >
              全部重看一遍
            </button>
          </div>
        </section>
      ) : current ? (
        <>
          <div className="flex items-center gap-3">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-alt)]"
              role="progressbar"
              aria-valuenow={index + 1}
              aria-valuemin={1}
              aria-valuemax={list.length}
              aria-label={`第 ${index + 1} 個，共 ${list.length} 個`}
            >
              <div
                className="h-full rounded-full bg-[var(--teal)] transition-all"
                style={{ width: `${((index + 1) / list.length) * 100}%` }}
              />
            </div>
            <span className="text-sm font-bold text-[var(--dim)]">
              {index + 1} / {list.length}
            </span>
            <button
              type="button"
              aria-pressed={autoPlay}
              aria-label="自動播放發音"
              onClick={() => setAutoPlay((v) => !v)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                autoPlay
                  ? "bg-[var(--teal)] text-white"
                  : "bg-[var(--surface-alt)] text-[var(--dim)]"
              }`}
            >
              自動發音{autoPlay ? "開" : "關"}
            </button>
          </div>

          <section className="rounded-3xl bg-[var(--surface)] p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1 text-xs font-bold text-[var(--dim)]">
                {themeLabel(current.theme)} · {levelLabel(current.level)}
                {queue ? " · 不熟複習" : ""}
              </span>
              <SpeakButton text={current.word} ratePct={rate} label={`聽 ${current.word} 的發音`} />
            </div>
            <p className="font-en mt-4 break-words text-5xl font-bold leading-tight">
              {current.word}
            </p>
            <p className="mt-2 text-[var(--dim)]">
              {current.phonetic && <span className="font-en">{current.phonetic}</span>}
              {current.pos && <span className="ml-2">{current.pos}</span>}
            </p>

            {revealed ? (
              <div className="mt-6 border-t border-[var(--border)] pt-5">
                <p className="text-2xl font-bold">{current.zh}</p>
                {current.example && (
                  <div className="mt-4 flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-en text-lg leading-snug">{current.example}</p>
                      {current.exampleZh && (
                        <p className="mt-1 text-sm text-[var(--dim)]">{current.exampleZh}</p>
                      )}
                    </div>
                    <SpeakButton
                      text={current.example}
                      ratePct={rate}
                      label="聽例句發音"
                      size={18}
                    />
                  </div>
                )}
                {!current.example && (
                  <p className="mt-4 text-sm text-[var(--dim)]">
                    試著用這個單字造一個跟你生活有關的句子，記得更牢。
                  </p>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] py-8 font-bold text-[var(--dim)]"
              >
                <Eye size={20} aria-hidden />
                先想想意思，再點我看答案
              </button>
            )}
          </section>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="上一個單字"
              disabled={index === 0}
              onClick={() => {
                setRevealed(false);
                setIndex((i) => Math.max(0, i - 1));
              }}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm disabled:opacity-40"
            >
              <ChevronLeft aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => advance(true)}
              className="flex-1 rounded-full bg-[var(--surface-alt)] py-3.5 font-bold"
            >
              還不熟
            </button>
            <button
              type="button"
              onClick={() => advance(false)}
              className="flex-1 rounded-full bg-[var(--teal)] py-3.5 font-bold text-white"
            >
              我記住了
            </button>
          </div>
          <p className="text-center text-xs text-[var(--dim)]">
            背完會馬上測驗；今天的單字接下來七天會在測驗裡重複出現。
          </p>
        </>
      ) : null}
    </div>
  );
}

function WordRow({
  ctx,
  word,
  showExample = false,
  right,
}: {
  ctx: AppCtx;
  word: WordEntry;
  showExample?: boolean;
  right?: React.ReactNode;
}) {
  const progress = ctx.derived.progressByKey.get(word.key);
  return (
    <li className="flex items-start gap-3 py-4">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-en text-xl font-bold">{word.word}</span>
          {word.phonetic && (
            <span className="font-en text-sm text-[var(--dim)]">{word.phonetic}</span>
          )}
          {progress?.mastered && (
            <span className="rounded-full bg-[var(--teal)] px-2 py-0.5 text-xs font-bold text-white">
              已熟悉
            </span>
          )}
          {word.theme !== "custom" && (
            <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-bold text-[var(--dim)]">
              {themeLabel(word.theme)} · {levelLabel(word.level)}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm">
          {word.pos && <span className="mr-1.5 text-[var(--dim)]">{word.pos}</span>}
          {word.zh}
        </p>
        {showExample && word.example && (
          <p className="font-en mt-1 text-sm text-[var(--dim)]">{word.example}</p>
        )}
      </div>
      {right}
      <SpeakButton
        text={word.word}
        ratePct={ctx.data.settings.ratePct}
        label={`聽 ${word.word} 的發音`}
        size={18}
      />
    </li>
  );
}

function CustomWordForm({ ctx }: { ctx: AppCtx }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [zh, setZh] = useState("");
  const [example, setExample] = useState("");
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: () =>
      api.addCustomWord({
        date: ctx.today,
        word: word.trim(),
        zh: zh.trim(),
        pos: "",
        example: example.trim(),
        exampleZh: "",
      }),
    onError: (e: Error) => setError(e.message),
    onSuccess: () => {
      setWord("");
      setZh("");
      setExample("");
      setError("");
      setOpen(false);
      ctx.notify("已加入今日單字，之後七天也會出現在測驗裡。");
    },
    onSettled: ctx.invalidate,
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[var(--border)] py-4 font-bold text-[var(--dim)]"
      >
        <Plus size={18} aria-hidden />
        新增自己想學的單字
      </button>
    );
  }

  const submit = () => {
    if (!word.trim()) return setError("請輸入英文單字");
    if (!zh.trim()) return setError("請輸入中文意思");
    setError("");
    add.mutate();
  };

  const inputCls =
    "w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 outline-none focus:border-[var(--teal)]";

  return (
    <section className="space-y-3 rounded-3xl bg-[var(--surface)] p-5 shadow-sm" aria-label="新增自訂單字">
      <h2 className="font-bold">新增自己的單字</h2>
      <div>
        <label htmlFor="custom-word" className="mb-1 block text-sm font-semibold">
          英文單字
        </label>
        <input
          {...FIELDS.addCustomWord.word}
          id="custom-word"
          value={word}
          onChange={(e) => setWord(e.target.value)}
          placeholder="例如：serendipity"
          className={inputCls}
        />
      </div>
      <div>
        <label htmlFor="custom-zh" className="mb-1 block text-sm font-semibold">
          中文意思
        </label>
        <input
          {...FIELDS.addCustomWord.zh}
          id="custom-zh"
          value={zh}
          onChange={(e) => setZh(e.target.value)}
          placeholder="例如：意外發現的美好"
          className={inputCls}
        />
      </div>
      <div>
        <label htmlFor="custom-example" className="mb-1 block text-sm font-semibold">
          例句（可留空）
        </label>
        <input
          {...FIELDS.addCustomWord.example}
          id="custom-example"
          value={example}
          onChange={(e) => setExample(e.target.value)}
          placeholder="A happy accident brought us together."
          className={inputCls}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-[var(--accent)]">
          {error}
        </p>
      )}
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="flex-1 rounded-full bg-[var(--surface-alt)] py-3 font-bold"
        >
          取消
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={add.isPending}
          className="flex-1 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-60"
        >
          加入今日單字
        </button>
      </div>
    </section>
  );
}

function EmptyState({
  title,
  desc,
  actionLabel,
  onAction,
}: {
  title: string;
  desc: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <section className="rounded-3xl bg-[var(--surface)] p-8 text-center shadow-sm">
      <p className="text-lg font-bold">{title}</p>
      <p className="mt-2 text-sm text-[var(--dim)]">{desc}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-6 rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]"
      >
        {actionLabel}
      </button>
    </section>
  );
}

interface Attempt {
  wordKey: string;
  qtype: string;
  correct: boolean;
}

function QuizView({ ctx }: { ctx: AppCtx }) {
  const { data, derived, today } = ctx;
  const rate = data.settings.ratePct;
  const reviewCap = data.settings.dailyCount;
  const reviewUsed = derived.dueWords.slice(0, reviewCap);
  const studied = derived.todaySession?.studied ?? false;
  const quizDone = derived.todaySession?.quizDone ?? false;

  const [phase, setPhase] = useState<"intro" | "playing" | "done">("intro");
  const [queue, setQueue] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [spellInput, setSpellInput] = useState("");
  const [answered, setAnswered] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [finalScore, setFinalScore] = useState<{ score: number; total: number } | null>(null);

  const record = useMutation({
    mutationFn: (args: { attempts: Attempt[]; score: number; total: number }) =>
      api.recordQuiz({ date: today, ...args }),
    onError: ctx.onError,
    onSettled: ctx.invalidate,
  });

  const current = queue[qIndex];

  useEffect(() => {
    if (phase === "playing" && current?.type === "listen" && answered === null) {
      speak(current.word.word, rate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qIndex]);

  const start = () => {
    const questions = buildQuiz(derived.todayWords, reviewUsed, derived.allWords);
    setQueue(questions);
    setQIndex(0);
    setSelected(null);
    setSpellInput("");
    setAnswered(null);
    setAttempts([]);
    setFinalScore(null);
    setPhase("playing");
  };

  const answer = (correct: boolean) => {
    if (!current || answered !== null) return;
    setAnswered(correct);
    setAttempts((prev) => [
      ...prev,
      { wordKey: current.word.key, qtype: current.type, correct },
    ]);
    if (!correct && !current.requeued) {
      setQueue((prev) => [...prev, { ...current, requeued: true, options: shuffle(current.options) }]);
    }
    if (correct) speak(current.word.word, rate);
  };

  const next = () => {
    if (qIndex + 1 >= queue.length) {
      const firstByWord = new Map<string, boolean>();
      for (const a of attempts) {
        if (!firstByWord.has(a.wordKey)) firstByWord.set(a.wordKey, a.correct);
      }
      const total = firstByWord.size;
      const score = [...firstByWord.values()].filter(Boolean).length;
      setFinalScore({ score, total });
      setPhase("done");
      if (attempts.length > 0) record.mutate({ attempts, score, total });
      return;
    }
    setQIndex((i) => i + 1);
    setSelected(null);
    setSpellInput("");
    setAnswered(null);
  };

  if (derived.todayWords.length === 0 && derived.dueWords.length === 0) {
    return (
      <EmptyState
        title={ctx.bankStatus === "loading" ? "正在載入字庫…" : "還沒有可以測驗的單字"}
        desc="先背今天的單字，測驗就會出現。"
        actionLabel="去背單字"
        onAction={() => ctx.go("study")}
      />
    );
  }

  if (phase === "intro") {
    return (
      <div className="space-y-4">
        <section className="rounded-3xl bg-[var(--surface)] p-6 shadow-sm">
          <h1 className="text-xl font-bold">今日測驗</h1>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex justify-between">
              <span>今日新單字</span>
              <strong>{derived.todayWords.length} 題</strong>
            </li>
            <li className="flex justify-between">
              <span>
                到期複習（過去七天學的）
                {derived.dueWords.length > reviewUsed.length &&
                  `，共 ${derived.dueWords.length} 個先測最需要加強的`}
              </span>
              <strong>{reviewUsed.length} 題</strong>
            </li>
            <li className="flex justify-between border-t border-[var(--border)] pt-2">
              <span>合計</span>
              <strong>{derived.todayWords.length + reviewUsed.length} 題</strong>
            </li>
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-[var(--dim)]">
            題型混合：看英文選中文、聽發音、看中文選英文、拼字。答錯的單字會在這次測驗最後再出現一次，明天也會再考；答對的間隔會拉長（第 1、3、7、14
            天複習）。
          </p>
          {quizDone && derived.todaySession?.quizTotal && (
            <p className="mt-3 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
              今天已經測過：{derived.todaySession.quizScore ?? 0} /{" "}
              {derived.todaySession.quizTotal} 分。再測一次也可以。
            </p>
          )}
          {!studied && derived.todayWords.length > 0 && (
            <p className="mt-3 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
              你還沒背今天的單字，建議先背完再測，效果比較好。
            </p>
          )}
          <div className="mt-6 space-y-2.5">
            {!studied && derived.todayWords.length > 0 && (
              <button
                type="button"
                onClick={() => ctx.go("study")}
                className="w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)]"
              >
                先去背單字
              </button>
            )}
            <button
              type="button"
              onClick={start}
              className={`w-full rounded-full py-3.5 font-bold ${
                !studied && derived.todayWords.length > 0
                  ? "bg-[var(--surface-alt)]"
                  : "bg-[var(--accent)] text-[var(--on-accent)]"
              }`}
            >
              開始測驗
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (phase === "done" && finalScore) {
    const pct = finalScore.total > 0 ? Math.round((finalScore.score / finalScore.total) * 100) : 0;
    const wrongKeys = [...new Set(attempts.filter((a) => !a.correct).map((a) => a.wordKey))];
    const message =
      pct === 100
        ? "全對！太強了"
        : pct >= 80
          ? "很棒，幾乎都記住了"
          : pct >= 50
            ? "不錯，錯的明天會再出現"
            : "沒關係，錯的單字明天會再考一次";
    return (
      <section className="rounded-3xl bg-[var(--surface)] p-6 text-center shadow-sm">
        <p className="font-en text-6xl font-bold">
          {finalScore.score}
          <span className="text-3xl text-[var(--dim)]"> / {finalScore.total}</span>
        </p>
        <p className="mt-2 font-bold">{message}</p>
        <p className="mt-1 text-sm text-[var(--dim)]">
          第一次答對率 {pct}% · 成績已記錄，複習排程已更新
        </p>
        {wrongKeys.length > 0 && (
          <div className="mt-5 text-left">
            <h2 className="mb-2 text-sm font-bold text-[var(--dim)]">這次答錯的單字</h2>
            <ul className="divide-y divide-[var(--border)]">
              {wrongKeys.map((k) => {
                const w = derived.wordByKey.get(k);
                return w ? <WordRow key={k} ctx={ctx} word={w} /> : null;
              })}
            </ul>
          </div>
        )}
        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={() => ctx.go("shadow")}
            className="w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)]"
          >
            下一步：跟讀一句
          </button>
          <button
            type="button"
            onClick={() => setPhase("intro")}
            className="w-full rounded-full bg-[var(--surface-alt)] py-3 font-bold"
          >
            再測一次
          </button>
          <button
            type="button"
            onClick={() => ctx.go("today")}
            className="w-full rounded-full py-2.5 text-sm font-bold text-[var(--dim)]"
          >
            回今日
          </button>
        </div>
      </section>
    );
  }

  if (!current) return null;
  const word = current.word;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-alt)]"
          role="progressbar"
          aria-valuenow={qIndex + 1}
          aria-valuemin={1}
          aria-valuemax={queue.length}
          aria-label={`第 ${qIndex + 1} 題，共 ${queue.length} 題`}
        >
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${((qIndex + 1) / queue.length) * 100}%` }}
          />
        </div>
        <span className="text-sm font-bold text-[var(--dim)]">
          {qIndex + 1} / {queue.length}
        </span>
      </div>

      <section className="rounded-3xl bg-[var(--surface)] p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1 text-xs font-bold text-[var(--dim)]">
            {QUIZ_TYPE_LABEL[current.type]}
          </span>
          {current.isReview && (
            <span className="rounded-full bg-[var(--amber)] px-3 py-1 text-xs font-bold text-white">
              複習
            </span>
          )}
          {current.requeued && (
            <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-white">
              再挑戰一次
            </span>
          )}
        </div>

        {current.type === "en2zh" && (
          <div className="mt-5 flex items-start justify-between gap-3">
            <div>
              <p className="font-en break-words text-5xl font-bold">{word.word}</p>
              {word.phonetic && <p className="font-en mt-2 text-[var(--dim)]">{word.phonetic}</p>}
            </div>
            <SpeakButton text={word.word} ratePct={rate} label={`聽 ${word.word} 的發音`} />
          </div>
        )}
        {current.type === "zh2en" && (
          <p className="mt-5 text-4xl font-bold leading-snug">{word.zh}</p>
        )}
        {current.type === "listen" && (
          <div className="mt-5 text-center">
            <button
              type="button"
              aria-label="播放單字發音"
              onClick={() => speak(word.word, rate)}
              className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--on-ink)] active:scale-95"
            >
              <Volume2 size={44} aria-hidden />
            </button>
            <p className="mt-3 text-sm text-[var(--dim)]">聽發音，選出正確的意思（可重播）</p>
            {answered !== null && (
              <p className="font-en mt-2 text-3xl font-bold">{word.word}</p>
            )}
          </div>
        )}
        {current.type === "spell" && (
          <div className="mt-5">
            <p className="text-3xl font-bold">{word.zh}</p>
            {word.example && (
              <p className="font-en mt-3 text-lg text-[var(--dim)]">{blankExample(word)}</p>
            )}
            <p className="mt-2 text-sm text-[var(--dim)]">
              提示：{word.word.length} 個字母，開頭是 {word.word[0]?.toUpperCase()}
            </p>
            <div className="mt-4 flex gap-2.5">
              <input
                aria-label="輸入英文拼字"
                value={spellInput}
                disabled={answered !== null}
                onChange={(e) => setSpellInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && spellInput.trim()) {
                    answer(spellInput.trim().toLowerCase() === word.word.toLowerCase());
                  }
                }}
                placeholder="type the word…"
                autoCapitalize="none"
                autoCorrect="off"
                className="font-en min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-lg outline-none focus:border-[var(--teal)]"
              />
              <button
                type="button"
                disabled={answered !== null || !spellInput.trim()}
                onClick={() =>
                  answer(spellInput.trim().toLowerCase() === word.word.toLowerCase())
                }
                className="shrink-0 rounded-2xl bg-[var(--ink)] px-5 font-bold text-[var(--on-ink)] disabled:opacity-50"
              >
                送出
              </button>
            </div>
          </div>
        )}

        {current.type !== "spell" && (
          <div className="mt-6 grid gap-2.5">
            {current.options.map((opt) => {
              const isCorrectOpt = opt.key === word.key;
              const isSelected = selected === opt.key;
              let cls = "bg-[var(--surface-alt)]";
              if (answered !== null && isCorrectOpt) cls = "bg-[var(--teal)] text-white";
              else if (answered !== null && isSelected && !isCorrectOpt)
                cls = "bg-[var(--accent)] text-white";
              else if (answered !== null) cls = "bg-[var(--surface-alt)] opacity-60";
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={answered !== null}
                  aria-label={
                    current.type === "zh2en" ? `選項 ${opt.word}` : `選項 ${opt.zh}`
                  }
                  onClick={() => {
                    setSelected(opt.key);
                    answer(isCorrectOpt);
                  }}
                  className={`flex items-center justify-between rounded-2xl px-5 py-4 text-left text-lg font-bold ${cls}`}
                >
                  <span className={current.type === "zh2en" ? "font-en" : ""}>
                    {current.type === "zh2en" ? opt.word : opt.zh}
                  </span>
                  {answered !== null && isCorrectOpt && <Check aria-hidden />}
                  {answered !== null && isSelected && !isCorrectOpt && <X aria-hidden />}
                </button>
              );
            })}
          </div>
        )}

        {answered !== null && (
          <div
            role="status"
            className={`mt-6 rounded-2xl px-5 py-4 ${
              answered ? "bg-[var(--teal)]/15" : "bg-[var(--accent)]/10"
            }`}
          >
            <p className="font-bold">
              {answered ? "答對了！" : `答錯了，正確答案是 ${word.word}（${word.zh}）`}
            </p>
            {word.example && (
              <p className="font-en mt-1.5 text-[var(--dim)]">{word.example}</p>
            )}
            <button
              type="button"
              onClick={next}
              className="mt-4 w-full rounded-full bg-[var(--ink)] py-3.5 font-bold text-[var(--on-ink)]"
            >
              {qIndex + 1 >= queue.length ? "看成績" : "下一題"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function ShadowView({ ctx }: { ctx: AppCtx }) {
  const { data, derived, today } = ctx;
  const rate = data.settings.ratePct;
  const [offset, setOffset] = useState(0);
  const [showZh, setShowZh] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const [promptOffset, setPromptOffset] = useState(0);

  const sentence =
    SHADOW_SENTENCES[(dayNumber(today) + offset) % SHADOW_SENTENCES.length] ??
    SHADOW_SENTENCES[0];
  const prompt =
    SPEAKING_PROMPTS[(dayNumber(today) + promptOffset) % SPEAKING_PROMPTS.length] ??
    SPEAKING_PROMPTS[0];
  const shadowDone = derived.todaySession?.shadowingDone ?? false;
  const speakingDone = derived.todaySession?.speakingDone ?? false;

  const mark = useMutation({
    mutationFn: (kind: "shadowing" | "speaking") =>
      api.markPractice({ date: today, kind }),
    onError: ctx.onError,
    onSuccess: (_r, kind) =>
      ctx.notify(kind === "shadowing" ? "跟讀完成，耳朵和嘴巴都練到了。" : "開口說完成，講出來就是進步。"),
    onSettled: ctx.invalidate,
  });

  if (!sentence || !prompt) return null;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-[var(--surface)] p-6 shadow-sm" aria-label="跟讀練習">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">跟讀一句</h1>
          <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1 text-xs font-bold text-[var(--dim)]">
            難度 {"★".repeat(sentence.level)}
            {"☆".repeat(3 - sentence.level)}
          </span>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          先聽懂，再跟著聲音同步唸出來，模仿語調。點任何一個單字可以聽它的發音。
        </p>

        <p className="font-en mt-5 text-[28px] font-bold leading-snug">
          {sentence.en.split(" ").map((token, i) => (
            <button
              key={i}
              type="button"
              aria-label={`聽單字 ${token.replace(/[^a-zA-Z']/g, "")} 的發音`}
              onClick={() => speak(token.replace(/[^a-zA-Z']/g, ""), rate)}
              className="rounded px-0.5 active:bg-[var(--surface-alt)]"
            >
              {token}
            </button>
          ))}
        </p>

        {showZh ? (
          <p className="mt-3 text-[var(--dim)]">{sentence.zh}</p>
        ) : (
          <button
            type="button"
            onClick={() => setShowZh(true)}
            className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[var(--dim)]"
          >
            <Eye size={16} aria-hidden /> 顯示中文意思
          </button>
        )}
        {showZh && (
          <button
            type="button"
            onClick={() => setShowZh(false)}
            className="mt-2 flex items-center gap-1.5 text-sm font-bold text-[var(--dim)]"
          >
            <EyeOff size={16} aria-hidden /> 隱藏中文
          </button>
        )}

        <div className="mt-6 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => speak(sentence.en, rate)}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--ink)] py-3 font-bold text-[var(--on-ink)]"
          >
            <Play size={18} aria-hidden /> 播放
          </button>
          <button
            type="button"
            onClick={() => speak(sentence.en, Math.round(rate * 0.65))}
            className="rounded-full bg-[var(--surface-alt)] py-3 font-bold"
          >
            慢速播放
          </button>
          <button
            type="button"
            onClick={() => speakTimes(sentence.en, rate, 3)}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-alt)] py-3 font-bold"
          >
            <Repeat size={16} aria-hidden /> 連播 3 遍
          </button>
        </div>

        <div className="mt-6 border-t border-[var(--border)] pt-5">
          <h2 className="mb-3 font-bold">錄下自己的聲音對照</h2>
          <Recorder label="跟讀錄音" onRecorded={() => setRecorded(true)} />
        </div>

        <div className="mt-6 flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              setOffset((o) => o + 1);
              setShowZh(false);
              setRecorded(false);
            }}
            className="flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-5 py-3 font-bold"
          >
            <RotateCcw size={16} aria-hidden /> 換一句
          </button>
          <button
            type="button"
            disabled={mark.isPending}
            onClick={() => mark.mutate("shadowing")}
            className={`flex-1 rounded-full py-3 font-bold disabled:opacity-60 ${
              shadowDone
                ? "bg-[var(--teal)] text-white"
                : "bg-[var(--accent)] text-[var(--on-accent)]"
            }`}
          >
            {shadowDone ? "今天跟讀已完成 ✓" : recorded ? "我跟讀完了" : "唸完 3 遍後點我完成"}
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-[var(--surface)] p-6 shadow-sm" aria-label="開口說練習">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Mic size={20} className="text-[var(--accent)]" aria-hidden />
            開口說 2 分鐘
          </h2>
          {speakingDone && (
            <span className="rounded-full bg-[var(--teal)] px-3 py-1 text-xs font-bold text-white">
              已完成
            </span>
          )}
        </div>
        <p className="font-en mt-4 text-2xl font-bold leading-snug">{prompt.en}</p>
        <p className="mt-1.5 text-sm text-[var(--dim)]">{prompt.zh}。講錯沒關係，不要停下來想文法。</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => speak(prompt.en, rate)}
            className="flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-4 py-2 text-sm font-bold"
          >
            <Volume2 size={16} aria-hidden /> 聽題目
          </button>
          <button
            type="button"
            onClick={() => setPromptOffset((o) => o + 1)}
            className="flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-4 py-2 text-sm font-bold"
          >
            <RotateCcw size={14} aria-hidden /> 換一題
          </button>
        </div>

        <SpeakingTimer />
        <div className="mt-5 border-t border-[var(--border)] pt-5">
          <Recorder label="開口說錄音" />
        </div>
        <button
          type="button"
          disabled={mark.isPending}
          onClick={() => mark.mutate("speaking")}
          className={`mt-6 w-full rounded-full py-3.5 font-bold disabled:opacity-60 ${
            speakingDone
              ? "bg-[var(--teal)] text-white"
              : "bg-[var(--accent)] text-[var(--on-accent)]"
          }`}
        >
          {speakingDone ? "今天開口說已完成 ✓" : "講完了，完成今天的開口說"}
        </button>
      </section>
    </div>
  );
}

function SpeakingTimer() {
  const total = 120;
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          setRunning(false);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="mt-5 rounded-2xl bg-[var(--surface-alt)] px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 font-bold">
          <Timer size={18} aria-hidden />
          <span className="font-en text-2xl tabular-nums">
            {mm}:{ss}
          </span>
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              if (left === 0) setLeft(total);
              setRunning((r) => !r);
            }}
            className="flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-sm font-bold text-[var(--on-ink)]"
          >
            {running ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
            {running ? "暫停" : left < total && left > 0 ? "繼續" : "開始計時"}
          </button>
          <button
            type="button"
            aria-label="重置計時器"
            onClick={() => {
              setRunning(false);
              setLeft(total);
            }}
            className="flex items-center rounded-full bg-[var(--surface)] px-3 py-2 text-sm font-bold"
          >
            <RotateCcw size={15} aria-hidden />
          </button>
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface)]">
        <div
          className="h-full rounded-full bg-[var(--teal)] transition-all duration-1000"
          style={{ width: `${(left / total) * 100}%` }}
        />
      </div>
      {left === 0 && <p className="mt-2 text-sm font-bold">時間到！你講滿 2 分鐘了。</p>}
    </div>
  );
}

function Recorder({
  label,
  onRecorded,
}: {
  label: string;
  onRecorded?: () => void;
}) {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const start = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        onRecorded?.();
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("無法使用麥克風。請允許麥克風權限，或直接大聲唸出來也可以。");
    }
  };

  const stop = () => {
    recorderRef.current?.stop();
    setRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        {recording ? (
          <button
            type="button"
            onClick={stop}
            aria-label={`停止${label}`}
            className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 font-bold text-white"
          >
            <Square size={16} aria-hidden />
            停止錄音 {seconds} 秒
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            aria-label={`開始${label}`}
            className="flex items-center gap-2 rounded-full bg-[var(--ink)] px-5 py-3 font-bold text-[var(--on-ink)]"
          >
            <Mic size={18} aria-hidden />
            {audioUrl ? "重新錄一次" : "開始錄音"}
          </button>
        )}
        {recording && (
          <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--accent)]">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent)]" />
            錄音中…
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2.5 text-sm font-semibold text-[var(--accent)]">
          {error}
        </p>
      )}
      {audioUrl && !recording && (
        <div className="mt-3.5">
          <p className="mb-1.5 text-sm font-semibold text-[var(--dim)]">你的錄音：</p>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio controls src={audioUrl} className="w-full" aria-label={`${label}播放`} />
        </div>
      )}
    </div>
  );
}

function ProgressView({ ctx }: { ctx: AppCtx }) {
  const { data, derived, today } = ctx;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "learned" | "mastered" | "due" | "custom">("all");
  const [themeFilter, setThemeFilter] = useState<string>("all");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState(80);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setVisibleCount(80);
  }, [query, filter, themeFilter, levelFilter]);

  const setMastered = useMutation({
    mutationFn: (args: { wordKey: string; mastered: boolean }) =>
      api.setMastered({ date: today, ...args }),
    onError: ctx.onError,
    onSettled: ctx.invalidate,
  });
  const deleteCustom = useMutation({
    mutationFn: (id: number) => api.deleteCustomWord({ id }),
    onError: ctx.onError,
    onSuccess: () => ctx.notify("已刪除自訂單字。"),
    onSettled: ctx.invalidate,
  });
  const reset = useMutation({
    mutationFn: () => api.resetAll({}),
    onError: ctx.onError,
    onSuccess: () => {
      setConfirmReset(false);
      ctx.notify("進度已重設，明天從第一天重新開始。");
      ctx.go("today");
    },
    onSettled: ctx.invalidate,
  });

  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const sessionByDate = new Map(data.sessions.map((s) => [s.date, s]));
  const upcoming = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i + 1);
    const count = data.progress.filter((p) => !p.mastered && p.dueOn === date).length;
    return { date, count };
  }).filter((u) => u.count > 0);

  const filtered = derived.allWords.filter((w) => {
    const p = derived.progressByKey.get(w.key);
    if (filter === "learned" && !p) return false;
    if (filter === "mastered" && !p?.mastered) return false;
    if (filter === "due" && !(p && !p.mastered && p.dueOn && p.dueOn <= today)) return false;
    if (filter === "custom" && w.theme !== "custom") return false;
    if (themeFilter !== "all" && w.theme !== themeFilter) return false;
    if (levelFilter !== "all" && w.level !== Number(levelFilter)) return false;
    const q = query.trim().toLowerCase();
    if (q && !w.word.toLowerCase().includes(q) && !w.zh.includes(q)) return false;
    return true;
  });

  const levelStats = ([1, 2, 3] as const).map((lv) => {
    const total = derived.bankWords.filter((w) => w.level === lv).length;
    const learned = derived.bankWords.filter(
      (w) => w.level === lv && derived.progressByKey.has(w.key),
    ).length;
    return { lv, total, learned };
  });

  const stats: { label: string; value: string; sub: string }[] = [
    { label: "連續練習", value: `${derived.streak} 天`, sub: "每天三步驟不斷線" },
    {
      label: "累積單字",
      value: `${derived.learnedCount} 個`,
      sub: `單字庫共 ${TOTAL_WORD_COUNT.toLocaleString()} 個`,
    },
    { label: "已熟悉", value: `${derived.masteredCount} 個`, sub: "複習通過或手動標記" },
    {
      label: "測驗答對率",
      value: derived.accuracy !== null ? `${derived.accuracy}%` : "—",
      sub: data.totalAttempts > 0 ? `共答了 ${data.totalAttempts} 題` : "還沒測驗過",
    },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">我的進度</h1>

      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <section key={s.label} className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
            <p className="text-sm font-semibold text-[var(--dim)]">{s.label}</p>
            <p className="mt-1 text-3xl font-bold">{s.value}</p>
            <p className="mt-1 text-xs text-[var(--dim)]">{s.sub}</p>
          </section>
        ))}
      </div>

      <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm" aria-label="最近七天">
        <h2 className="mb-4 font-bold">最近七天</h2>
        <div className="grid grid-cols-7 gap-1 text-center">
          {last7.map((date) => {
            const s = sessionByDate.get(date);
            const d = new Date(`${date}T12:00:00Z`);
            const dots = [
              { done: s?.studied, label: "背單字" },
              { done: s?.quizDone, label: "測驗" },
              { done: s?.shadowingDone, label: "跟讀" },
            ];
            return (
              <div
                key={date}
                className={`rounded-2xl py-2.5 ${date === today ? "bg-[var(--surface-alt)]" : ""}`}
                aria-label={`${formatDateZh(date)}：${dots.filter((x) => x.done).map((x) => x.label).join("、") || "未練習"}`}
              >
                <p className="text-xs font-bold text-[var(--dim)]">
                  {"日一二三四五六"[d.getUTCDay()]}
                </p>
                <p className="font-en text-lg font-bold">{d.getUTCDate()}</p>
                <div className="mt-1 flex justify-center gap-1" aria-hidden>
                  {dots.map((dot, i) => (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-full ${
                        dot.done ? "bg-[var(--teal)]" : "bg-[var(--border)]"
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-[var(--dim)]">三個點依序是背單字、測驗、跟讀。</p>
      </section>

      <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm" aria-label="難度分佈">
        <h2 className="font-bold">難度分佈</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          字庫共 {TOTAL_WORD_COUNT.toLocaleString()} 個單字，依常用程度分三級。
          {ctx.bankStatus === "loading" && "（完整字庫載入中…）"}
          {ctx.bankStatus === "error" && "（完整字庫載入失敗，目前只顯示核心單字）"}
        </p>
        <ul className="mt-4 space-y-3">
          {levelStats.map(({ lv, total, learned }) => (
            <li key={lv}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-bold">{levelLabel(lv)}</span>
                <span className="text-[var(--dim)]">
                  已學 {learned} / {total.toLocaleString()} 個
                </span>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]"
                role="progressbar"
                aria-valuenow={learned}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-label={`${levelLabel(lv)}已學 ${learned} 個，共 ${total} 個`}
              >
                <div
                  className="h-full rounded-full bg-[var(--teal)]"
                  style={{ width: `${total > 0 ? Math.min(100, (learned / total) * 100) : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        {ctx.bankStatus === "error" && (
          <button
            type="button"
            onClick={ctx.retryBank}
            className="mt-4 rounded-full bg-[var(--surface-alt)] px-5 py-2.5 text-sm font-bold"
          >
            重新載入完整字庫
          </button>
        )}
      </section>

      <section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm" aria-label="複習排程">
        <h2 className="font-bold">複習排程</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
          每個單字學完後，會在第 1、3、7、14 天回到測驗裡；答錯就明天再出現。七天內重複看見，才記得牢。
        </p>
        {derived.dueWords.length > 0 && (
          <p className="mt-3 text-sm">
            今天到期：<strong>{derived.dueWords.length} 個</strong>
          </p>
        )}
        {upcoming.length > 0 ? (
          <ul className="mt-2 space-y-1 text-sm">
            {upcoming.map((u) => (
              <li key={u.date} className="flex justify-between">
                <span>{u.date === addDays(today, 1) ? "明天" : formatDateZh(u.date)}</span>
                <strong>{u.count} 個</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">接下來七天沒有排定的複習。</p>
        )}
      </section>

      <section aria-label="單字本">
        <h2 className="mb-3 font-bold">單字本</h2>
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--dim)]"
            aria-hidden
          />
          <input
            aria-label="搜尋單字"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋英文或中文…"
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-4 outline-none focus:border-[var(--teal)]"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="單字篩選">
          {(
            [
              ["all", "全部"],
              ["learned", "已學"],
              ["mastered", "已熟悉"],
              ["due", "待複習"],
              ["custom", "自訂"],
            ] as const
          ).map(([f, label]) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${
                filter === f
                  ? "bg-[var(--ink)] text-[var(--on-ink)]"
                  : "bg-[var(--surface)] text-[var(--dim)] shadow-sm"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--dim)]">主題</span>
            <select
              aria-label="依主題篩選單字"
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold"
            >
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[var(--dim)]">難度</span>
            <select
              aria-label="依難度篩選單字"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold"
            >
              <option value="all">全部難度</option>
              <option value="1">基礎</option>
              <option value="2">中級</option>
              <option value="3">進階</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-sm text-[var(--dim)]" role="status">
          符合 {filtered.length.toLocaleString()} 個單字
          {ctx.bankStatus === "loading" ? "（字庫載入中）" : ""}
        </p>

        {filtered.length === 0 ? (
          <p className="mt-4 rounded-3xl bg-[var(--surface)] p-6 text-center text-sm text-[var(--dim)] shadow-sm">
            沒有符合的單字。
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--border)] rounded-3xl bg-[var(--surface)] px-5 shadow-sm">
            {filtered.slice(0, visibleCount).map((w) => {
              const p = derived.progressByKey.get(w.key);
              const customId = w.theme === "custom" ? Number(w.key.split(":")[1]) : null;
              return (
                <WordRow
                  key={w.key}
                  ctx={ctx}
                  word={w}
                  right={
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      {p ? (
                        <button
                          type="button"
                          aria-label={
                            p.mastered
                              ? `取消 ${w.word} 的已熟悉標記`
                              : `標記 ${w.word} 為已熟悉`
                          }
                          onClick={() =>
                            setMastered.mutate({ wordKey: w.key, mastered: !p.mastered })
                          }
                          className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                            p.mastered
                              ? "bg-[var(--surface-alt)] text-[var(--dim)]"
                              : "bg-[var(--teal)]/15 text-[var(--teal)]"
                          }`}
                        >
                          {p.mastered ? "取消熟悉" : "標記熟悉"}
                        </button>
                      ) : (
                        <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1.5 text-xs font-bold text-[var(--dim)]">
                          未學
                        </span>
                      )}
                      {customId !== null && (
                        <button
                          type="button"
                          aria-label={`刪除自訂單字 ${w.word}`}
                          onClick={() => deleteCustom.mutate(customId)}
                          className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-[var(--accent)]"
                        >
                          <Trash2 size={13} aria-hidden /> 刪除
                        </button>
                      )}
                    </span>
                  }
                />
              );
            })}
          </ul>
        )}
        {filtered.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 80)}
            className="mt-3 w-full rounded-full bg-[var(--surface)] py-3 font-bold shadow-sm"
          >
            顯示更多（已顯示 {visibleCount} / {filtered.length.toLocaleString()} 個）
          </button>
        )}
      </section>

      <section className="space-y-2.5">
        <button
          type="button"
          onClick={ctx.openSettings}
          className="w-full rounded-full bg-[var(--surface)] py-3.5 font-bold shadow-sm"
        >
          設定：每日單字量、主題、難度、發音速度
        </button>
        <p className="px-2 pt-1 text-center text-xs leading-relaxed text-[var(--dim)]">
          單字資料來源：
          <a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noreferrer" className="underline">
            ECDICT
          </a>
          （MIT）、
          <a href="https://tatoeba.org/en/downloads" target="_blank" rel="noreferrer" className="underline">
            Tatoeba 例句
          </a>
          （CC BY 2.0 FR）、ipa-dict 美式音標（MIT），繁體轉換使用 OpenCC。
        </p>
        {confirmReset ? (
          <div className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
            <p className="font-bold">確定要重設所有進度嗎？</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              累積單字、測驗紀錄、自訂單字都會清除，無法復原。
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 rounded-full bg-[var(--surface-alt)] py-3 font-bold"
              >
                取消
              </button>
              <button
                type="button"
                disabled={reset.isPending}
                onClick={() => reset.mutate()}
                className="flex-1 rounded-full bg-[var(--accent)] py-3 font-bold text-white disabled:opacity-60"
              >
                確定重設
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full rounded-full py-3 text-sm font-bold text-[var(--accent)]"
          >
            重設所有進度
          </button>
        )}
      </section>
    </div>
  );
}

function SettingsSheet({ ctx, close }: { ctx: AppCtx; close: () => void }) {
  const { data, derived, today } = ctx;
  const [dailyCount, setDailyCount] = useState(data.settings.dailyCount);
  const [theme, setTheme] = useState(data.settings.theme);
  const [levelPref, setLevelPref] = useState<LevelPref>(
    (["auto", "basic", "intermediate", "advanced"].includes(data.settings.levelPref)
      ? data.settings.levelPref
      : "auto") as LevelPref,
  );
  const [ratePct, setRatePct] = useState(data.settings.ratePct);
  const [saving, setSaving] = useState(false);

  const studied = derived.todaySession?.studied ?? false;

  const save = async () => {
    setSaving(true);
    try {
      await api.updateSettings({ dailyCount, theme, ratePct, levelPref });
      const session = derived.todaySession;
      const todayKeys = session?.wordKeys ?? [];
      const customToday = todayKeys.filter((k) => k.startsWith("custom:"));
      const bankToday = todayKeys.filter((k) => !k.startsWith("custom:"));
      if (!session || (!session.studied && !session.quizDone)) {
        const picks = pickNewWords(data, derived, dailyCount, theme, levelPref, new Set(customToday));
        await api.replaceDaily({
          date: today,
          wordKeys: [...picks.map((w) => w.key), ...customToday],
        });
        ctx.notify(`設定已儲存，今天背 ${dailyCount} 個單字。`);
      } else if (dailyCount > bankToday.length) {
        const extra = pickNewWords(
          data,
          derived,
          dailyCount - bankToday.length,
          theme,
          levelPref,
          new Set(todayKeys),
        );
        if (extra.length > 0) {
          await api.appendDaily({ date: today, wordKeys: extra.map((w) => w.key) });
          ctx.notify(`已加 ${extra.length} 個新單字到今天，背完再測一次。`);
        } else {
          ctx.notify("設定已儲存，明天開始生效。");
        }
      } else {
        ctx.notify("設定已儲存，明天開始生效。");
      }
      ctx.invalidate();
      close();
    } catch (e) {
      ctx.onError(e instanceof Error ? e : new Error("儲存失敗，請再試一次"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="設定"
      onClick={close}
    >
      <div
        className="pb-safe max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-6 text-[var(--text)] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">設定</h2>
          <button
            type="button"
            aria-label="關閉設定"
            onClick={close}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-alt)]"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        <div className="mt-6">
          <p className="font-bold" id="daily-count-label">
            每天背幾個單字？
          </p>
          <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-labelledby="daily-count-label">
            {[5, 10, 15, 20].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={dailyCount === n}
                onClick={() => setDailyCount(n)}
                className={`rounded-2xl py-3 text-lg font-bold ${
                  dailyCount === n
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface-alt)]"
                }`}
              >
                {n} 個
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="text-sm text-[var(--dim)]">5</span>
            <input
              type="range"
              min={5}
              max={20}
              step={1}
              value={dailyCount}
              aria-label="每日單字量，5 到 20 個"
              onChange={(e) => setDailyCount(Number(e.target.value))}
              className="flex-1 accent-[var(--accent)]"
            />
            <span className="text-sm text-[var(--dim)]">20</span>
            <span className="w-14 text-right font-bold">{dailyCount} 個</span>
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">
            {studied
              ? "今天已經背過了：調多會馬上加新單字到今天，調少從明天生效。"
              : "今天還沒背，調整後馬上生效。"}
          </p>
        </div>

        <div className="mt-7">
          <p className="font-bold" id="theme-label">
            單字主題
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="theme-label">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={theme === t.id}
                onClick={() => setTheme(t.id)}
                className={`rounded-full px-4 py-2.5 font-bold ${
                  theme === t.id
                    ? "bg-[var(--ink)] text-[var(--on-ink)]"
                    : "bg-[var(--surface-alt)] text-[var(--dim)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7">
          <p className="font-bold" id="level-label">
            單字難度（字庫共 {TOTAL_WORD_COUNT.toLocaleString()} 個）
          </p>
          <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-labelledby="level-label">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={levelPref === l.id}
                onClick={() => setLevelPref(l.id)}
                className={`rounded-2xl px-1 py-3 text-sm font-bold ${
                  levelPref === l.id
                    ? "bg-[var(--teal)] text-white"
                    : "bg-[var(--surface-alt)] text-[var(--dim)]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">
            {LEVELS.find((l) => l.id === levelPref)?.desc}
            {studied ? "。今天已背過，難度調整從明天生效（調多單字量會馬上補新字）。" : "。今天還沒背，調整後馬上生效。"}
          </p>
        </div>

        <div className="mt-7">
          <p className="font-bold" id="rate-label">
            發音速度
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="text-sm text-[var(--dim)]">慢</span>
            <input
              type="range"
              min={60}
              max={120}
              step={5}
              value={ratePct}
              aria-label="發音速度"
              onChange={(e) => setRatePct(Number(e.target.value))}
              className="flex-1 accent-[var(--teal)]"
            />
            <span className="text-sm text-[var(--dim)]">快</span>
            <button
              type="button"
              onClick={() => speak("Let's practice English together.", ratePct)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-4 py-2 text-sm font-bold"
            >
              <Volume2 size={16} aria-hidden /> 試聽
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={save}
          className="mt-8 w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)] disabled:opacity-60"
        >
          {saving ? "儲存中…" : "儲存設定"}
        </button>
      </div>
    </div>
  );
}
