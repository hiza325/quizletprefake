import assert from "node:assert/strict";
import { test } from "node:test";
import { blankExample, matchesAnswer } from "../lib/fill-blank.ts";

test("hides every whole occurrence of the word or phrase", () => {
  assert.deepEqual(blankExample("CATCH   UP today, then catch up tomorrow.", "catch up"), [
    "", " today, then ", " tomorrow.",
  ]);
  assert.deepEqual(blankExample("The catalogue has one cat.", "cat"), ["The catalogue has one ", "."]);
  assert.deepEqual(blankExample("She said she’ll re‑check it.", "she'll re-check"), ["She said ", " it."]);
  assert.deepEqual(blankExample("We teach C++.", "C++"), ["We teach ", "."]);
});

test("uses the translation prompt when no exact example match is available", () => {
  assert.equal(blankExample("", "cat"), null);
  assert.equal(blankExample("The catalogue is new.", "cat"), null);
  assert.equal(blankExample("They caught up yesterday.", "catch up"), null);
});

test("accepts case, spacing and common punctuation variants but requires the complete answer", () => {
  assert.equal(matchesAnswer("  CATCH  UP ", "catch up"), true);
  assert.equal(matchesAnswer("SHE’LL RE‑CHECK", "she'll re-check"), true);
  assert.equal(matchesAnswer("catch", "catch up"), false);
  assert.equal(matchesAnswer("its", "it's"), false);
});
