import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { addDays, localDay, nextReview, summarizeStudyDays } from "../lib/study.ts";

const owner = "04a7c340-fa66-4f1f-bb86-ba5329e045e2";
const other = "ef07ddbf-9dc9-4856-a736-45bb7bb095ec";
const migration = await readFile(new URL("../supabase/migrations/20261206000000_wordroom.sql", import.meta.url), "utf8");
const importMigration = await readFile(new URL("../supabase/migrations/20261206010000_import_vocabulary.sql", import.meta.url), "utf8");
const streakMigration = await readFile(new URL("../supabase/migrations/20261208010000_study_streak.sql", import.meta.url), "utf8");

async function setup(t, includeStreak = true) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${owner}', 'owner@example.test', now()), ('${other}', 'other@example.test', now());
    ${migration}
    ${importMigration}
    ${includeStreak ? streakMigration : ""}
  `);
  return db;
}

async function asUser(db, user) {
  await db.exec("reset role; set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
}

async function call(db, sql, params) {
  return (await db.query(sql, params)).rows[0];
}

async function seed(db) {
  await asUser(db, owner);
  const { id: deck } = await call(db, "insert into decks (title) values ('Everyday English') returning id");
  const { id: card, due_on: today } = await call(db, `insert into cards (deck_id, english, vietnamese, example)
    values ($1, 'hello', 'xin chào', 'Hello, everyone!') returning id, due_on::text`, [deck]);
  return { deck, card, today };
}

test("Vietnam calendar and demo schedule handle rollover and the five intervals", () => {
  assert.equal(localDay(new Date("2026-12-06T16:59:59Z")), "2026-12-06");
  assert.equal(localDay(new Date("2026-12-06T17:00:00Z")), "2026-12-07");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(nextReview(5, "remembered", "2026-12-06"), { stage: 5, due_on: "2027-01-05" });
});

test("demo streak deduplicates days and retains the record after a missed day", () => {
  const days = ["2026-12-30", "2027-01-01", "2026-12-31", "2027-01-01"];
  assert.deepEqual(summarizeStudyDays(days, "2027-01-02"), {
    current: 3, longest: 3, recent: ["2026-12-30", "2026-12-31", "2027-01-01"],
  });
  assert.deepEqual(summarizeStudyDays([...days, "2027-01-10"], "2027-01-10"), {
    current: 1, longest: 3, recent: ["2027-01-10"],
  });
  assert.equal(summarizeStudyDays(days, "2027-01-03").current, 0);
});

test("streak backfills local review dates, records successful grades, and survives deck deletion", async (t) => {
  const db = await setup(t, false);
  const { deck, card, today } = await seed(db);
  const twoDaysAgo = addDays(today, -2);
  const yesterday = addDays(today, -1);
  await db.exec("reset role");
  await db.query(`insert into reviews (card_id, user_id, prior_version, rating, due_on, reviewed_at)
    values ($1, $2, 10, 'remembered', $3, $4), ($1, $2, 11, 'remembered', $3, $5),
      ($1, $2, 12, 'hard', $3, $5)`, [
    card, owner, today, `${twoDaysAgo}T23:59:59+07:00`, `${yesterday}T00:00:00+07:00`,
  ]);
  await db.exec(streakMigration);
  await asUser(db, owner);
  const streak = async () => (await call(db, "select study_snapshot() -> 'streak' as value")).value;
  assert.deepEqual(await streak(), { current: 2, longest: 2, recent: [twoDaysAgo, yesterday] });
  assert.equal((await call(db, "select grade_card($1, 0, 'remembered') as applied", [card])).applied, true);
  assert.equal((await call(db, "select grade_card($1, 0, 'remembered') as applied", [card])).applied, false);
  await db.query("delete from decks where id = $1", [deck]);
  assert.deepEqual(await streak(), { current: 3, longest: 3, recent: [twoDaysAgo, yesterday, today] });
  await assert.rejects(db.query("insert into study_days values ($1, $2)", [owner, today]), { code: "42501" });
  await asUser(db, other);
  assert.deepEqual(await streak(), { current: 0, longest: 0, recent: [] });
});

test("vocabulary import is atomic, owner-only, retry-safe, ordered, and immediately due", async (t) => {
  const db = await setup(t);
  const deck = "57ad898f-397e-4850-9c72-b44473ca7607";
  const rows = [
    { english: " hello ", vietnamese: "xin chào", example: "Hello, everyone!" },
    { english: "practice", vietnamese: "luyện tập" },
  ];
  const sql = "select import_vocabulary($1, $2, $3::jsonb) as id";
  await asUser(db, owner);
  await assert.rejects(call(db, sql, [deck, "Import test", JSON.stringify([...rows, { english: "no meaning" }])]), { code: "22023" });
  assert.equal((await call(db, "select study_snapshot() as snapshot")).snapshot.decks.length, 0);
  assert.equal((await call(db, sql, [deck, "Import test", JSON.stringify(rows)])).id, deck);
  assert.equal((await call(db, sql, [deck, "Import test", JSON.stringify(rows)])).id, deck);
  const { snapshot } = await call(db, "select study_snapshot() as snapshot");
  assert.equal(snapshot.decks.length, 1);
  assert.deepEqual(snapshot.cards.map((card) => [card.english, card.vietnamese, card.example, card.due_on]), [
    ["hello", "xin chào", "Hello, everyone!", snapshot.today],
    ["practice", "luyện tập", "", snapshot.today],
  ]);
  await asUser(db, other);
  await assert.rejects(call(db, sql, [deck, "Import test", JSON.stringify(rows)]), { code: "42501" });
  await db.exec("set role anon");
  await assert.rejects(call(db, sql, [deck, "Import test", JSON.stringify(rows)]), { code: "42501" });
});

test("ownership, daily snapshots, atomic reviews, and CRUD", async (t) => {
  const db = await setup(t);
  const { deck, card, today } = await seed(db);
  const { snapshot } = await call(db, "select study_snapshot() as snapshot");
  assert.equal(snapshot.today, today);
  assert.equal(snapshot.cards[0].vietnamese, "xin chào");
  assert.equal(snapshot.reviewed, 0);
  assert.deepEqual(snapshot.settings, { enabled: false, send_at: "19:00" });
  await db.query("update decks set title = 'Daily English' where id = $1", [deck]);
  await db.query("update cards set english = 'hi' where id = $1", [card]);
  assert.equal((await call(db, "select english from cards")).english, "hi");
  await assert.rejects(db.query("update cards set version = 5 where id = $1", [card]), { code: "42501" });

  await asUser(db, other);
  assert.equal((await db.query("select * from cards")).rows.length, 0);
  assert.equal((await db.query("update decks set title = 'Other' where id = $1 returning id", [deck])).rows.length, 0);
  await assert.rejects(db.query("insert into cards (deck_id, english, vietnamese) values ($1, 'x', 'y')", [deck]), { code: "23503" });
  assert.equal((await call(db, "select grade_card($1, 0, 'remembered') as applied", [card])).applied, false);
  await assert.rejects(db.query("select claim_reminders()"), { code: "42501" });
  await db.exec("set role anon");
  await assert.rejects(db.query("select study_snapshot()"), { code: "42501" });

  const grades = ["remembered", "remembered", "hard", "remembered", "remembered", "remembered", "remembered", "forgot"];
  let last = { stage: 0, due_on: today };
  for (const [version, grade] of grades.entries()) {
    await db.exec("reset role");
    await db.query("update cards set due_on = $1 where id = $2", [today, card]);
    await asUser(db, owner);
    assert.equal((await call(db, "select grade_card($1, $2, $3) as applied", [card, version, grade])).applied, true);
    assert.equal((await call(db, "select grade_card($1, $2, $3) as applied", [card, version, grade])).applied, false);
    last = nextReview(last.stage, grade, today);
    assert.deepEqual(await call(db, "select stage, due_on::text from cards"), last);
  }
  assert.equal((await call(db, "select study_snapshot() as s")).s.reviewed, grades.length);
  assert.equal((await call(db, "select grade_card($1, $2, 'remembered') as applied", [card, grades.length])).applied, false);
  await db.query("delete from cards where id = $1", [card]);
  await db.query("delete from decks where id = $1", [deck]);
  assert.deepEqual((await call(db, "select study_snapshot() as s")).s.decks, []);
});

test("reminder claims respect the send time, due cards, toggles and retry leases", async (t) => {
  const db = await setup(t);
  const { card, today } = await seed(db);
  const settings = "insert into reminder_settings (user_id, enabled, send_at) values ($1, $2, $3) on conflict (user_id) do update set enabled = excluded.enabled, send_at = excluded.send_at";
  const claim = async () => {
    await db.exec("reset role; set role service_role");
    return (await db.query("select * from claim_reminders()")).rows;
  };
  assert.deepEqual(await claim(), []);
  await asUser(db, owner);
  await db.query(settings, [owner, true, "00:00"]);
  const [delivery] = await claim();
  assert.equal(delivery.due_count, 1);
  assert.equal(delivery.recipient, "owner@example.test");
  assert.equal(delivery.attempt, 1);
  assert.deepEqual(await claim(), []);
  await db.exec("reset role; update reminder_deliveries set retry_at = now() - interval '1 second'");
  await asUser(db, owner);
  await db.query(settings, [owner, false, "00:00"]);
  assert.deepEqual(await claim(), []);
  await asUser(db, owner);
  await db.query(settings, [owner, true, "00:00"]);
  await db.exec("reset role");
  await db.query("update cards set due_on = $1 where id = $2", [addDays(today, 1), card]);
  assert.deepEqual(await claim(), []);
  await db.exec("reset role");
  await db.query("update cards set due_on = $1 where id = $2", [today, card]);
  const [retry] = await claim();
  assert.equal(retry.attempt, 2);
  await db.exec("update reminder_deliveries set status = 'sent', provider_id = 'test-email'");
  assert.deepEqual(await claim(), []);
});
