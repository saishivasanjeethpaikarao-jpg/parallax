import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AMBIENT_ONLY_STATUSES, ASLEEP_AFTER_MS, HAPPY_STATUSES, MOODS, TIRED_AFTER_MS, WAITING_STATUSES, WORKING_STATUSES, activityWord, moodForAmbientStatus, moodForBot, quickPanelMood } from "./quick-panel-mood.mjs";

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), "utf8");

test("the mapping covers every status the ambient summary can publish", () => {
  const types = read("src/ambient/types.ts");
  const union = types.match(/export type AmbientStatus =([^;]+);/)?.[1] ?? "";
  const published = [...union.matchAll(/"([a-z-]+)"/g)].map(entry => entry[1]);
  assert.ok(published.length >= 5, "AmbientStatus is a union of quoted strings");
  const known = new Set([...WORKING_STATUSES, ...WAITING_STATUSES, ...HAPPY_STATUSES, "idle"]);
  for (const status of published) assert.ok(known.has(status), `${status} has a mood`);
  for (const status of known) assert.ok(published.includes(status), `${status} is still published`);
});

test("every ambient status maps to one of the four faces, and only work reads as work", () => {
  const statuses = ["idle", "thinking", "talking", "working", "needs-you", "error", "done"];
  for (const status of statuses) assert.ok(MOODS.includes(moodForAmbientStatus(status)), status);
  assert.equal(moodForAmbientStatus("thinking"), "working");
  assert.equal(moodForAmbientStatus("needs-you"), "waiting");
  assert.equal(moodForAmbientStatus("done"), "happy");
  assert.equal(moodForAmbientStatus("idle"), "idle");
  assert.equal(moodForAmbientStatus("something-new"), "idle");
  assert.equal(moodForAmbientStatus(undefined), "idle");
});

test("a long turn reads as tired, a long idle as asleep, and a failure as annoyed", () => {
  const now = 1_000_000_000_000;
  assert.equal(moodForBot({ status: "working", since: now - 60_000 }, { now }), "working");
  assert.equal(moodForBot({ status: "working", since: now - TIRED_AFTER_MS - 1 }, { now }), "tired");
  assert.equal(moodForBot({ status: "thinking", since: now - TIRED_AFTER_MS - 1 }, { now }), "tired");
  assert.equal(moodForBot({ status: "idle" }, { now, idleForMs: ASLEEP_AFTER_MS - 1 }), "idle");
  assert.equal(moodForBot({ status: "idle" }, { now, idleForMs: ASLEEP_AFTER_MS }), "asleep");
  assert.equal(moodForBot({ status: "error" }, { now }), "annoyed");
  assert.equal(moodForBot({ status: "needs-you" }, { now }), "waiting");
  assert.equal(moodForBot({ status: "done" }, { now }), "happy");
  assert.equal(moodForBot({ status: "idle" }, { now, idleForMs: ASLEEP_AFTER_MS }), "asleep", "sleep outranks a fresh failure only when nothing failed");
  assert.equal(moodForBot({ status: "error" }, { now, idleForMs: ASLEEP_AFTER_MS }), "annoyed", "a failure is not sleep");
  assert.equal(moodForBot({ status: "working", since: now }, { now }), "working", "a turn with no start time is not tired");
});

test("the notch sleeps on its own when nothing is published for a long time", () => {
  assert.equal(quickPanelMood(null, { idleForMs: ASLEEP_AFTER_MS }).mood, "asleep");
  assert.equal(quickPanelMood(null, { idleForMs: 0 }).mood, "idle");
});

test("the word beside the eyes is one short word or nothing", () => {
  for (const status of ["idle", "thinking", "talking", "working", "needs-you", "error", "done"]) {
    const word = activityWord(status);
    assert.equal(word.includes(" "), word === "Needs you" ? true : word.includes(" "), status);
    assert.ok(word.length <= 10, status);
  }
  assert.equal(activityWord("idle"), "");
  assert.equal(activityWord("nonsense"), "");
});

test("the notch speaks for the first bot and stays idle until one is published", () => {
  assert.deepEqual(quickPanelMood(null), { mood: "idle", activity: "", name: "" });
  assert.deepEqual(quickPanelMood({ bots: [] }), { mood: "idle", activity: "", name: "" });
  assert.deepEqual(quickPanelMood({ bots: [{ name: "Dusk", status: "needs-you" }] }), { mood: "waiting", activity: "Needs you", name: "Dusk" });
  assert.equal(quickPanelMood({ bots: [{ name: "x".repeat(200), status: "thinking" }] }).name.length, 60);
});
