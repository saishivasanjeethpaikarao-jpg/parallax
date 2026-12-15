// Bot faces as data, not as pictures: a shape, a colour, a pair of eyes and a mouth. The eight presets ship with the
// app, and a person can make their own from the same four choices, which is why the spec is a record and not an image:
// it stays sharp at any size, and it can be edited later.
//
// The rules that keep a made-up face looking like it belongs: one flat colour and ink, no gradients, no outlines, every
// shape drawn on the same 100-unit grid with the head centred at 50,52 and the features in the upper half, and one
// silhouette feature per shape so the face still reads at 24 pixels in a sidebar.
import type { JSX } from "react";

export type FaceShape = "circle" | "ellipse" | "ghost" | "robot" | "sprout" | "pebble" | "cloud" | "scallop";
export type FaceEyes = "dots" | "shut" | "square" | "wide";
export type FaceMouth = "smile" | "bar" | "tiny" | "none";

export interface BotFaceSpec {
  shape: FaceShape;
  /** One flat fill from FACE_COLOURS. Ink is the eye and mouth paint, never a fill here. */
  colour: string;
  eyes: FaceEyes;
  mouth: FaceMouth;
}

export const FACE_SHAPES: readonly FaceShape[] = ["circle", "ellipse", "ghost", "robot", "sprout", "pebble", "cloud", "scallop"];
export const FACE_EYES: readonly FaceEyes[] = ["dots", "shut", "square", "wide"];
export const FACE_MOUTHS: readonly FaceMouth[] = ["smile", "bar", "tiny", "none"];

/** The palette a face may use. Flat, friendly, and deliberately not the violet every assistant app reaches for. */
export const FACE_COLOURS = {
  teal: "#1B8A8F",
  sand: "#E8B44A",
  sky: "#7FB2D9",
  slate: "#6C7C8C",
  moss: "#5E8C5A",
  clay: "#D2703F",
  rose: "#C96A6A",
  plum: "#8A6A8F",
} as const;
export type FaceColour = keyof typeof FACE_COLOURS;

export const FACE_INK = "#12232B";
export const FACE_SURFACE_LIGHT = "#F4F1EA";
export const FACE_SURFACE_DARK = "#12232B";

export interface BotFacePreset { id: string; name: string; spec: BotFaceSpec }

export const BOT_FACE_PRESETS: readonly BotFacePreset[] = [
  { id: "pip", name: "Pip", spec: { shape: "circle", colour: FACE_COLOURS.teal, eyes: "dots", mouth: "smile" } },
  { id: "nub", name: "Nub", spec: { shape: "ellipse", colour: FACE_COLOURS.sand, eyes: "shut", mouth: "smile" } },
  { id: "wisp", name: "Wisp", spec: { shape: "ghost", colour: FACE_COLOURS.sky, eyes: "dots", mouth: "tiny" } },
  { id: "bolt", name: "Bolt", spec: { shape: "robot", colour: FACE_COLOURS.slate, eyes: "square", mouth: "bar" } },
  { id: "sprout", name: "Sprout", spec: { shape: "sprout", colour: FACE_COLOURS.moss, eyes: "dots", mouth: "smile" } },
  { id: "peb", name: "Peb", spec: { shape: "pebble", colour: FACE_COLOURS.clay, eyes: "wide", mouth: "tiny" } },
  { id: "cloud", name: "Cloud", spec: { shape: "cloud", colour: FACE_COLOURS.sky, eyes: "dots", mouth: "smile" } },
  { id: "puff", name: "Puff", spec: { shape: "scallop", colour: FACE_COLOURS.rose, eyes: "wide", mouth: "smile" } },
];

export const presetById = (id: string | null | undefined): BotFacePreset | undefined => BOT_FACE_PRESETS.find((preset) => preset.id === id);

/** The face a bot shows when nobody chose one: a preset picked from its id, so the same bot keeps the same face on every
 * machine and every restart, and no bot ever falls back to the old cat. */
export function faceSpecFor(botId: string, stored?: BotFaceSpec | null): BotFaceSpec {
  if (stored) return stored;
  let hash = 0;
  for (const char of botId) hash = (hash * 31 + char.codePointAt(0)!) % 1_000_003;
  return BOT_FACE_PRESETS[hash % BOT_FACE_PRESETS.length]!.spec;
}

/** The head, drawn on the 100-unit grid. Every shape keeps its own silhouette feature: leaves, an antenna, a hem, lobes. */
function head(shape: FaceShape, fill: string): JSX.Element {
  switch (shape) {
    case "circle": return <circle cx="50" cy="52" r="30" fill={fill} />;
    case "ellipse": return <ellipse cx="50" cy="54" rx="27" ry="29" fill={fill} />;
    case "ghost": return <path d="M50 20 C68 20 80 33 80 50 L80 62 C80 68 76 72 71 70 C67 68 63 72 59 74 C54 77 49 74 45 72 C40 69 35 73 30 71 C24 69 20 64 20 58 L20 50 C20 33 32 20 50 20 Z" fill={fill} />;
    case "robot": return <g fill={fill}><rect x="24" y="30" width="52" height="48" rx="16" /><rect x="47" y="16" width="6" height="12" rx="3" /><circle cx="50" cy="15" r="6" /></g>;
    case "sprout": return <g fill={fill}><circle cx="50" cy="56" r="28" /><path d="M50 28 C50 18 42 14 34 14 C34 24 41 29 50 28 Z" /><path d="M50 28 C50 18 58 14 66 14 C66 24 59 29 50 28 Z" /></g>;
    case "pebble": return <path d="M50 22 C66 22 78 34 78 50 C78 66 66 78 50 78 C34 78 22 66 22 50 C22 34 34 22 50 22 Z" fill={fill} />;
    case "cloud": return <path d="M30 62 C22 62 18 56 18 50 C18 43 24 38 31 39 C33 30 41 24 50 24 C60 24 68 31 69 40 C77 40 82 46 82 53 C82 59 77 63 70 63 Z" fill={fill} />;
    case "scallop": return <path d="M50 24 C60 16 76 22 76 36 C88 42 88 60 76 66 C74 80 58 86 50 76 C42 86 26 80 24 66 C12 60 12 42 24 36 C24 22 40 16 50 24 Z" fill={fill} />;
  }
}

/** Eyes and mouth, in ink. Kept to four eye shapes and four mouths so a made-up face is still one of a family. */
function features(eyes: FaceEyes, mouth: FaceMouth, shape: FaceShape): JSX.Element {
  const low = shape === "sprout" ? 4 : shape === "robot" ? -2 : 0;
  const eyeY = 50 + low;
  const eyesDrawn = eyes === "dots" ? <g fill={FACE_INK}><circle cx="40" cy={eyeY} r="7.5" /><circle cx="60" cy={eyeY} r="7.5" /></g>
    : eyes === "wide" ? <g fill={FACE_INK}><circle cx="39" cy={eyeY} r="9" /><circle cx="61" cy={eyeY} r="9" /></g>
    : eyes === "square" ? <g fill={FACE_INK}><rect x="34" y={eyeY - 6} width="12" height="12" rx="4" /><rect x="54" y={eyeY - 6} width="12" height="12" rx="4" /></g>
    : <g fill="none" stroke={FACE_INK} strokeWidth="5" strokeLinecap="round"><path d={`M33 ${eyeY} Q40 ${eyeY - 6} 47 ${eyeY}`} /><path d={`M53 ${eyeY} Q60 ${eyeY - 6} 67 ${eyeY}`} /></g>;
  const mouthY = eyeY + 14;
  const mouthDrawn = mouth === "smile" ? <path d={`M45 ${mouthY} Q50 ${mouthY + 5} 55 ${mouthY}`} fill="none" stroke={FACE_INK} strokeWidth="5" strokeLinecap="round" />
    : mouth === "bar" ? <rect x="44" y={mouthY} width="12" height="4" rx="2" fill={FACE_INK} />
    : mouth === "tiny" ? <circle cx="50" cy={mouthY + 1} r="3" fill={FACE_INK} />
    : null;
  return <g>{eyesDrawn}{mouthDrawn}</g>;
}

export interface BotFaceProps {
  spec: BotFaceSpec;
  size: number;
  /** The surface the face sits on: the app's paper or its ink, so a light face stays visible on either. */
  surface?: "light" | "dark";
  /** A rounded tile behind the face, as a bot's avatar in a list draws it. */
  tile?: boolean;
  className?: string;
}

export function BotFace({ spec, size, surface = "light", tile = true, className }: BotFaceProps) {
  const paper = surface === "light";
  const background = paper ? FACE_SURFACE_LIGHT : FACE_SURFACE_DARK;
  // a face whose fill matches the surface would vanish, so it swaps to the other surface's colour
  const fill = spec.colour === background ? (paper ? FACE_SURFACE_DARK : FACE_SURFACE_LIGHT) : spec.colour;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-hidden="true" data-bot-face={spec.shape} className={className}>
      {tile ? <rect width="100" height="100" rx="26" fill={background} /> : null}
      {head(spec.shape, fill)}
      {features(spec.eyes, spec.mouth, spec.shape)}
    </svg>
  );
}
