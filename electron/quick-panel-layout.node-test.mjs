import assert from "node:assert/strict";
import test from "node:test";
import { quickPanelBounds } from "./quick-panel-layout.mjs";

const primary = { x: 0, y: 28, width: 1440, height: 860 };
test("the dock sits at the top of the usable desktop with only the notch-sized native bounds", () => {
  assert.deepEqual(quickPanelBounds(primary, "dock"), { x: 613, y: 28, width: 214, height: 41 });
});
test("the ready card stays shallow and the conversation expands below the same center", () => {
  assert.deepEqual(quickPanelBounds(primary, "ready"), { x: 370, y: 36, width: 700, height: 198 });
  assert.deepEqual(quickPanelBounds(primary, "chat"), { x: 370, y: 36, width: 700, height: 400 });
});
test("a small secondary monitor with negative coordinates keeps the whole panel reachable", () => {
  const small = { x: -320, y: 16, width: 320, height: 240 };
  assert.deepEqual(quickPanelBounds(small, "chat"), { x: -308, y: 24, width: 296, height: 224 });
});
test("rejects unknown modes and broken display data", () => {
  assert.throws(() => quickPanelBounds(primary, "__proto__"), /Unknown/);
  assert.throws(() => quickPanelBounds({ ...primary, height: 0 }, "dock"), /Invalid/);
});
