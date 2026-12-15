// The machine service the app runs itself: one at a time, the key kept in memory only, and stopping really stops it.
import { afterEach, describe, expect, it } from "vitest";

import { connectToCloud } from "../src/lib/cloud-connect.ts";
import { createMachineHost, type MachineHost } from "./machine-host.ts";

const hosts: MachineHost[] = [];
afterEach(async () => { await Promise.all(hosts.splice(0).map((host) => host.stop())); });

const hostWith = (bots = [{ id: "echo", name: "Echo", awake: true }]) => {
  const host = createMachineHost({ bots: () => bots, version: "9.9.9", defaultName: "Sai laptop" });
  hosts.push(host);
  return host;
};

describe("the machine service the app runs", () => {
  it("starts on a free port, names the computer, and answers a desktop's three checks", async () => {
    const host = hostWith();
    expect(host.state()).toEqual({ running: false });
    const started = await host.start();
    expect(started.name).toBe("Sai laptop");
    expect(started.address).toMatch(/^http:\/\/[^/]+:\d+$/);
    expect(started.key).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(host.state()).toEqual({ running: true, address: started.address, name: "Sai laptop" });
    const outcome = await connectToCloud({ origin: started.address, key: started.key });
    expect(outcome.ok).toBe(true);
    expect(outcome.steps.map((step) => [step.id, step.ok])).toEqual([["reachable", true], ["key", true], ["bot", true]]);
    expect(outcome.steps[2]?.detail).toBe("Echo");
  });

  it("gives the same address and key while it runs, rather than starting a second one", async () => {
    const host = hostWith();
    const first = await host.start();
    const again = await host.start();
    expect(again).toEqual(first);
    const twice = await Promise.all([host.start(), host.start()]);
    expect(twice[0]?.address).toBe(first.address);
    expect(twice[1]?.key).toBe(first.key);
  });

  it("stops for real: the address stops answering, and the next start is a new key", async () => {
    const host = hostWith();
    const first = await host.start();
    await host.stop();
    expect(host.state()).toEqual({ running: false });
    await expect(connectToCloud({ origin: first.address, key: first.key }, { timeoutMs: 800 })).resolves.toMatchObject({ ok: false });
    const second = await host.start();
    expect(second.key).not.toBe(first.key);
  });

  it("names the computer what the person typed, trimmed, and keeps its own name when the box is empty", async () => {
    const host = hostWith();
    expect((await host.start({ name: "  Old laptop " })).name).toBe("Old laptop");
    await host.stop();
    expect((await host.start({ name: "   " })).name).toBe("Sai laptop");
  });
});
