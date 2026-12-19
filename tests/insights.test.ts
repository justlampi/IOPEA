import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { settingsSchema } from "../lib/validation.ts";
import { freshEntry, defaultSettings } from "../lib/model.ts";
import { words, countWords, distinctive } from "../lib/word-stats.ts";
import { retrieve } from "../lib/retrieval.ts";

test("word statistics count the original writing once and rank against actual baselines", () => {
  const entry = {
    ...freshEntry(),
    title: "Cycling",
    rawText: "The the THE the the cycling Cycling cycling.",
  };
  const stats = countWords([entry]);
  assert.equal(stats.total, 8);
  assert.equal(stats.rows[0].word, "the");
  const english = JSON.parse(
    readFileSync("public/frequencies/en.json", "utf8"),
  ).words;
  assert.equal(distinctive(stats, english)[0].word, "cycling");
  const german = JSON.parse(
    readFileSync("public/frequencies/de.json", "utf8"),
  ).words;
  assert.ok(german.und > german.fahrrad);
  assert.deepEqual(words("Fußball läuft! It’s 9:00"), [
    "fußball",
    "läuft",
    "it's",
  ]);
  assert.deepEqual(distinctive(stats, {}), []);
  assert.deepEqual(distinctive(countWords([]), english), []);
});
test("retrieval returns verbatim evidence and excludes hidden or unavailable notes", () => {
  const n = {
    ...freshEntry(),
    title: "Machine learning",
    rawText: "Yesterday I started a machine learning course.",
  };
  const evidence = retrieve(
    [
      n,
      { ...n, deletedAt: n.createdAt },
      { ...n, completed: true },
      { ...n, habitHidden: true },
    ],
    "What did I write about machine learning?",
  );
  assert.equal(evidence.length, 1);
  assert.equal(evidence[0].quote, n.rawText);
  assert.deepEqual(retrieve([n], "Where did I write about sailing?"), []);
});
test("existing settings remain valid and palette and layout survive validation", () => {
  assert.equal(settingsSchema.parse(defaultSettings).clean38, undefined);
  const s = {
    ...defaultSettings,
    clean38: true,
    listColumns: 4,
    cleanPalette: "Custom",
    customPalette: Array(5).fill("#222222"),
  };
  assert.deepEqual(settingsSchema.parse(s).customPalette, s.customPalette);
  assert.ok(!settingsSchema.safeParse({ ...s, listColumns: 6 }).success);
});
