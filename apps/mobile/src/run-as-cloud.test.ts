import { describe, expect, it, vi } from "vitest";

import { createRunAsCloud, RUN_AS_CLOUD_LINES, type RunAsCloudPlugin } from "./run-as-cloud";

const fake = (overrides: Partial<RunAsCloudPlugin> = {}) => {
  let running: { address: string; key: string; name: string } | null = null;
  const native: RunAsCloudPlugin = {
    state: async () => running ? { running: true, address: running.address, name: running.name, batteryExempt: true } : { running: false },
    start: async (options) => { running = { address: "http://192.168.1.24:18799", key: "k-abcdefghijklmnop", name: options?.name?.trim() || "this phone" }; return { ...running, batteryExempt: true }; },
    stop: async () => { running = null; },
    askBatteryExemption: async () => ({ granted: true }),
    openBatterySettings: async () => {},
    ...overrides,
  };
  return native;
};

describe("running the phone as a cloud", () => {
  it("starts the service and hands the key back once, with what the phone is called", async () => {
    const bridge = createRunAsCloud({ native: fake(), available: () => true });
    expect(await bridge.state()).toEqual({ running: false });
    const started = await bridge.start({ name: "  Old phone " });
    expect(started).toEqual({ address: "http://192.168.1.24:18799", key: "k-abcdefghijklmnop", name: "Old phone", batteryExempt: true });
    expect(await bridge.state()).toEqual({ running: true, address: "http://192.168.1.24:18799", name: "Old phone", batteryExempt: true });
    await bridge.stop();
    expect(await bridge.state()).toEqual({ running: false });
  });

  it("sends no name when the box is empty, so the phone keeps its own", async () => {
    const start = vi.fn(async () => ({ address: "http://10.0.0.9:18799", key: "k", name: "this phone", batteryExempt: true }));
    const bridge = createRunAsCloud({ native: fake({ start }), available: () => true });
    await bridge.start({ name: "   " });
    expect(start).toHaveBeenCalledWith({});
  });

  it("hands the phone's own bots to the service, and nothing at all when it has none", async () => {
    const start = vi.fn(async () => ({ address: "http://10.0.0.9:18799", key: "k", name: "this phone", batteryExempt: true }));
    const bridge = createRunAsCloud({ native: fake({ start }), available: () => true });
    await bridge.start({ bots: [{ id: "echo", name: "Echo" }] });
    expect(start).toHaveBeenCalledWith({ bots: [{ id: "echo", name: "Echo" }] });
    await bridge.start({ bots: [] });
    expect(start).toHaveBeenLastCalledWith({});
  });

  it("refuses to pretend it started when the service answers without an address or a key", async () => {
    const noKey = createRunAsCloud({ native: fake({ start: async () => ({ address: "http://10.0.0.9:1", name: "x", batteryExempt: true } as never) }), available: () => true });
    await expect(noKey.start()).rejects.toThrow("nothing was started");
    const noAddress = createRunAsCloud({ native: fake({ start: async () => ({ key: "k", name: "x", batteryExempt: true } as never) }), available: () => true });
    await expect(noAddress.start()).rejects.toThrow("nothing was started");
  });

  it("offers nothing at all in a build with no phone service", async () => {
    const bridge = createRunAsCloud({ native: fake(), available: () => false });
    expect(bridge.available()).toBe(false);
    expect(await bridge.state()).toEqual({ running: false });
    await expect(bridge.start()).rejects.toThrow("no phone service");
    await bridge.stop();
    expect(await bridge.allowBattery()).toEqual({ granted: false });
  });

  it("says plainly that the phone should stay on charge, and never mentions buying anything", async () => {
    const { t } = await import("@/lib/i18n");
    await (await import("@/lib/i18n")).loadLocale("en");
    const said = Object.values(RUN_AS_CLOUD_LINES).map((key) => t(key)).join(" ").toLowerCase();
    expect(said).toContain("on charge");
    expect(said).toContain("pause");
    for (const word of ["plan", "price", "trial", "upgrade", "subscribe", "checkout", "buy"]) expect(said, word).not.toContain(word);
  });
});
