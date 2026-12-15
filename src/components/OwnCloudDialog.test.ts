// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadLocale } from "@/lib/i18n";

const store = vi.hoisted(() => ({ dispatch: vi.fn() }));
vi.mock("@/state/store", async (original) => ({
  ...await original<typeof import("@/state/store")>(),
  useStore: () => ({ state: { cloudAdd: { source: "app_settings" } }, dispatch: store.dispatch }),
}));

import { OwnCloudDialog } from "./OwnCloudDialog";

await loadLocale("en");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: Array<{ host: HTMLElement; root: ReturnType<typeof createRoot> }> = [];
afterEach(() => { for (const { host, root } of hosts.splice(0)) { flushSync(() => root.unmount()); host.remove(); } });
beforeEach(() => { store.dispatch.mockClear(); });

const draw = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(OwnCloudDialog)));
  hosts.push({ host, root });
  return host;
};

describe("adding a cloud in a build that sells nothing", () => {
  it("opens the address-and-key sheet, with no price, plan or checkout anywhere in it", () => {
    const host = draw();
    expect(host.querySelector("[data-own-cloud-dialog]")).not.toBeNull();
    expect(host.querySelector("[data-connect-own-cloud]"), "the connect sheet is the whole point").not.toBeNull();
    expect(host.querySelector("[data-connect-own-address]")).not.toBeNull();
    expect(host.querySelector("[data-connect-own-key]")).not.toBeNull();
    const said = (host.textContent ?? "").toLowerCase();
    for (const word of ["plan", "price", "trial", "upgrade", "checkout", "subscribe", "buy"]) expect(said, word).not.toContain(word);
  });

  it("closes with its own button, and with a click on the backdrop", async () => {
    const host = draw();
    await act(async () => { host.querySelector<HTMLButtonElement>("[data-own-cloud-close]")!.click(); });
    expect(store.dispatch).toHaveBeenCalledWith({ type: "closeCloudAdd" });
    store.dispatch.mockClear();
    const scrim = host.querySelector<HTMLElement>(".settings-scrim")!;
    await act(async () => { scrim.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); });
    expect(store.dispatch).toHaveBeenCalledWith({ type: "closeCloudAdd" });
  });

  it("is what the app answers every add-a-cloud with, in this build", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const source = readFileSync(join(process.cwd(), "src/App.tsx"), "utf8");
    expect(source).toContain("{cloudAddOpened.current && (OWN_CLOUD_ONLY ? <OwnCloudDialog /> : <CloudAddDialog />)}");
    const { OWN_CLOUD_ONLY } = await import("@/lib/cloud-plan");
    expect(OWN_CLOUD_ONLY, "this build sells nothing, so the plan sheet is never the answer").toBe(true);
  });
});
