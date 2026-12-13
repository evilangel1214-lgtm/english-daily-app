import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const wordKey = z.string().min(1).max(80);

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Days until next review after a correct answer, by new stage.
// Learned day 0 -> due +1; correct then -> +2 (day 3), +4 (day 7), +7, +14...
const INTERVAL_BY_STAGE: Record<number, number> = {
  1: 2,
  2: 4,
  3: 7,
  4: 14,
  5: 30,
  6: 60,
};

async function loadSettings(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  const existing = rows[0];
  if (existing) return existing;
  const [created] = await db
    .insert(schema.settings)
    .values({ id: 1, dailyCount: 10, theme: "all", ratePct: 90, levelPref: "auto" })
    .returning();
  return created ?? { id: 1, dailyCount: 10, theme: "all", ratePct: 90, levelPref: "auto" };
}

async function loadSession(ctx: Ctx, date: string) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.dailySessions)
    .where(eq(schema.dailySessions.date, date));
  return rows[0] ?? null;
}

function parseKeys(json: string): string[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const sessionShape = z.object({
  date: z.string(),
  wordKeys: z.array(z.string()),
  studied: z.boolean(),
  quizDone: z.boolean(),
  quizScore: z.number().nullable(),
  quizTotal: z.number().nullable(),
  shadowingDone: z.boolean(),
  speakingDone: z.boolean(),
});

function toSession(row: typeof schema.dailySessions.$inferSelect) {
  return {
    date: row.date,
    wordKeys: parseKeys(row.wordKeys),
    studied: row.studied === 1,
    quizDone: row.quizDone === 1,
    quizScore: row.quizScore,
    quizTotal: row.quizTotal,
    shadowingDone: row.shadowingDone === 1,
    speakingDone: row.speakingDone === 1,
  };
}

export const Actions = {
  getState: defineAction({
    description:
      "Loads settings, all word progress, recent daily sessions, custom words, and quiz accuracy totals.",
    request: z.object({}),
    response: z.object({
      settings: z.object({
        dailyCount: z.number(),
        theme: z.string(),
        ratePct: z.number(),
        levelPref: z.string(),
      }),
      progress: z.array(
        z.object({
          wordKey: z.string(),
          learnedOn: z.string(),
          lastReviewedOn: z.string().nullable(),
          correctCount: z.number(),
          wrongCount: z.number(),
          stage: z.number(),
          dueOn: z.string().nullable(),
          mastered: z.boolean(),
        }),
      ),
      sessions: z.array(sessionShape),
      customWords: z.array(
        z.object({
          id: z.number(),
          word: z.string(),
          zh: z.string(),
          pos: z.string(),
          example: z.string(),
          exampleZh: z.string(),
        }),
      ),
      totalAttempts: z.number(),
      correctAttempts: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const s = await loadSettings(ctx);
      const progress = await db.select().from(schema.wordProgress);
      const sessions = await db
        .select()
        .from(schema.dailySessions)
        .orderBy(desc(schema.dailySessions.date))
        .limit(90);
      const customs = await db
        .select()
        .from(schema.customWords)
        .orderBy(desc(schema.customWords.id));
      const attempts = await db.select({ correct: schema.quizAttempts.correct }).from(schema.quizAttempts);
      return {
        settings: { dailyCount: s.dailyCount, theme: s.theme, ratePct: s.ratePct, levelPref: s.levelPref },
        progress: progress.map((p) => ({
          wordKey: p.wordKey,
          learnedOn: p.learnedOn,
          lastReviewedOn: p.lastReviewedOn,
          correctCount: p.correctCount,
          wrongCount: p.wrongCount,
          stage: p.stage,
          dueOn: p.dueOn,
          mastered: p.mastered === 1,
        })),
        sessions: sessions.map(toSession),
        customWords: customs.map((c) => ({
          id: c.id,
          word: c.word,
          zh: c.zh,
          pos: c.pos,
          example: c.example,
          exampleZh: c.exampleZh,
        })),
        totalAttempts: attempts.length,
        correctAttempts: attempts.filter((a) => a.correct === 1).length,
      };
    },
  }),

  updateSettings: defineAction({
    description: "Updates daily word count (5-20), preferred theme, difficulty level, and pronunciation speed.",
    request: z.object({
      dailyCount: z.number().int().min(5).max(20),
      theme: z.string().min(1).max(30),
      ratePct: z.number().int().min(60).max(120),
      levelPref: z.enum(["auto", "basic", "intermediate", "advanced"]).default("auto"),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await loadSettings(ctx);
      await db
        .update(schema.settings)
        .set({ dailyCount: args.dailyCount, theme: args.theme, ratePct: args.ratePct, levelPref: args.levelPref })
        .where(eq(schema.settings.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  ensureDaily: defineAction({
    description: "Creates today's session with the given word keys if it does not exist yet.",
    request: z.object({ date: dateStr, wordKeys: z.array(wordKey).max(20) }),
    response: z.object({ session: sessionShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadSession(ctx, args.date);
      if (existing) return { session: toSession(existing) };
      const [created] = await db
        .insert(schema.dailySessions)
        .values({ date: args.date, wordKeys: JSON.stringify(args.wordKeys) })
        .returning();
      if (!created) throw new Error("建立今日練習失敗，請再試一次");
      ctx.invalidateQueries();
      return { session: toSession(created) };
    },
  }),

  replaceDaily: defineAction({
    description:
      "Replaces today's not-yet-studied word list (used when the daily count or theme changes before studying).",
    request: z.object({ date: dateStr, wordKeys: z.array(wordKey).max(20) }),
    response: z.object({ session: sessionShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadSession(ctx, args.date);
      if (!existing) {
        const [created] = await db
          .insert(schema.dailySessions)
          .values({ date: args.date, wordKeys: JSON.stringify(args.wordKeys) })
          .returning();
        if (!created) throw new Error("建立今日練習失敗，請再試一次");
        ctx.invalidateQueries();
        return { session: toSession(created) };
      }
      if (existing.studied === 1 || existing.quizDone === 1) {
        return { session: toSession(existing) };
      }
      const [updated] = await db
        .update(schema.dailySessions)
        .set({ wordKeys: JSON.stringify(args.wordKeys) })
        .where(eq(schema.dailySessions.date, args.date))
        .returning();
      ctx.invalidateQueries();
      return { session: toSession(updated ?? existing) };
    },
  }),

  appendDaily: defineAction({
    description: "Adds extra new words to today's session (when the daily count is raised after studying).",
    request: z.object({ date: dateStr, wordKeys: z.array(wordKey).max(20) }),
    response: z.object({ session: sessionShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await loadSession(ctx, args.date);
      if (!existing) {
        const [created] = await db
          .insert(schema.dailySessions)
          .values({ date: args.date, wordKeys: JSON.stringify(args.wordKeys.slice(0, 20)) })
          .returning();
        if (!created) throw new Error("建立今日練習失敗，請再試一次");
        ctx.invalidateQueries();
        return { session: toSession(created) };
      }
      const merged = [...parseKeys(existing.wordKeys)];
      for (const k of args.wordKeys) {
        if (!merged.includes(k) && merged.length < 20) merged.push(k);
      }
      const [updated] = await db
        .update(schema.dailySessions)
        .set({ wordKeys: JSON.stringify(merged), studied: 0, quizDone: 0 })
        .where(eq(schema.dailySessions.date, args.date))
        .returning();
      ctx.invalidateQueries();
      return { session: toSession(updated ?? existing) };
    },
  }),

  markStudied: defineAction({
    description:
      "Marks today's words as studied and schedules each word's first review for tomorrow.",
    request: z.object({ date: dateStr }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const session = await loadSession(ctx, args.date);
      if (!session) throw new Error("今天還沒有單字，先回到今日頁面");
      await db
        .update(schema.dailySessions)
        .set({ studied: 1 })
        .where(eq(schema.dailySessions.date, args.date));
      for (const key of parseKeys(session.wordKeys)) {
        const rows = await db
          .select()
          .from(schema.wordProgress)
          .where(eq(schema.wordProgress.wordKey, key));
        if (!rows[0]) {
          await db.insert(schema.wordProgress).values({
            wordKey: key,
            learnedOn: args.date,
            dueOn: addDays(args.date, 1),
          });
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  recordQuiz: defineAction({
    description:
      "Records quiz attempts and reschedules each word: correct answers stretch the interval (1, 3, 7, 14 days), wrong answers come back tomorrow.",
    request: z.object({
      date: dateStr,
      attempts: z
        .array(
          z.object({
            wordKey,
            qtype: z.string().min(1).max(20),
            correct: z.boolean(),
          }),
        )
        .min(1)
        .max(80),
      score: z.number().int().min(0).max(80),
      total: z.number().int().min(1).max(80),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      for (const a of args.attempts) {
        await db.insert(schema.quizAttempts).values({
          date: args.date,
          wordKey: a.wordKey,
          qtype: a.qtype,
          correct: a.correct ? 1 : 0,
        });
      }
      // Scheduling follows each word's final result in this quiz.
      const finalByWord = new Map<string, boolean>();
      const counts = new Map<string, { correct: number; wrong: number }>();
      for (const a of args.attempts) {
        finalByWord.set(a.wordKey, a.correct);
        const c = counts.get(a.wordKey) ?? { correct: 0, wrong: 0 };
        if (a.correct) c.correct += 1;
        else c.wrong += 1;
        counts.set(a.wordKey, c);
      }
      for (const [key, finalCorrect] of finalByWord) {
        const c = counts.get(key) ?? { correct: 0, wrong: 0 };
        const rows = await db
          .select()
          .from(schema.wordProgress)
          .where(eq(schema.wordProgress.wordKey, key));
        const existing = rows[0];
        if (!existing) {
          await db.insert(schema.wordProgress).values({
            wordKey: key,
            learnedOn: args.date,
            lastReviewedOn: args.date,
            correctCount: c.correct,
            wrongCount: c.wrong,
            stage: 0,
            dueOn: addDays(args.date, 1),
            mastered: 0,
          });
          continue;
        }
        let stage = existing.stage;
        let dueOn: string;
        let mastered = existing.mastered;
        if (existing.learnedOn === args.date) {
          // Same-day quiz right after studying: first real review is tomorrow.
          dueOn = addDays(args.date, 1);
        } else if (existing.lastReviewedOn === args.date && finalCorrect) {
          // Retaking today's quiz does not stretch the interval twice.
          dueOn = existing.dueOn ?? addDays(args.date, 1);
        } else if (finalCorrect) {
          stage = Math.min(stage + 1, 6);
          dueOn = addDays(args.date, INTERVAL_BY_STAGE[stage] ?? 60);
          if (stage >= 4) mastered = 1;
        } else {
          stage = Math.max(0, stage - 1);
          dueOn = addDays(args.date, 1);
          mastered = 0;
        }
        await db
          .update(schema.wordProgress)
          .set({
            lastReviewedOn: args.date,
            correctCount: existing.correctCount + c.correct,
            wrongCount: existing.wrongCount + c.wrong,
            stage,
            dueOn,
            mastered,
            updatedAt: new Date(),
          })
          .where(eq(schema.wordProgress.wordKey, key));
      }
      const session = await loadSession(ctx, args.date);
      if (session) {
        await db
          .update(schema.dailySessions)
          .set({ quizDone: 1, quizScore: args.score, quizTotal: args.total })
          .where(eq(schema.dailySessions.date, args.date));
      } else {
        await db.insert(schema.dailySessions).values({
          date: args.date,
          wordKeys: "[]",
          quizDone: 1,
          quizScore: args.score,
          quizTotal: args.total,
        });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  markPractice: defineAction({
    description: "Marks today's shadowing or speaking practice as done.",
    request: z.object({
      date: dateStr,
      kind: z.enum(["shadowing", "speaking"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const session = await loadSession(ctx, args.date);
      const patch =
        args.kind === "shadowing" ? { shadowingDone: 1 } : { speakingDone: 1 };
      if (session) {
        await db
          .update(schema.dailySessions)
          .set(patch)
          .where(eq(schema.dailySessions.date, args.date));
      } else {
        await db.insert(schema.dailySessions).values({
          date: args.date,
          wordKeys: "[]",
          ...patch,
        });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addCustomWord: defineAction({
    description:
      "Adds a user-entered word to today's list and schedules it into the review cycle.",
    request: z.object({
      date: dateStr,
      word: z.string().trim().min(1).max(60),
      zh: z.string().trim().min(1).max(80),
      pos: z.string().trim().max(20).default(""),
      example: z.string().trim().max(200).default(""),
      exampleZh: z.string().trim().max(200).default(""),
    }),
    response: z.object({ id: z.number(), wordKey: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [created] = await db
        .insert(schema.customWords)
        .values({
          word: args.word,
          zh: args.zh,
          pos: args.pos,
          example: args.example,
          exampleZh: args.exampleZh,
        })
        .returning();
      if (!created) throw new Error("新增單字失敗，請再試一次");
      const key = `custom:${created.id}`;
      await db.insert(schema.wordProgress).values({
        wordKey: key,
        learnedOn: args.date,
        dueOn: addDays(args.date, 1),
      });
      const session = await loadSession(ctx, args.date);
      if (session) {
        const keys = parseKeys(session.wordKeys);
        if (!keys.includes(key)) {
          keys.push(key);
          await db
            .update(schema.dailySessions)
            .set({ wordKeys: JSON.stringify(keys) })
            .where(eq(schema.dailySessions.date, args.date));
        }
      } else {
        await db.insert(schema.dailySessions).values({
          date: args.date,
          wordKeys: JSON.stringify([key]),
        });
      }
      ctx.invalidateQueries();
      return { id: created.id, wordKey: key };
    },
  }),

  deleteCustomWord: defineAction({
    description: "Deletes a user-entered word and its progress.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.customWords).where(eq(schema.customWords.id, args.id));
      await db
        .delete(schema.wordProgress)
        .where(eq(schema.wordProgress.wordKey, `custom:${args.id}`));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setMastered: defineAction({
    description: "Manually marks a word as mastered or sends it back into review tomorrow.",
    request: z.object({
      date: dateStr,
      wordKey,
      mastered: z.boolean(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.wordProgress)
        .where(eq(schema.wordProgress.wordKey, args.wordKey));
      if (!rows[0]) {
        await db.insert(schema.wordProgress).values({
          wordKey: args.wordKey,
          learnedOn: args.date,
          dueOn: args.mastered ? null : addDays(args.date, 1),
          mastered: args.mastered ? 1 : 0,
        });
      } else {
        await db
          .update(schema.wordProgress)
          .set({
            mastered: args.mastered ? 1 : 0,
            dueOn: args.mastered ? rows[0].dueOn : addDays(args.date, 1),
            updatedAt: new Date(),
          })
          .where(eq(schema.wordProgress.wordKey, args.wordKey));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  resetAll: defineAction({
    description: "Deletes all learning progress, sessions, quiz history, and custom words (settings are kept).",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.wordProgress);
      await db.delete(schema.dailySessions);
      await db.delete(schema.quizAttempts);
      await db.delete(schema.customWords);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
