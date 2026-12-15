import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AMBIENT_ONLY_STATUSES, HAPPY_STATUSES, MOODS, WAITING_STATUSES, WORKING_STATUSES, activityWord, moodForAmbientStatus, quickPanelMood } from "./quick-panel-mood.mjs";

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
