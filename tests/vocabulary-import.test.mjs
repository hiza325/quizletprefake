import assert from "node:assert/strict";
import { test } from "node:test";
import { importRowIssue, parseVocabulary } from "../lib/vocabulary-import.ts";

test("imports quoted CSV with a BOM, CRLF, commas, and multiline examples in order", () => {
  const rows = parseVocabulary(
    '\ufeffenglish,vietnamese,example\r\nhello,xin chào,"Hello, everyone!"\r\n\r\npractice,luyện tập,"She said ""practice"".\r\nEvery day."',
    "English.CSV",
  );
  assert.deepEqual(rows, [
    { line: 2, english: "hello", vietnamese: "xin chào", example: "Hello, everyone!" },
    { line: 4, english: "practice", vietnamese: "luyện tập", example: 'She said "practice".\nEvery day.' },
  ]);
});

test("supports semicolon CSV, tab-separated files, and English-only lists with editable gaps", () => {
  assert.equal(parseVocabulary("Tiếng Anh;Nghĩa\nlook up;tra cứu", "words.csv")[0].vietnamese, "tra cứu");
  assert.equal(parseVocabulary("english\tvietnamese\nlook up\ttra cứu", "words.tsv")[0].english, "look up");
  assert.equal(parseVocabulary("look up\ttra cứu", "words.txt")[0].vietnamese, "tra cứu");
  const [single, pair] = parseVocabulary("word\nlook up - tra cứu", "words.txt");
  assert.equal(single.english, "word");
  assert.match(importRowIssue(single), /nghĩa tiếng Việt/);
  assert.equal(importRowIssue(pair), "");
});

test("reports malformed records by source line and enforces file-format and row limits", () => {
  assert.throws(() => parseVocabulary('english,vietnamese\nhello,"xin chào', "broken.csv"), /Dòng 2/);
  assert.throws(() => parseVocabulary("hello,xin chào,example,extra", "broken.csv"), /Dòng 1/);
  assert.throws(() => parseVocabulary("\n ", "empty.txt"), /chưa có từ/);
  assert.throws(() => parseVocabulary("word", "word.pdf"), /CSV, TSV hoặc TXT/);
  assert.throws(() => parseVocabulary("word\n".repeat(501), "word.txt"), /500 thẻ/);
  assert.match(importRowIssue({ english: "x".repeat(151), vietnamese: "nghĩa", example: "" }), /150 ký tự/);
});
