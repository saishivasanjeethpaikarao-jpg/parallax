import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { QUICK_EYES, QUICK_MOODS, QUICK_MOUTHS, eyesOnly, faceOnly, quickDockHtml, quickPanelHtml } from "./quick-panel-html.mjs";

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), "utf8");

test("every eye pair is the app's own drawing, not a redrawn face", () => {
  const faces = read("src/components/inkFaces.ts");
  for (const [id, dots] of Object.entries(QUICK_EYES)) {
    const block = faces.split(/\n  \{\n/).find(part => part.includes(`id: "${id}"`));
    assert.ok(block, `${id} exists in inkFaces.ts`);
    const found = [...block.matchAll(/\{ tag: "circle", attrs: \{ "cx": "(\d+)", "cy": "(\d+)", "r": "3\.5"/g)].map(match => [Number(match[1]), Number(match[2])]);
    assert.deepEqual(dots.map(pair => [...pair]), found, id);
  }
});

test("the mood eyes match the app's mood shapes", () => {
  const face = read("src/components/BotFace.tsx");
  assert.match(face, /<rect x="33" y="46" width="8" height="7" rx="2\.5" \/><rect x="60" y="46" width="8" height="7" rx="2\.5" \/>/);
  assert.match(face, /<circle cx="37" cy="49" r="4\.6" \/><circle cx="64" cy="49" r="4\.6" \/>/);
  assert.match(face, /M33 50 Q37 45 41 50/);
  const eyes = eyesOnly("sprout");
  assert.match(eyes, /<g data-mood="working"><g fill="currentColor"><rect x="33" y="46"/);
  assert.match(eyes, /<g data-mood="waiting"><g fill="currentColor"><circle cx="37" cy="49" r="4\.6"/);
  assert.match(eyes, /<g data-mood="happy">.*M33 50 Q37 45 41 50/);
  assert.match(eyes, /<g data-mood="idle"><g fill="currentColor"><circle cx="37" cy="49" r="3\.5"/);
  assert.deepEqual(QUICK_MOODS, ["idle", "working", "waiting", "happy", "tired", "annoyed", "asleep"]);
  for (const mood of QUICK_MOODS) {
    assert.ok(QUICK_MOUTHS[mood], `${mood} has a mouth`);
    assert.match(eyesOnly("sprout"), new RegExp(`<g data-mood="${mood}">`), `${mood} has eyes`);
    assert.match(faceOnly("sprout"), new RegExp(`<g data-mood="${mood}">.*?<path d="${QUICK_MOUTHS[mood].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`), `${mood} draws its own mouth`);
  }
  assert.equal(/fill="#151a1f"/.test(eyes), false, "eyes take their color from the surface they sit on");
  assert.match(quickDockHtml({}), /svg \[data-mood\]\{display:none\}/, "the stylesheet hides the moods that are not current");
  for (const mood of QUICK_MOODS) assert.match(quickDockHtml({}), new RegExp(`svg\\[data-mood="${mood}"\\] \\[data-mood="${mood}"\\]`), `${mood} can be shown`);
  assert.match(quickPanelHtml({}), /svg \[data-mood\]\{display:none\}/);
  assert.match(quickPanelHtml({}), /id="eyes">.*<path d="M44 61/, "the panel face carries a mouth");
});

test("the dock is one control with no remote resource and no background sheet", () => {
  const html = quickDockHtml({ faceId: "cloud", mood: "waiting" });
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; img-src data:/);
  assert.equal(/https?:\/\//.test(html), false, "nothing loads from the network");
  assert.equal((html.match(/<button/g) ?? []).length, 1);
  assert.match(html, /aria-label="Open Parallax"/);
  assert.match(html, /window\.quickPanel\.open\(\)/);
  assert.match(html, /eyes\.dataset\.mood=view\.mood/, "a published mood moves the dock's eyes");
  assert.match(quickDockHtml({ mood: "working" }), /<svg viewBox="25 40 50 18" data-mood="working"/);
  assert.match(quickDockHtml({ mood: "nonsense" }), /<svg viewBox="25 40 50 18" data-mood="idle"/);
});

test("the panel carries the greeting, receipts, chips, composer and both theme palettes", () => {
  const html = quickPanelHtml({ faceId: "ghost", greeting: "Hi. What can I do for you?", theme: "light" });
  for (const part of ["id=\"answer\"", "id=\"receipts\"", "id=\"chips\"", "id=\"ask\"", "id=\"send\"", "id=\"theme\"", "id=\"close\"", "id=\"dots\""]) {
    assert.ok(html.includes(part), part);
  }
  assert.match(html, /--ground:#f2eee4f7/);
  assert.match(html, /--ground:#151a1ff2/);
  assert.equal(/https?:\/\//.test(html), false);
  assert.equal(/#[0-9a-f]{6}(?:[0-9a-f]{2})?;?.*(?:blue|purple)/i.test(html), false);
});

test("answers and receipts are written as text, never as markup", () => {
  const html = quickPanelHtml({});
  assert.match(html, /answer\.textContent=/);
  assert.match(html, /node\.textContent=text/);
  assert.equal(/innerHTML/.test(html), false);
  assert.equal(/insertAdjacentHTML/.test(html), false);
});

test("the panel asks for the short card until an answer makes it a conversation", () => {
  const html = quickPanelHtml({});
  assert.match(html, /window\.quickPanel\[ready\?"ready":"chat"\]\(\)/);
  assert.equal(/paint\(null\);window\.quickPanel\.chat\(\)/.test(html), false, "the panel does not open tall before an answer");
  assert.match(html, /paint\(null\);/);
});

test("voice and computer controls start disabled until their features exist", () => {
  const html = quickPanelHtml({});
  assert.match(html, /id="mode-voice"[^>]*disabled/);
  assert.match(html, /id="mode-computer"[^>]*disabled/);
  assert.match(html, /id="mode-edit"/);
});
