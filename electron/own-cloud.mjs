// The machine of the person's own that this desktop is connected to: its name, its address, what runs there, and when
// it was last seen. This is what the "Your cloud" card shows after a connection, and what Disconnect removes.
//
// The session token the machine handed back is a secret, and it stays here: sealed with the OS keychain, never sent to
// the page, and dropped the moment the connection is. The page gets the card, not the way back into the machine.
//
// The three checks live here rather than in the page for a reason the machine's own design sets: the machine answers no
// browser at all, with no CORS grant, so a page's fetch to it is refused before it reaches the service. Main has no such
// rule and is where a request to somebody's machine belongs.
import { readFile, rm, writeFile } from "node:fs/promises";

export const MACHINE_NAME = 80;
export const MACHINE_ORIGIN = 300;
export const MACHINE_TOKEN = 200;
export const MACHINE_BOTS = 40;
export const MACHINE_BOT_NAME = 80;
export const MACHINE_TIMEOUT_MS = 8_000;

const record = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value, max) => (typeof value === "string" && value.trim() && value.length <= max && !/\p{Cc}/u.test(value) ? value.trim() : null);

/** `http://host:port` and nothing else: no path, no query, no credentials, no other scheme. */
export function machineOrigin(value) {
  const raw = text(value, MACHINE_ORIGIN);
  if (!raw) return null;
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname || url.username || url.password || url.search) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;
  return `${url.protocol}//${url.host}`;
}

/** What a machine answers on its hello route, checked: something that does not look like this is not a Parallax machine. */
export function parseHello(body) {
  if (!record(body)) return null;
  const name = text(body.name, MACHINE_NAME);
  if (!name) return null;
  if (body.version !== undefined && typeof body.version !== "string") return null;
  if (body.bots !== undefined && !Number.isFinite(body.bots)) return null;
  if (body.awake !== undefined && typeof body.awake !== "boolean") return null;
  return { name, ...(typeof body.version === "string" ? { version: body.version } : {}), bots: Number(body.bots) || 0, awake: body.awake === true };
}

/** The bots a machine lists, checked and clipped: one without an id is dropped, never partly kept. */
export function parseBots(body) {
  if (!record(body) || !Array.isArray(body.bots)) return null;
  const bots = [];
  for (const bot of body.bots) {
    if (bots.length >= MACHINE_BOTS) break;
    if (!record(bot)) continue;
    const id = text(bot.id, MACHINE_TOKEN);
    if (!id) continue;
    bots.push({ id, name: text(bot.name, MACHINE_BOT_NAME) ?? id, awake: bot.awake !== false });
  }
  return bots;
}

/** What is kept, checked: a record with no address, name or token is not a connection and is dropped whole. */
export function parseMachine(value) {
  if (!record(value)) return null;
  const origin = machineOrigin(value.origin);
  const name = text(value.name, MACHINE_NAME);
  const token = text(value.token, MACHINE_TOKEN);
  if (!origin || !name || !token) return null;
  const connectedAt = Number.isSafeInteger(value.connectedAt) && value.connectedAt > 0 ? value.connectedAt : 0;
  const lastSeenAt = Number.isSafeInteger(value.lastSeenAt) && value.lastSeenAt > 0 ? value.lastSeenAt : 0;
  const bots = Array.isArray(value.bots) ? value.bots.flatMap((bot) => (record(bot) && text(bot.id, MACHINE_TOKEN)
    ? [{ id: text(bot.id, MACHINE_TOKEN), name: text(bot.name, MACHINE_BOT_NAME) ?? text(bot.id, MACHINE_TOKEN), awake: bot.awake !== false }]
    : [])).slice(0, MACHINE_BOTS) : [];
  return { origin, name, token, connectedAt, lastSeenAt, bots, awake: value.awake === true };
}

const why = (error) => {
  const cause = error instanceof Error && error.cause instanceof Error ? `${error.cause.message} ${error.cause.code ?? ""}` : "";
  const message = `${error instanceof Error ? error.message : String(error)} ${cause}`;
  return /timed out|timeout|aborted/i.test(message) ? "it did not answer in time"
    : /ENOTFOUND|getaddrinfo|EAI_AGAIN/i.test(message) ? "that address does not resolve"
      : /ECONNREFUSED/i.test(message) ? "nothing is listening on that address"
        : /certificate|CERT_|self.signed/i.test(message) ? "its certificate is not one this computer trusts"
          : "it could not be reached";
};

/**
 * The three checks, in the order the machine's own design sets: it answers, it takes the key, and a bot is running
 * there. Each step stops the next, and each carries the machine's own words so a refusal reads as what it said.
 */
export async function connectToMachine(target, { fetch: request = fetch, timeoutMs = MACHINE_TIMEOUT_MS } = {}) {
  const origin = machineOrigin(target?.origin);
  const key = text(target?.key, MACHINE_TOKEN);
  if (!origin || !key) return { ok: false, steps: [{ id: "reachable", ok: false, detail: "That is not an address and a key. Use the ones the machine printed." }] };
  const steps = [];

  let hello;
  try {
    const response = await request(`${origin}/parallax/hello`, { redirect: "error", signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
    if (!response.ok) {
      steps.push({ id: "reachable", ok: false, detail: `It answered, but not as a Parallax machine (${response.status})` });
      return { ok: false, steps };
    }
    const body = await response.json().catch(() => null);
    hello = parseHello(body);
    if (!hello) {
      steps.push({ id: "reachable", ok: false, detail: "Something answered there, but not a Parallax machine" });
      return { ok: false, steps };
    }
    steps.push({ id: "reachable", ok: true, detail: `${hello.name}${hello.version ? `, version ${hello.version}` : ""}` });
  } catch (error) {
    steps.push({ id: "reachable", ok: false, detail: why(error) });
    return { ok: false, steps };
  }

  let token;
  try {
    const response = await request(`${origin}/parallax/connect`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
      headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ key }),
    });
    const body = await response.json().catch(() => null);
    const offered = record(body) ? text(body.token, MACHINE_TOKEN) : null;
    if (!response.ok || !offered) {
      const said = record(body) && typeof body.error === "string" && body.error.trim() ? `it said: ${body.error.trim().slice(0, 120)}` : `it answered ${response.status}`;
      steps.push({ id: "key", ok: false, detail: `The key was not accepted: ${said}` });
      return { ok: false, steps };
    }
    token = offered;
    steps.push({ id: "key", ok: true, detail: "The key was accepted" });
  } catch (error) {
    steps.push({ id: "key", ok: false, detail: why(error) });
    return { ok: false, steps };
  }

  try {
    const response = await request(`${origin}/parallax/bots`, { redirect: "error", signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json", authorization: `Bearer ${token}` } });
    const bots = parseBots(await response.json().catch(() => null));
    if (!response.ok || !bots) {
      steps.push({ id: "bot", ok: false, detail: `The machine could not list its bots (${response.status})` });
      return { ok: false, steps };
    }
    if (!bots.length) {
      steps.push({ id: "bot", ok: false, detail: "The machine answered and took the key, but no bot is running there yet" });
      return { ok: false, steps, name: hello.name };
    }
    const named = bots.map((bot) => bot.name);
    steps.push({ id: "bot", ok: true, detail: `${named.slice(0, 3).join(", ")}${named.length > 3 ? ` and ${named.length - 3} more` : ""}` });
    return { ok: true, steps, name: hello.name, token, bots, awake: bots.some((bot) => bot.awake) };
  } catch (error) {
    steps.push({ id: "bot", ok: false, detail: why(error) });
    return { ok: false, steps };
  }
}

/**
 * The connection, kept on this computer only. `encryption` is main's safeStorage: with no usable keychain the connection
 * is held in memory for this run and says so, rather than writing a session token to a plain file.
 */
export function createOwnCloudStore({ file, encryption, fs = { readFile, writeFile, rm }, now = Date.now, fetch: request = fetch }) {
  let kept;
  let loaded = false;

  /** What the page sees: everything but the token. */
  const view = (machine) => machine && {
    origin: machine.origin, name: machine.name, connectedAt: machine.connectedAt, lastSeenAt: machine.lastSeenAt,
    bots: machine.bots, awake: machine.awake, remembered: machine.remembered === true,
  };

  async function load() {
    if (loaded) return kept;
    loaded = true;
    try {
      if (!(await encryption.available())) return kept;
      const sealed = await fs.readFile(file);
      const machine = parseMachine(JSON.parse(await encryption.decrypt(sealed)));
      if (machine) kept = { ...machine, remembered: true };
    } catch {}
    return kept;
  }

  async function keep(machine) {
    kept = machine;
    if (!(await encryption.available().catch(() => false))) {
      kept = { ...machine, remembered: false };
      return kept;
    }
    await fs.writeFile(file, await encryption.encrypt(JSON.stringify(machine)), { mode: 0o600 });
    kept = { ...machine, remembered: true };
    return kept;
  }

  return {
    /** The connection this computer keeps, or null. */
    async state() {
      return view(await load()) ?? null;
    },

    /** The three checks, and the connection kept when they all pass. The token never leaves this module's record. */
    async connect(target) {
      const outcome = await connectToMachine(target, { fetch: request });
      // the steps are the whole of what a page may see: the token is kept here and nowhere else
      const shown = { ok: outcome.ok, steps: outcome.steps, ...(outcome.name ? { name: outcome.name } : {}), ...(outcome.bots ? { bots: outcome.bots } : {}), ...(outcome.awake === undefined ? {} : { awake: outcome.awake }) };
      if (!outcome.ok || !outcome.token) return { ...shown, state: view(await load()) ?? null };
      const at = now();
      const machine = await keep({
        origin: machineOrigin(target.origin), name: outcome.name ?? machineOrigin(target.origin), token: outcome.token,
        connectedAt: at, lastSeenAt: at, bots: outcome.bots ?? [], awake: outcome.awake === true,
      });
      return { ...shown, state: view(machine) };
    },

    /** Asks the machine how it is now, and remembers when it answered. A machine that does not answer keeps the time it last did. */
    async check() {
      const machine = await load();
      if (!machine) return { ok: false, said: "nothing is connected", state: null };
      try {
        const response = await request(`${machine.origin}/parallax/hello`, { redirect: "error", signal: AbortSignal.timeout(MACHINE_TIMEOUT_MS), headers: { accept: "application/json" } });
        const hello = response.ok ? parseHello(await response.json().catch(() => null)) : null;
        if (!hello) return { ok: false, said: `it answered, but not as a Parallax machine (${response.status})`, state: view(machine) };
        const updated = await keep({ ...machine, name: hello.name, lastSeenAt: now(), bots: machine.bots, awake: hello.awake });
        return { ok: true, said: "", state: view(updated) };
      } catch (error) {
        return { ok: false, said: why(error), state: view(machine) };
      }
    },

    /** Disconnect: the token goes with it, and nothing on the machine is touched. */
    async disconnect() {
      kept = null;
      loaded = true;
      await fs.rm(file, { force: true }).catch(() => {});
      return { ok: true, state: null };
    },
  };
}

/**
 * The four channels, wired here rather than in main.mjs: that file has a size ratchet, and this is the same shape as
 * every other feature that installs its own handlers. `guarded` is main's localWorkspaceOnly, so a server page or a
 * paired device cannot reach the machine through this computer.
 */
export function installOwnCloudChannels({ ipcMain, guarded, store }) {
  ipcMain.handle("own-cloud:state", guarded("own-cloud:state", () => store().state()));
  ipcMain.handle("own-cloud:connect", guarded("own-cloud:connect", (_event, target) => store().connect({ origin: target?.origin, key: target?.key })));
  ipcMain.handle("own-cloud:check", guarded("own-cloud:check", () => store().check()));
  ipcMain.handle("own-cloud:disconnect", guarded("own-cloud:disconnect", () => store().disconnect()));
}
