// The eight characters as they were drawn, not as a generator approximates them: the paths below are copied out of
// the SVG the person supplied, element for element, on a 100 by 100 grid. Nothing here is re-derived, so what the app
// draws is the same drawing that was approved. Each face is a colour silhouette, the 6.5 ink contour over it, a 7.5
// pressed pass along the bottom, two eye dots and the mouth; the sprout and the antenna carry one extra part each.

export interface InkShape { readonly tag: "path" | "circle" | "ellipse"; readonly attrs: Readonly<Record<string, string>> }
export interface InkFace { readonly id: string; readonly name: string; readonly colour: string; readonly shapes: readonly InkShape[] }

export const INK_FACES: readonly InkFace[] = [
  {
    id: "sprout", name: "Sprout", colour: "#0E6E74",
    shapes: [
      { tag: "path", attrs: { "d": "M18 53 C16 36 28 24 48 25 C69 22 85 36 84 55 C87 74 71 84 51 85 C30 87 15 73 18 53Z", "fill": "#0E6E74", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M49 27 C48 18 35 12 27 7 C25 19 34 27 49 30 C53 18 63 9 74 7 C75 21 64 29 49 30", "fill": "#0E6E74", "stroke": "#151A1F", "stroke-width": "5.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M18 53 C16 36 28 24 48 25 C69 22 85 36 84 55 C87 74 71 84 51 85 C30 87 15 73 18 53Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M28 73 Q48 89 72 77", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "cloud", name: "Cloud", colour: "#E8B44A",
    shapes: [
      { tag: "path", attrs: { "d": "M17 62 C9 53 17 39 29 39 C29 24 43 17 53 25 C63 17 76 27 75 39 C91 40 92 57 82 65 C78 78 62 79 53 73 C40 84 24 78 17 62Z", "fill": "#E8B44A", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M17 62 C9 53 17 39 29 39 C29 24 43 17 53 25 C63 17 76 27 75 39 C91 40 92 57 82 65 C78 78 62 79 53 73 C40 84 24 78 17 62Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M27 70 Q52 87 77 70", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "ghost", name: "Ghost", colour: "#7FB2E5",
    shapes: [
      { tag: "path", attrs: { "d": "M22 76 C18 64 21 44 26 30 C31 15 44 10 54 15 C72 18 79 35 80 53 L83 75 C77 83 69 79 64 74 C58 84 49 82 45 75 C36 85 28 83 22 76Z", "fill": "#7FB2E5", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M22 76 C18 64 21 44 26 30 C31 15 44 10 54 15 C72 18 79 35 80 53 L83 75 C77 83 69 79 64 74 C58 84 49 82 45 75 C36 85 28 83 22 76Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M24 73 Q32 85 44 76 Q53 86 64 75 Q75 85 82 73", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "38", "cy": "47", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "47", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 59 Q51 65 57 59", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "antenna", name: "Antenna", colour: "#6B7C8C",
    shapes: [
      { tag: "path", attrs: { "d": "M49 19 L51 10 M48 10 C47 5 53 4 55 8 C57 13 50 16 48 10", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.5", "stroke-linecap": "round" } },
      { tag: "path", attrs: { "d": "M25 29 Q24 22 35 22 L67 23 Q79 23 80 35 L81 65 Q81 80 68 81 L34 82 Q19 82 20 66 L21 38 Q21 31 25 29Z", "fill": "#6B7C8C", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M25 29 Q24 22 35 22 L67 23 Q79 23 80 35 L81 65 Q81 80 68 81 L34 82 Q19 82 20 66 L21 38 Q21 31 25 29Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M24 72 Q49 88 76 72", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "pebble", name: "Pebble", colour: "#5C8A4A",
    shapes: [
      { tag: "path", attrs: { "d": "M15 70 C16 48 24 29 39 23 C52 17 70 23 79 39 C86 51 89 66 84 75 C79 83 64 82 51 82 L28 82 C18 81 13 77 15 70Z", "fill": "#5C8A4A", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M15 70 C16 48 24 29 39 23 C52 17 70 23 79 39 C86 51 89 66 84 75 C79 83 64 82 51 82 L28 82 C18 81 13 77 15 70Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M19 75 Q47 86 82 75", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "flower", name: "Flower", colour: "#D9542B",
    shapes: [
      { tag: "path", attrs: { "d": "M49 15 C60 9 69 18 67 29 C81 21 91 33 82 45 C94 55 87 69 75 69 C76 84 60 89 51 77 C40 89 25 82 28 70 C12 73 8 57 21 49 C11 37 21 23 34 29 C34 17 43 12 49 15Z", "fill": "#D9542B", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M49 15 C60 9 69 18 67 29 C81 21 91 33 82 45 C94 55 87 69 75 69 C76 84 60 89 51 77 C40 89 25 82 28 70 C12 73 8 57 21 49 C11 37 21 23 34 29 C34 17 43 12 49 15Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M23 72 Q48 89 77 72", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "tall", name: "Tall", colour: "#C97B86",
    shapes: [
      { tag: "path", attrs: { "d": "M50 12 C68 12 77 26 78 45 L80 67 C81 83 67 89 51 88 C31 88 20 80 21 63 L23 39 C24 22 34 12 50 12Z", "fill": "#C97B86", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M50 12 C68 12 77 26 78 45 L80 67 C81 83 67 89 51 88 C31 88 20 80 21 63 L23 39 C24 22 34 12 50 12Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M28 77 Q49 93 74 77", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
  {
    id: "ear", name: "Ear", colour: "#E8DCC0",
    shapes: [
      { tag: "path", attrs: { "d": "M20 38 C13 25 20 13 31 14 C41 14 43 22 44 28 C51 23 61 23 67 29 C68 17 76 12 85 17 C95 23 91 36 84 43 C92 57 86 75 74 80 C59 88 37 84 25 78 C12 70 12 52 20 38Z", "fill": "#E8DCC0", "transform": "translate(0.8 -0.4)" } },
      { tag: "path", attrs: { "d": "M20 38 C13 25 20 13 31 14 C41 14 43 22 44 28 C51 23 61 23 67 29 C68 17 76 12 85 17 C95 23 91 36 84 43 C92 57 86 75 74 80 C59 88 37 84 25 78 C12 70 12 52 20 38Z", "fill": "none", "stroke": "#151A1F", "stroke-width": "6.5", "stroke-linejoin": "round" } },
      { tag: "path", attrs: { "d": "M21 72 Q47 89 80 73", "fill": "none", "stroke": "#151A1F", "stroke-width": "7.5", "stroke-linecap": "round" } },
      { tag: "circle", attrs: { "cx": "37", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "circle", attrs: { "cx": "64", "cy": "49", "r": "3.5", "fill": "#151A1F" } },
      { tag: "path", attrs: { "d": "M44 61 Q50 66 56 61", "fill": "none", "stroke": "#151A1F", "stroke-width": "3.8", "stroke-linecap": "round" } },
    ],
  },
];

export const inkFaceById = (id: string | null | undefined): InkFace | undefined => INK_FACES.find((face) => face.id === id);

/** A stable pick from a bot's id, so the same bot keeps the same character on every machine and every restart. */
export function inkFaceForBot(botId: string): InkFace {
  let hash = 0;
  for (const char of botId) hash = (hash * 31 + char.codePointAt(0)!) % 1_000_003;
  return INK_FACES[hash % INK_FACES.length]!;
}
