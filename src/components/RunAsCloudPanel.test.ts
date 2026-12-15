// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadLocale } from "@/lib/i18n";
import type { MachineState, MachineStarted } from "@/lib/machine-cloud";
import { RunAsCloudPanel } from "./RunAsCloudPanel";

await loadLocale("en");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: Array<{ host: HTMLElement; root: ReturnType<typeof createRoot> }> = [];
afterEach(() => { for (const { host, root } of hosts.splice(0)) { flushSync(() => root.unmount()); host.remove(); } });

function draw({ read, start, stop }: {
  read?: () => Promise<MachineState>;
  start?: () => Promise<MachineStarted>;
  stop?: () => Promise<void>;
} = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(RunAsCloudPanel, {
    read: read ?? (async () => ({ running: false as const })),
    start: start ?? (async (_options?: { name?: string }) => ({ address: "http://192.168.1.24:18899", key: "k-abcdefghijklmnop", name: "Sai laptop" })),
    stop: stop ?? (async () => {}),
  })));
  hosts.push({ host, root });
  return host;
}
const settle = async (done: () => boolean) => { for (let i = 0; i < 100 && !done(); i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); }); };
const press = (host: HTMLElement, selector: string) => act(async () => { host.querySelector<HTMLButtonElement>(selector)!.click(); });

describe("run this computer as your cloud", () => {
  it("says what it is for when nothing is running, and starts when the person asks", async () => {
    const start = vi.fn(async () => ({ address: "http://192.168.1.24:18899", key: "k-abcdefghijklmnop", name: "Sai laptop" }));
    const host = draw({ start });
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-start]")));
    expect(host.textContent).toContain("Another computer can use this one");
    expect(host.querySelector("[data-run-as-cloud-key]")).toBeNull();
    await press(host, "[data-run-as-cloud-start]");
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-key]")));
    expect(start).toHaveBeenCalledTimes(1);
    expect(host.querySelector("[data-run-as-cloud-address]")?.textContent).toBe("192.168.1.24:18899");
    expect(host.querySelector("[data-run-as-cloud-key]")?.textContent).toBe("k-abcdefghijklmnop");
    expect(host.textContent).toContain("Type these on the other computer");
    expect(host.querySelector("[data-run-as-cloud-stop]")).not.toBeNull();
  });

  it("shows the address but never the key when it was already running before this panel opened", async () => {
    const host = draw({ read: async () => ({ running: true, address: "http://10.0.0.4:18899", name: "Sai laptop" }) });
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-stop]")));
    expect(host.textContent).toContain("This computer is your cloud right now.");
    expect(host.querySelector("[data-run-as-cloud-key]"), "the key is shown once, when it is started").toBeNull();
    expect(host.textContent).toContain("It answers at 10.0.0.4:18899.");
  });

  it("stops it, and puts the start action back with the key gone", async () => {
    const stop = vi.fn(async () => {});
    const host = draw({ stop });
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-start]")));
    await press(host, "[data-run-as-cloud-start]");
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-key]")));
    await press(host, "[data-run-as-cloud-stop]");
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-start]")));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(host.querySelector("[data-run-as-cloud-key]")).toBeNull();
    expect(host.textContent).toContain("Another computer can use this one");
  });

  it("says what went wrong in the server's own words, and does not pretend it started", async () => {
    const host = draw({ start: async () => { throw new Error("only the person at this computer can run it as a cloud"); } });
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-start]")));
    await press(host, "[data-run-as-cloud-start]");
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-error]")));
    expect(host.querySelector("[data-run-as-cloud-error]")?.textContent).toBe("only the person at this computer can run it as a cloud");
    expect(host.querySelector("[data-run-as-cloud-key]")).toBeNull();
    expect(host.querySelector("[data-run-as-cloud-start]")).not.toBeNull();
  });

  it("treats a state read that fails as simply not running, so the action is still there", async () => {
    const host = draw({ read: async () => { throw new Error("offline"); } });
    await settle(() => Boolean(host.querySelector("[data-run-as-cloud-start]")));
    expect(host.querySelector("[data-run-as-cloud-error]")).toBeNull();
  });
});
