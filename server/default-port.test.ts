import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { DEFAULT_SERVER_PORT } from "./default-port.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("the server's default port", () => {
  it("is not the original app's port", () => {
    expect(DEFAULT_SERVER_PORT).not.toBe(8799);
  });

  it("is the first port the desktop app tries, so a server started by hand lands where the app looks", () => {
    const desktop = read("electron/desktop-ports.mjs").match(/DESKTOP_PORTS = Object\.freeze\(\[(\d+)/);
    expect(Number(desktop?.[1])).toBe(DEFAULT_SERVER_PORT);
  });

  it("matches the number the desktop side keeps, so the two cannot drift apart", () => {
    const electron = read("electron/environment-switch.mjs").match(/DEFAULT_SERVER_PORT = (\d+)/);
    expect(Number(electron?.[1])).toBe(DEFAULT_SERVER_PORT);
  });

  it("is what a server started with no environment uses", async () => {
    const { harnessPort } = await import("./harness-port.ts");
    expect(harnessPort({})).toBe(DEFAULT_SERVER_PORT);
    expect(harnessPort({ DUSK_PORT: "9100" })).toBe(9100);
  });
});
