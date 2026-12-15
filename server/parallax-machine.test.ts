import { afterEach, describe, expect, it } from "vitest";

import { connectToCloud } from "../src/lib/cloud-connect.ts";
import { BOTS_PATH, CONNECT_PATH, createParallaxMachine, HELLO_PATH, machineAddress, newMachineKey, startParallaxMachine } from "./parallax-machine.ts";

const bots = [{ id: "a", name: "Juno", awake: true }, { id: "b", name: "Quill", awake: false }];
const running: (() => Promise<void>)[] = [];
afterEach(async () => { while (running.length) await running.pop()!(); });

async function machine(overrides: { key?: string; list?: () => { id: string; name: string; awake?: boolean }[] } = {}) {
  const started = await startParallaxMachine({ name: "old laptop", version: "0.2.46", key: overrides.key ?? "k-test", bots: () => overrides.list?.() ?? bots, port: 0, host: "127.0.0.1" });
  running.push(started.close);
  return started;
}
const call = (started: { port: number }, path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${started.port}${path}`, init);

describe("the machine's three routes", () => {
  it("says who it is with no key at all, and how many bots run there", async () => {
    const started = await machine();
    const hello = await call(started, HELLO_PATH);
    expect(hello.status).toBe(200);
    expect(await hello.json()).toEqual({ name: "old laptop", version: "0.2.46", bots: 2, awake: true });
    expect(hello.headers.get("cache-control")).toBe("no-store");
  });

  it("takes the key once and gives back a session token, never the key", async () => {
    const started = await machine();
    const connected = await call(started, CONNECT_PATH, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: "k-test" }) });
    expect(connected.status).toBe(200);
    const body = await connected.json() as { token?: string };
    expect(typeof body.token).toBe("string");
    expect(JSON.stringify(body)).not.toContain("k-test");
    expect(started.machine.sessions()).toBe(1);
  });

  it("refuses a wrong key, and refuses the key itself as a bearer", async () => {
    const started = await machine();
    expect((await call(started, CONNECT_PATH, { method: "POST", body: JSON.stringify({ key: "wrong" }) })).status).toBe(401);
    expect((await call(started, BOTS_PATH, { headers: { authorization: "Bearer k-test" } })).status).toBe(401);
    expect((await call(started, BOTS_PATH)).status).toBe(401);
  });

  it("lists what runs there for a session, and nothing for anybody else", async () => {
    const started = await machine();
    const { token } = await (await call(started, CONNECT_PATH, { method: "POST", body: JSON.stringify({ key: "k-test" }) })).json() as { token: string };
    const listed = await call(started, BOTS_PATH, { headers: { authorization: `Bearer ${token}` } });
    expect(await listed.json()).toEqual({ bots: [{ id: "a", name: "Juno", awake: true }, { id: "b", name: "Quill", awake: false }] });
  });

  it("answers nothing else, and never sends a key in a reply", async () => {
    const started = await machine();
    const missing = await call(started, "/admin");
    expect(missing.status).toBe(404);
    const hello = await (await call(started, HELLO_PATH)).text();
    expect(hello).not.toContain("k-test");
  });

  it("drops the oldest session past its cap instead of growing without limit", async () => {
    const started = await startParallaxMachine({ name: "m", key: "k", bots: () => bots, maxSessions: 2, port: 0, host: "127.0.0.1" });
    running.push(started.close);
    const tokens: string[] = [];
    for (let i = 0; i < 3; i += 1) tokens.push((await (await call(started, CONNECT_PATH, { method: "POST", body: JSON.stringify({ key: "k" }) })).json() as { token: string }).token);
    expect(started.machine.sessions()).toBe(2);
    expect((await call(started, BOTS_PATH, { headers: { authorization: `Bearer ${tokens[0]}` } })).status).toBe(401);
    expect((await call(started, BOTS_PATH, { headers: { authorization: `Bearer ${tokens[2]}` } })).status).toBe(200);
  });

  it("works with the desktop's own connect flow, end to end, with nothing else involved", async () => {
    const started = await machine({ list: () => [{ id: "a", name: "Juno" }] });
    const outcome = await connectToCloud({ origin: `http://127.0.0.1:${started.port}`, key: "k-test" });
    expect(outcome.ok).toBe(true);
    expect(outcome.steps.map((step) => [step.id, step.ok])).toEqual([["reachable", true], ["key", true], ["bot", true]]);
    expect(outcome.steps[0]!.detail).toBe("old laptop, version 0.2.46");
    expect(outcome.steps[2]!.detail).toBe("Juno");
  });

  it("tells the desktop plainly when the key is wrong, and when no bot runs there", async () => {
    const started = await machine();
    const refused = await connectToCloud({ origin: `http://127.0.0.1:${started.port}`, key: "nope" });
    // the check's own words start with a capital because the sheet shows them as UI text (src/locales/hard-coded-case.test.ts)
    expect(refused.steps.at(-1)).toEqual({ id: "key", ok: false, detail: "The key was not accepted: it said: that key is not this machine's" });
    const empty = await machine({ list: () => [] });
    const none = await connectToCloud({ origin: `http://127.0.0.1:${empty.port}`, key: "k-test" });
    expect(none.ok).toBe(false);
    expect(none.steps.at(-1)?.id).toBe("bot");
  });

  it("prints an address a person can type, and a key with no spaces in it", async () => {
    expect(machineAddress(18799, { lo: [{ address: "127.0.0.1", family: "IPv4", internal: true } as never] })).toBe("http://127.0.0.1:18799");
    expect(machineAddress(18799, { en0: [{ address: "192.168.1.20", family: "IPv4", internal: false } as never] })).toBe("http://192.168.1.20:18799");
    const key = newMachineKey();
    expect(key).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(newMachineKey()).not.toBe(key);
  });

  it("keeps its own key when one is given, and makes one when none is", () => {
    const given = createParallaxMachine({ name: "m", key: "chosen", bots: () => bots });
    expect(given.key).toBe("chosen");
    const made = createParallaxMachine({ name: "m", bots: () => bots });
    expect(made.key).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });
});
