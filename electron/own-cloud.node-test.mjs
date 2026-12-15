import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { connectToMachine, createOwnCloudStore, machineOrigin, parseBots, parseHello, parseMachine } from "./own-cloud.mjs";

const KEY = "the-key-the-machine-printed";
const TOKEN = "session-token-from-the-machine";

/** A stand-in for the machine service: the three routes, the key compared, a bearer needed for the bots. */
async function machine({ name = "Sai laptop", bots = [{ id: "bot-1", name: "Echo" }, { id: "bot-2", name: "Nova" }], key = KEY } = {}) {
  const seen = [];
  const server = createServer((request, response) => {
    seen.push(`${request.method} ${request.url}`);
    const send = (status, body) => { const text = JSON.stringify(body); response.writeHead(status, { "content-type": "application/json" }); response.end(text); };
    if (request.method === "GET" && request.url === "/parallax/hello") return send(200, { name, version: "0.2.46", bots: bots.length, awake: true });
    if (request.method === "POST" && request.url === "/parallax/connect") {
      let body = "";
      request.on("data", (chunk) => { body += chunk; });
      request.on("end", () => {
        let offered = null;
        try { offered = JSON.parse(body)?.key ?? null; } catch {}
        if (offered !== key) return send(401, { error: "that key is not this machine's" });
        send(200, { token: TOKEN });
      });
      return;
    }
    if (request.method === "GET" && request.url === "/parallax/bots") {
      if (request.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { error: "a session is needed" });
      return send(200, { bots });
    }
    send(404, { error: "no such route" });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address();
  return { origin: `http://127.0.0.1:${port}`, seen, close: () => new Promise((done) => server.close(done)) };
}

// a reversible stand-in for safeStorage: never plain JSON on disk
const encryption = (on = true) => ({ available: async () => on, encrypt: async (text) => Buffer.from(text).reverse(), decrypt: async (buffer) => Buffer.from(buffer).reverse().toString() });
const store = (extra = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "own-cloud-"));
  const file = join(dir, "own-cloud.bin");
  return { file, store: createOwnCloudStore({ file, encryption: encryption(), now: () => 1_700_000_000_000, ...extra }) };
};

test("an address is a scheme, a host and a port, and nothing else", () => {
  assert.equal(machineOrigin("http://192.168.1.20:18799"), "http://192.168.1.20:18799");
  assert.equal(machineOrigin("http://192.168.1.20:18799/"), "http://192.168.1.20:18799");
  assert.equal(machineOrigin(" https://machine.example.test "), "https://machine.example.test");
  for (const bad of ["", "192.168.1.20:18799", "ftp://host:1", "http://user:pw@host:1", "http://host:1/parallax/hello", "http://host:1?x=1", null, 42]) {
    assert.equal(machineOrigin(bad), null, `${bad} is not an address`);
  }
});

test("a hello and a bot list are checked before anything is believed", () => {
  assert.equal(parseHello(null), null);
  assert.equal(parseHello({ name: "" }), null);
  assert.equal(parseHello({ name: "x", version: 3 }), null);
  assert.deepEqual(parseHello({ name: " Sai laptop ", version: "1.0", bots: 2, awake: true }), { name: "Sai laptop", version: "1.0", bots: 2, awake: true });
  assert.equal(parseBots({ bots: "x" }), null);
  assert.deepEqual(parseBots({ bots: [{ id: "a", name: "Echo" }, { name: "no id" }, { id: "b" }, null] }), [
    { id: "a", name: "Echo", awake: true }, { id: "b", name: "b", awake: true },
  ]);
});

test("a kept connection needs an address, a name and a token, and carries no other field", () => {
  assert.equal(parseMachine({ origin: "http://h:1", name: "x" }), null, "no token, no connection");
  assert.equal(parseMachine({ origin: "not an address", name: "x", token: "t" }), null);
  const kept = parseMachine({ origin: "http://h:1", name: "Laptop", token: "t", connectedAt: 5, lastSeenAt: 6, bots: [{ id: "a", name: "Echo" }], awake: true, secret: "dropped" });
  assert.deepEqual(Object.keys(kept).sort(), ["awake", "bots", "connectedAt", "lastSeenAt", "name", "origin", "token"]);
  assert.equal("secret" in kept, false);
});

test("the three checks run in order against a machine over real HTTP, and a refusal stops the flow", async () => {
  const running = await machine();
  try {
    const outcome = await connectToMachine({ origin: running.origin, key: KEY });
    assert.equal(outcome.ok, true);
    assert.deepEqual(outcome.steps.map((step) => step.id), ["reachable", "key", "bot"]);
    assert.deepEqual(outcome.steps.map((step) => step.ok), [true, true, true]);
    assert.match(outcome.steps[0].detail, /Sai laptop/);
    assert.equal(outcome.name, "Sai laptop");
    assert.equal(outcome.token, TOKEN);
    assert.equal(outcome.bots.length, 2);

    const refused = await connectToMachine({ origin: running.origin, key: "wrong" });
    assert.equal(refused.ok, false);
    assert.deepEqual(refused.steps.map((step) => step.id), ["reachable", "key"]);
    assert.match(refused.steps[1].detail, /that key is not this machine's/, "the machine's own words");
    assert.equal(refused.token, undefined);

    const nobody = await connectToMachine({ origin: "http://127.0.0.1:1", key: KEY });
    assert.deepEqual(nobody.steps.map((step) => step.id), ["reachable"]);
    assert.equal(nobody.steps[0].ok, false);
  } finally { await running.close(); }
});

test("a machine with no bot yet is not a connection", async () => {
  const running = await machine({ bots: [] });
  try {
    const outcome = await connectToMachine({ origin: running.origin, key: KEY });
    assert.equal(outcome.ok, false);
    assert.deepEqual(outcome.steps.map((step) => step.id), ["reachable", "key", "bot"]);
    assert.match(outcome.steps[2].detail, /no bot is running there yet/);
    assert.equal(outcome.token, undefined, "a machine that lists no bot keeps no session");
  } finally { await running.close(); }
});

test("what is kept is the card, never the token, and it survives a restart sealed", async () => {
  const running = await machine();
  const { file, store: kept } = store();
  try {
    const result = await kept.connect({ origin: running.origin, key: KEY });
    assert.equal(result.ok, true);
    assert.equal(result.state.name, "Sai laptop");
    assert.equal("token" in result.state, false, "the page never sees the session token");
    assert.equal("token" in result, false, "and never in the checks either");
    assert.equal(result.state.remembered, true);
    assert.ok(existsSync(file));
    assert.equal(readFileSync(file, "utf8").includes(TOKEN), false, "the token is not on disk in the clear");

    const afterRestart = createOwnCloudStore({ file, encryption: encryption(), now: () => 1_700_000_000_100 });
    const state = await afterRestart.state();
    assert.equal(state.origin, running.origin);
    assert.equal(state.name, "Sai laptop");
    assert.equal("token" in state, false);
    assert.equal(state.connectedAt, 1_700_000_000_000);
  } finally { await running.close(); }
});

test("check asks the machine how it is and remembers when it answered; a silent machine keeps the last time it did", async () => {
  const running = await machine();
  const { store: kept } = store();
  try {
    await kept.connect({ origin: running.origin, key: KEY });
    const ok = await kept.check();
    assert.equal(ok.ok, true);
    assert.equal(ok.state.lastSeenAt, 1_700_000_000_000);
  } finally { await running.close(); }
  const gone = await kept.check();
  assert.equal(gone.ok, false);
  assert.match(gone.said, /could not be reached|did not answer in time|nothing is listening/);
  assert.equal(gone.state.name, "Sai laptop", "the connection is still known, just not answering");
  assert.equal(gone.state.lastSeenAt, 1_700_000_000_000, "the last time it did answer is not overwritten");
});

test("with no keychain the connection is held for this run and says it will not be remembered", async () => {
  const running = await machine();
  const { file, store: kept } = store({ encryption: encryption(false) });
  try {
    const result = await kept.connect({ origin: running.origin, key: KEY });
    assert.equal(result.ok, true);
    assert.equal(result.state.remembered, false);
    assert.equal(existsSync(file), false, "a session token is never written to a plain file");
    assert.equal((await kept.state()).name, "Sai laptop");
  } finally { await running.close(); }
});

test("disconnect forgets the connection and the token with it, and touches nothing on the machine", async () => {
  const running = await machine();
  const { file, store: kept } = store();
  try {
    await kept.connect({ origin: running.origin, key: KEY });
    const seen = running.seen.length;
    const after = await kept.disconnect();
    assert.deepEqual(after, { ok: true, state: null });
    assert.equal(await kept.state(), null);
    assert.equal(existsSync(file), false);
    assert.equal(running.seen.length, seen, "disconnecting sends the machine nothing");
  } finally { await running.close(); }
});

test("a file that is not a connection is dropped rather than half read", async () => {
  const dir = mkdtempSync(join(tmpdir(), "own-cloud-bad-"));
  const file = join(dir, "own-cloud.bin");
  const sealed = await encryption().encrypt(JSON.stringify({ origin: "http://h:1", name: "Laptop" }));
  await (await import("node:fs/promises")).writeFile(file, sealed);
  assert.equal(await createOwnCloudStore({ file, encryption: encryption() }).state(), null);
});
