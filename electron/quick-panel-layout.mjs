/** Actual native bounds, not just CSS. There is no giant transparent click-blocking region around the notch. */
const SIZE = Object.freeze({
  dock: Object.freeze({ width: 214, height: 41 }),
  ready: Object.freeze({ width: 700, height: 198 }),
  chat: Object.freeze({ width: 700, height: 400 }),
});

export function quickPanelBounds(workArea, mode) {
  if (!Object.hasOwn(SIZE, mode)) throw new TypeError("Unknown Quick panel mode");
  const { x, y, width, height } = workArea;
  if (![x, y, width, height].every(Number.isFinite) || width < 1 || height < 1) {
    throw new TypeError("Invalid display work area");
  }
  const size = SIZE[mode];
  const sideInset = mode === "dock" ? 0 : Math.min(12, Math.max(0, Math.floor((width - 1) / 2)));
  const topInset = mode === "dock" ? 0 : Math.min(8, Math.max(0, Math.floor((height - 1) / 2)));
  const w = Math.min(size.width, Math.floor(width - 2 * sideInset));
  const h = Math.min(size.height, Math.floor(height - 2 * topInset));
  return { x: Math.floor(x + (width - w) / 2), y: Math.floor(y + topInset), width: w, height: h };
}
