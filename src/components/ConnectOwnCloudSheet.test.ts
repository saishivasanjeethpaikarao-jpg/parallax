// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OwnCloudResult } from "@/lib/own-cloud";
import { loadLocale } from "@/lib/i18n";
import { ConnectOwnCloudSheet, type ConnectOwnCloudSheetProps } from "./ConnectOwnCloudSheet";

await loadLocale("en");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: Array<{ host: HTMLElement; root: ReturnType<typeof createRoot> }> = [];
afterEach(() => { for (const { host, root } of hosts.splice(0)) { flushSync(() => root.unmount()); host.remove(); } });

const draw = (outcome: OwnCloudResult, onConnected = vi.fn()) => {
  const connect = vi.fn<NonNullable<ConnectOwnCloudSheetProps["connect"]>>(async () => outcome);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement<ConnectOwnCloudSheetProps>(ConnectOwnCloudSheet, { connect, onConnected })));
  hosts.push({ host, root });
  return { host, connect, onConnected };
};
const type = (host: HTMLElement, selector: string, value: string) => act(async () => {
  const field = host.querySelector<HTMLInputElement>(selector)!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
});
const press = (host: HTMLElement) => act(async () => { host.querySelector<HTMLButtonElement>("[data-connect-own-go]")!.click(); });
const settle = async (done: () => boolean) => { for (let i = 0; i < 100 && !done(); i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); }); };

describe("connecting to a machine of your own", () => {
  it("takes the address and the key, shows the three checks, and says the machine's name once they all pass", async () => {
    const { host, connect, onConnected } = draw({
      ok: true, name: "Sai laptop", state: null,
      steps: [
        { id: "reachable", ok: true, detail: "Sai laptop" },
        { id: "key", ok: true, detail: "the key was accepted" },
        { id: "bot", ok: true, detail: "Echo, Nova" },
      ],
    });
    await type(host, "[data-connect-own-address]", "192.168.1.20:18799");
    await type(host, "[data-connect-own-key]", "k-123456789012345678");
    await press(host);
    await settle(() => Boolean(host.querySelector("[data-connect-own-done]")));
    expect(connect).toHaveBeenCalledWith({ origin: "http://192.168.1.20:18799", key: "k-123456789012345678" });
    expect([...host.querySelectorAll("[data-connect-own-step]")].map((one) => one.getAttribute("data-connect-own-step"))).toEqual(["reachable", "key", "bot"]);
    expect(host.textContent).toContain("Echo, Nova");
    // the session token is kept in main: what the page hears is the machine's name, never the token
    expect(onConnected).toHaveBeenCalledWith({ origin: "http://192.168.1.20:18799", name: "Sai laptop" });
  });

  it("takes one code carrying both, without touching the two boxes", async () => {
    const { host, connect } = draw({ ok: true, name: "Old laptop", state: null, steps: [{ id: "reachable", ok: true, detail: "Old laptop" }] });
    await type(host, "[data-connect-own-code]", "https://old-laptop.example:18899#k-abcdefghijklmnop");
    await press(host);
    await settle(() => Boolean(host.querySelector("[data-connect-own-done]")));
    expect(connect).toHaveBeenCalledWith({ origin: "https://old-laptop.example:18899", key: "k-abcdefghijklmnop" });
  });

  it("shows a refusal in the machine's own words and keeps the way back open", async () => {
    const { host, onConnected } = draw({
      ok: false, state: null,
      steps: [
        { id: "reachable", ok: true, detail: "Sai laptop" },
        { id: "key", ok: false, detail: "that key is not this machine's" },
      ],
    });
    await type(host, "[data-connect-own-address]", "192.168.1.20:18799");
    await type(host, "[data-connect-own-key]", "wrong");
    await press(host);
    await settle(() => Boolean(host.querySelector("[data-connect-own-steps]")));
    expect(host.textContent).toContain("that key is not this machine's");
    expect(host.querySelector("[data-connect-own-done]")).toBeNull();
    expect(onConnected).not.toHaveBeenCalled();
    expect(host.querySelector<HTMLButtonElement>("[data-connect-own-go]")?.disabled).toBe(false);
  });

  it("says what is missing before it calls anybody", async () => {
    const { host, connect } = draw({ ok: true, state: null, steps: [] });
    await press(host);
    await settle(() => Boolean(host.querySelector("[data-connect-own-error]")));
    expect(connect).not.toHaveBeenCalled();
    expect(host.querySelector("[data-connect-own-error]")?.textContent).toContain("Paste the code");
    await type(host, "[data-connect-own-address]", "192.168.1.20:18799");
    await press(host);
    await settle(() => host.querySelector("[data-connect-own-error]")?.textContent?.includes("no key") === true);
    expect(connect).not.toHaveBeenCalled();
  });

  it("never calls a connect that stopped short a success", async () => {
    const { host, onConnected } = draw({ ok: false, name: "Sai laptop", state: null, steps: [{ id: "reachable", ok: true, detail: "Sai laptop" }, { id: "key", ok: false, detail: "the key was not accepted" }] });
    await type(host, "[data-connect-own-code]", "192.168.1.20:18799 k-123456789012345678");
    await press(host);
    await settle(() => Boolean(host.querySelector("[data-connect-own-steps]")));
    expect(onConnected).not.toHaveBeenCalled();
  });
});
