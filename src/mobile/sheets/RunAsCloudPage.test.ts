// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadLocale } from "@/lib/i18n";
import type { RunAsCloudBridge, RunAsCloudState } from "../../../apps/mobile/src/run-as-cloud";
import { RunAsCloudPage } from "./RunAsCloudPage";

await loadLocale("en");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: Array<{ host: HTMLElement; root: ReturnType<typeof createRoot> }> = [];
afterEach(() => { for (const { host, root } of hosts.splice(0)) { flushSync(() => root.unmount()); host.remove(); } });

const bridge = (overrides: Partial<RunAsCloudBridge> = {}): RunAsCloudBridge => ({
  available: () => true,
  state: async () => ({ running: false }),
  start: async () => ({ address: "http://192.168.1.24:18799", key: "k-abcdefghijklmnop", name: "this phone", batteryExempt: true }),
  stop: async () => {},
  allowBattery: async () => ({ granted: true }),
  ...overrides,
});

const draw = (cloud: RunAsCloudBridge) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(RunAsCloudPage, { onClose: () => {}, bridge: cloud })));
  hosts.push({ host, root });
  return host;
};
const settle = async (done: () => boolean) => { for (let i = 0; i < 100 && !done(); i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); }); };
const toggle = (host: HTMLElement) => act(async () => { host.querySelector<HTMLButtonElement>("[data-run-as-cloud-switch]")!.click(); });

describe("the phone's run-as-your-cloud page", () => {
  it("starts the phone as a cloud and shows the address and the key once", async () => {
    const host = draw(bridge());
    await settle(() => host.querySelector<HTMLButtonElement>("[data-run-as-cloud-switch]")?.disabled === false);
    await toggle(host);
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-key]")));
    expect(host.querySelector("[data-run-as-cloud-address]")?.textContent).toBe("http://192.168.1.24:18799");
    expect(host.querySelector("[data-run-as-cloud-key]")?.textContent).toBe("k-abcdefghijklmnop");
    expect(host.querySelector("[data-run-as-cloud-switch]")?.getAttribute("aria-checked")).toBe("true");
  });

  it("says the phone should stay on charge, whether it is running or not", async () => {
    const host = draw(bridge());
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-charge]")));
    expect(host.querySelector("[data-run-as-cloud-charge]")?.textContent).toContain("on charge");
    expect(host.querySelector("[data-run-as-cloud-charge]")?.textContent).toContain("pause");
  });

  it("asks Android to stop pausing it, and takes the line away once it agrees", async () => {
    let exempt = false;
    const allowBattery = vi.fn(async () => { exempt = true; return { granted: true }; });
    const host = draw(bridge({
      state: async (): Promise<RunAsCloudState> => ({ running: true, address: "http://10.0.0.9:18799", name: "this phone", batteryExempt: exempt }),
      allowBattery,
    }));
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-allow]")));
    await act(async () => { host.querySelector<HTMLButtonElement>("[data-run-as-cloud-allow]")!.click(); });
    await settle(() => !host.querySelector("[data-run-as-cloud-allow]"));
    expect(allowBattery).toHaveBeenCalledOnce();
    expect(host.querySelector("[data-run-as-cloud-battery]")).toBeNull();
  });

  it("stops it, and the key goes with it", async () => {
    const stop = vi.fn(async () => {});
    const host = draw(bridge({ stop }));
    await settle(() => host.querySelector<HTMLButtonElement>("[data-run-as-cloud-switch]")?.disabled === false);
    await toggle(host);
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-key]")));
    await toggle(host);
    await settle(() => !host.querySelector("[data-run-as-cloud-key]"));
    expect(stop).toHaveBeenCalledOnce();
    expect(host.querySelector("[data-run-as-cloud-switch]")?.getAttribute("aria-checked")).toBe("false");
  });

  it("shows a refusal in the service's own words and leaves the switch off", async () => {
    const host = draw(bridge({ start: async () => { throw new Error("the phone could not start the service"); } }));
    await settle(() => host.querySelector<HTMLButtonElement>("[data-run-as-cloud-switch]")?.disabled === false);
    await toggle(host);
    await settle(() => Boolean(host.querySelector("[role=alert]")));
    expect(host.querySelector("[role=alert]")?.textContent).toBe("the phone could not start the service");
    expect(host.querySelector("[data-run-as-cloud-switch]")?.getAttribute("aria-checked")).toBe("false");
    expect(host.querySelector("[data-run-as-cloud-key]")).toBeNull();
  });
});
