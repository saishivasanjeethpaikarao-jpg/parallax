// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OwnCloudView } from "@/lib/own-cloud";
import { OwnCloudMachineCard, type OwnCloudMachineCardProps } from "./OwnCloudMachineCard";

// The words are the app's own catalog in the running app; here the key and its values stand in for them, so this file
// tests the card and not the English. (The catalog cannot be loaded in this environment: its import graph reaches the
// server's SQLite module, which this Node version will not bundle for a DOM test.)
vi.mock("@/lib/i18n", () => ({
  t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(" ")}` : key),
  activeLocale: () => "en",
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: Array<{ host: HTMLElement; root: ReturnType<typeof createRoot> }> = [];
afterEach(() => { for (const { host, root } of hosts.splice(0)) { flushSync(() => root.unmount()); host.remove(); } });

const machine = (extra: Partial<OwnCloudView> = {}): OwnCloudView => ({
  origin: "http://192.168.1.20:18799", name: "Sai laptop", connectedAt: 1_700_000_000_000, lastSeenAt: 1_700_000_000_000,
  bots: [{ id: "bot-1", name: "Echo", awake: true }, { id: "bot-2", name: "Nova", awake: false }], awake: true, remembered: true, ...extra,
});

const draw = (view: OwnCloudView, props: Partial<OwnCloudMachineCardProps> = {}) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(OwnCloudMachineCard, { machine: view, now: 1_700_000_060_000, ...props })));
  hosts.push({ host, root });
  return host;
};
const press = (host: HTMLElement, selector: string) => act(async () => { host.querySelector<HTMLButtonElement>(selector)!.click(); });
const settle = async (done: () => boolean) => { for (let i = 0; i < 100 && !done(); i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); }); };

describe("the card for a connected machine", () => {
  it("says whose machine it is, where it answers, what runs there and when it last did", () => {
    const host = draw(machine());
    expect(host.querySelector("[data-own-cloud-name]")?.textContent).toBe("Sai laptop");
    expect(host.querySelector("[data-own-cloud-address]")?.textContent).toBe("http://192.168.1.20:18799");
    expect(host.textContent).toContain("Echo, Nova");
    // 60 seconds before the render: the card says "just now" for anything under a minute and a half
    expect(host.textContent).toContain("cloudOwn.machineLastSeen remote.time.justNow");
    expect(host.textContent).toContain("cloudOwn.disconnectHint");
  });

  it("keeps the long list short and says so when nothing is running there", () => {
    const many = draw(machine({ bots: Array.from({ length: 5 }, (_, n) => ({ id: `bot-${n}`, name: `Bot ${n}`, awake: false })) }));
    expect(many.textContent).toContain("Bot 0, Bot 1, Bot 2 +2");
    hosts.splice(0).forEach(({ host, root }) => { flushSync(() => root.unmount()); host.remove(); });
    const none = draw(machine({ bots: [] }));
    expect(none.textContent).toContain("cloudOwn.machineNoBots");
  });

  it("says plainly when the connection will not outlive this run", () => {
    const host = draw(machine({ remembered: false }));
    expect(host.textContent).toContain("cloudOwn.machineNotRemembered");
  });

  it("asks the machine how it is, and shows why when it does not answer", async () => {
    const check = vi.fn(async () => ({ ok: false, said: "it could not be reached", state: machine() }));
    const host = draw(machine(), { check });
    await press(host, "[data-own-cloud-check]");
    await settle(() => Boolean(host.querySelector("[data-own-cloud-said]")));
    expect(check).toHaveBeenCalledTimes(1);
    expect(host.querySelector("[data-own-cloud-said]")?.textContent).toContain("it could not be reached");
    expect(host.querySelector("[data-own-cloud-name]")?.textContent).toBe("Sai laptop");
  });

  it("takes the machine's fresher word for when it last answered", async () => {
    const check = vi.fn(async () => ({ ok: true, said: "", state: machine({ lastSeenAt: 1_700_000_060_000 }) }));
    const host = draw(machine(), { check });
    await press(host, "[data-own-cloud-check]");
    await settle(() => host.textContent?.includes("just now") === true);
    expect(host.textContent).toContain("cloudOwn.machineLastSeen remote.time.justNow");
  });

  it("disconnects on its own button and nothing else", async () => {
    const disconnect = vi.fn(async () => null);
    const check = vi.fn(async () => ({ ok: true, said: "", state: null }));
    const host = draw(machine(), { disconnect, check });
    await press(host, "[data-own-cloud-disconnect]");
    await settle(() => disconnect.mock.calls.length > 0);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(check).not.toHaveBeenCalled();
  });
});
