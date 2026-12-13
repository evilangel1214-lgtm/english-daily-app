import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  dailyCount: integer("daily_count").notNull().default(10),
  theme: text("theme").notNull().default("all"),
  ratePct: integer("rate_pct").notNull().default(90),
  // Difficulty preference for new words: auto | basic | intermediate | advanced
  levelPref: text("level_pref").notNull().default("auto"),
});

export const wordProgress = sqliteTable("word_progress", {
  wordKey: text("word_key").primaryKey(),
  learnedOn: text("learned_on").notNull(),
  lastReviewedOn: text("last_reviewed_on"),
  correctCount: integer("correct_count").notNull().default(0),
  wrongCount: integer("wrong_count").notNull().default(0),
  stage: integer("stage").notNull().default(0),
  dueOn: text("due_on"),
  mastered: integer("mastered").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const dailySessions = sqliteTable("daily_sessions", {
  date: text("date").primaryKey(),
  wordKeys: text("word_keys").notNull(),
  studied: integer("studied").notNull().default(0),
  quizDone: integer("quiz_done").notNull().default(0),
  quizScore: integer("quiz_score"),
  quizTotal: integer("quiz_total"),
  shadowingDone: integer("shadowing_done").notNull().default(0),
  speakingDone: integer("speaking_done").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const quizAttempts = sqliteTable("quiz_attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  wordKey: text("word_key").notNull(),
  qtype: text("qtype").notNull(),
  correct: integer("correct").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const customWords = sqliteTable("custom_words", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  word: text("word").notNull(),
  zh: text("zh").notNull(),
  pos: text("pos").notNull().default(""),
  example: text("example").notNull().default(""),
  exampleZh: text("example_zh").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
