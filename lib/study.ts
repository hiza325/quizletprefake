export const themes = ["violet", "peach", "mint", "blue"] as const;
export type Theme = (typeof themes)[number];
export type Grade = "forgot" | "hard" | "remembered";
export type DeckInput = { title: string; description: string; theme: Theme };
export type CardInput = { english: string; vietnamese: string; example: string };
export type Deck = DeckInput & { id: string };
export type Card = CardInput & { id: string; deck_id: string; stage: number; version: number; due_on: string };
export type Settings = { enabled: boolean; send_at: string };
export type StudyStreak = { current: number; longest: number; recent: string[] };
export type Snapshot = {
  today: string; decks: Deck[]; cards: Card[]; reviewed: number; settings: Settings;
  streak: StudyStreak; studyDays?: string[];
};

export const defaultSettings: Settings = { enabled: false, send_at: "19:00" };
export const intervals = [1, 3, 7, 14, 30];

export function localDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function addDays(day: string, count: number) {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function summarizeStudyDays(studyDays: string[], today: string): StudyStreak {
  const days = [...new Set(studyDays)].filter((day) => day <= today).sort();
  let longest = 0;
  let run = 0;
  let lastDay: string | undefined;
  for (const day of days) {
    run = lastDay && day === addDays(lastDay, 1) ? run + 1 : 1;
    longest = Math.max(longest, run);
    lastDay = day;
  }
  return {
    current: lastDay && lastDay >= addDays(today, -1) ? run : 0,
    longest,
    recent: days.filter((day) => day >= addDays(today, -6)),
  };
}

export function nextReview(stage: number, grade: Grade, today: string) {
  const nextStage = grade === "forgot" ? 0 : grade === "hard" ? stage : Math.min(stage + 1, 5);
  return { stage: nextStage, due_on: addDays(today, grade === "remembered" ? intervals[nextStage - 1] : 1) };
}

export function dateLabel(day: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "numeric", month: "long",
  }).format(new Date(`${day}T00:00:00.000+07:00`));
}

export function shortDate(day: string) {
  const [, month, date] = day.split("-");
  return `${Number(date)}/${Number(month)}`;
}
