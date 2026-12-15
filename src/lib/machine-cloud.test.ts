import { describe, expect, it, vi } from "vitest";

import { machineAddressLine, readMachineState, startMachine, stopMachine } from "./machine-cloud";

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const deps = (fetchImpl: typeof fetch) => ({ fetchImpl });

describe("this computer as a cloud", () => {
  it("reads the state, and keeps only what it says", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ running: true, address: "http://10.0.0.4:18899", name: "Sai laptop", key: "should-not-be-here" }));
    expect(await readMachineState(deps(fetchImpl as unknown as typeof fetch))).toEqual({ running: true, address: "http://10.0.0.4:18899", name: "Sai laptop" });
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("/api/machine");
    expect(fetchImpl.mock.calls[0]?.[1]).toMatchObject({ method: "GET", cache: "no-store" });
  });

  it("says off when nothing runs, whatever else came with it", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ running: false, address: "http://10.0.0.4:1" }));
    expect(await readMachineState(deps(fetchImpl as unknown as typeof fetch))).toEqual({ running: false });
  });

  it("starts it and hands the key back once, naming the computer when the person named it", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ address: "http://10.0.0.4:18899", key: "k-123456789012345678", name: "Old laptop" }));
    const started = await startMachine({ name: "  Old laptop " }, deps(fetchImpl as unknown as typeof fetch));
    expect(started).toEqual({ address: "http://10.0.0.4:18899", key: "k-123456789012345678", name: "Old laptop" });
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toEqual({ name: "Old laptop" });
  });

  it("sends no name at all when the box is empty, so the computer keeps its own", async () => {
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ address: "http://10.0.0.4:18899", key: "k", name: "this computer" }));
    await startMachine({ name: "   " }, deps(fetchImpl as unknown as typeof fetch));
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toEqual({});
  });

  it("refuses to pretend it started when the answer has no address or no key", async () => {
    const noKey = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ address: "http://10.0.0.4:18899", name: "x" }));
    await expect(startMachine({}, deps(noKey as unknown as typeof fetch))).rejects.toThrow("nothing was started");
    const noAddress = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ key: "k", name: "x" }));
    await expect(startMachine({}, deps(noAddress as unknown as typeof fetch))).rejects.toThrow("nothing was started");
  });

  it("repeats the server's own words when it refuses, and stops without asking anything else", async () => {
    const refused = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ error: "only the person at this computer can run it as a cloud" }, 403));
    await expect(startMachine({}, deps(refused as unknown as typeof fetch))).rejects.toThrow("only the person at this computer");
    const stopped = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => reply({ running: false }));
    await stopMachine(deps(stopped as unknown as typeof fetch));
    expect(stopped.mock.calls[0]?.[0]).toBe("/api/machine/stop");
  });

  it("shows an address a person can read and type, and leaves anything it does not know alone", () => {
    expect(machineAddressLine("http://192.168.1.24:18899")).toBe("192.168.1.24:18899");
    expect(machineAddressLine("http://192.168.1.24:80")).toBe("192.168.1.24");
    expect(machineAddressLine("  http://old-laptop.local:18899  ")).toBe("old-laptop.local:18899");
    expect(machineAddressLine("not an address")).toBe("not an address");
  });
});
