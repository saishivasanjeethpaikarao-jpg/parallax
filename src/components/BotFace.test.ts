import { describe, expect, it } from "vitest";

import {
  BOT_FACE_PRESETS, BotFace, FACE_COLOURS, FACE_EYES, FACE_MOUTHS, FACE_SHAPES, faceSpecFor, presetById, type BotFaceSpec,
} from "./BotFace.tsx";

const render = (spec: BotFaceSpec, size = 24) => {
  const element = BotFace({ spec, size });
  return JSON.stringify(element);
};

describe("bot faces", () => {
  it("ships eight presets, each a whole spec with a name", () => {
    expect(BOT_FACE_PRESETS).toHaveLength(8);
    for (const preset of BOT_FACE_PRESETS) {
      expect(preset.id).toMatch(/^[a-z]+$/u);
      expect(preset.name.length).toBeGreaterThan(0);
      expect(FACE_SHAPES).toContain(preset.spec.shape);
      expect(FACE_EYES).toContain(preset.spec.eyes);
      expect(FACE_MOUTHS).toContain(preset.spec.mouth);
      expect(Object.values(FACE_COLOURS)).toContain(preset.spec.colour);
    }
    expect(new Set(BOT_FACE_PRESETS.map((preset) => preset.id)).size).toBe(8);
    expect(new Set(BOT_FACE_PRESETS.map((preset) => preset.spec.shape)).size).toBe(8);
  });

  it("draws every preset differently, so two bots never look the same at 24 pixels", () => {
    const drawn = BOT_FACE_PRESETS.map((preset) => render(preset.spec));
    expect(new Set(drawn).size).toBe(BOT_FACE_PRESETS.length);
  });

  it("keeps a face visible on either surface, including one the same colour as the surface", () => {
    const ink: BotFaceSpec = { shape: "circle", colour: "#12232B", eyes: "dots", mouth: "smile" };
    const paper: BotFaceSpec = { shape: "circle", colour: "#F4F1EA", eyes: "dots", mouth: "smile" };
    const onPaper = render(paper);
    const onInk = render(ink);
    expect(onPaper).toContain("#12232B");
    expect(onInk).toContain("#F4F1EA");
    expect(onPaper).not.toContain('fill="#F4F1EA"');
    expect(onInk).not.toContain('fill="#12232B"');
  });

  it("gives a bot a face from its id, the same one every time, and lets a stored face win", () => {
    const first = faceSpecFor("bot-abc");
    expect(faceSpecFor("bot-abc")).toEqual(first);
    // a preset gives the silhouette; the colour, eyes and mouth are the bot's own, so two bots on the same silhouette
    // are not the same character. Every part is still one the builder offers.
    expect(BOT_FACE_PRESETS.map((preset) => preset.spec.shape)).toContain(first.shape);
    expect(Object.values(FACE_COLOURS)).toContain(first.colour);
    expect(FACE_EYES).toContain(first.eyes);
    expect(FACE_MOUTHS).toContain(first.mouth);
    const stored: BotFaceSpec = { shape: "robot", colour: FACE_COLOURS.slate, eyes: "square", mouth: "bar" };
    expect(faceSpecFor("bot-abc", stored)).toEqual(stored);
    const ids = Array.from({ length: 40 }, (_, index) => `bot-${index}`);
    expect(new Set(ids.map((id) => faceSpecFor(id).shape)).size).toBeGreaterThan(4);
    // the point of the second hash: a list of bots is not a list of twins
    expect(new Set(ids.map((id) => JSON.stringify(faceSpecFor(id)))).size).toBeGreaterThan(20);
  });

  it("finds a preset by id and says nothing for an id it does not have", () => {
    expect(presetById("pip")?.name).toBe("Pip");
    expect(presetById("nobody")).toBeUndefined();
    expect(presetById(null)).toBeUndefined();
  });
});
