/**
 * The machine side of a cloud of one's own: a small service the owner starts on a computer he already has, which shows
 * its address and a key once and then answers the desktop's three checks. It is the other half of
 * `src/lib/cloud-connect.ts`.
 *
 * Rules it keeps:
 * - It answers only the three routes below, only over its own address, and it never calls out to anything. There is no
 *   account, no provider and no analytics: nothing leaves this machine except a reply to a request that came in.
 * - The key is a secret. It is shown once when the service starts (or on request from the machine's own console), kept
 *   here on this machine, compared in constant time, and never sent anywhere.
 * - A connection gets a session token; the token is what the desktop keeps. The key is never accepted as a bearer.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";

export const HELLO_PATH = "/parallax/hello";
export const CONNECT_PATH = "/parallax/connect";
export const BOTS_PATH = "/parallax/bots";

export interface MachineBot {
  id: string;
  name: string;
  awake?: boolean;
}

export interface MachineOptions {
  /** What this machine is called, shown on the desktop: the computer's name by default. */
  name: string;
  version?: string;
  /** The key the desktop types. Generated here when none is given. */
  key?: string;
  /** What runs here, read fresh on every request so a bot that starts later shows up. */
  bots: () => MachineBot[] | Promise<MachineBot[]>;
  /** How many session tokens may be live at once; the oldest is dropped past it. */
  maxSessions?: number;
  now?: () => number;
}

export interface ParallaxMachine {
  name: string;
  /** The key, for the machine's own console to print. Never logged by this module and never sent in a reply. */
  key: string;
  handler: (request: IncomingMessage, response: ServerResponse) => void;
  sessions: () => number;
}

const digest = (text: string) => createHash("sha256").update(text).digest();

/** A fresh key: 24 random bytes, readable when printed as one line. */
export function newMachineKey(): string {
  return randomBytes(24).toString("base64url");
}

const json = (response: ServerResponse, status: number, body: unknown) => {
  const text = JSON.stringify(body);
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "content-length": Buffer.byteLength(text) });
  response.end(text);
};

/** Reads a small JSON body, refusing anything larger rather than buffering it. */
async function readJson(request: IncomingMessage, limit = 4_096): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buffer.length;
    if (size > limit) throw new Error("too large");
    chunks.push(buffer);
  }
  if (!size) return null;
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return null; }
}

export function createParallaxMachine({ name, version, key, bots, maxSessions = 16 }: MachineOptions): ParallaxMachine {
  const secret = key && key.trim() ? key.trim() : newMachineKey();
  const expected = digest(secret);
  const sessions = new Map<string, number>();

  const sameKey = (offered: string) => {
    const candidate = digest(offered);
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  };

  const authorized = (request: IncomingMessage) => {
    const header = request.headers.authorization ?? "";
    const match = /^Bearer (.+)$/.exec(header.trim());
    return match ? sessions.has(match[1]!) : false;
  };

  const handler = (request: IncomingMessage, response: ServerResponse) => {
    void (async () => {
      const path = (request.url ?? "/").split("?")[0];
      const method = request.method ?? "GET";
      // no browser page may reach this service: no CORS grant, and the routes are the only thing that answers
      if (method === "GET" && path === HELLO_PATH) {
        const list = await bots();
        return json(response, 200, { name, ...(version ? { version } : {}), bots: list.length, awake: list.some((bot) => bot.awake === true) });
      }
      if (method === "POST" && path === CONNECT_PATH) {
        const body = await readJson(request).catch(() => null) as { key?: unknown } | null;
        if (typeof body?.key !== "string" || !body.key) return json(response, 400, { error: "a key is needed" });
        if (!sameKey(body.key)) return json(response, 401, { error: "that key is not this machine's" });
        const token = randomBytes(24).toString("base64url");
        sessions.set(token, Date.now());
        while (sessions.size > maxSessions) sessions.delete(sessions.keys().next().value as string);
        return json(response, 200, { token });
      }
      if (method === "GET" && path === BOTS_PATH) {
        if (!authorized(request)) return json(response, 401, { error: "a session is needed" });
        const list = await bots();
        return json(response, 200, { bots: list.map((bot) => ({ id: bot.id, name: bot.name, ...(bot.awake === undefined ? {} : { awake: bot.awake }) })) });
      }
      return json(response, 404, { error: "no such route" });
    })().catch(() => { if (!response.headersSent) json(response, 500, { error: "this machine could not answer" }); });
  };

  return { name, key: secret, handler, sessions: () => sessions.size };
}

/** The address to print: this machine's own name on the network, or loopback when it has none. */
export function machineAddress(port: number, interfaces = networkInterfaces()): string {
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) return `http://${entry.address}:${port}`;
    }
  }
  return `http://127.0.0.1:${port}`;
}

/** Starts the service on `port` (0 asks the system for a free one) and reports where it landed. */
export async function startParallaxMachine(options: MachineOptions & { port?: number; host?: string }): Promise<{ machine: ParallaxMachine; server: Server; port: number; address: string; close: () => Promise<void> }> {
  const machine = createParallaxMachine(options);
  const server = createServer(machine.handler);
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(options.port ?? 0, options.host ?? "0.0.0.0", () => done());
  });
  const port = (server.address() as { port: number }).port;
  return {
    machine, server, port,
    address: (options.host ?? "0.0.0.0") === "0.0.0.0" ? machineAddress(port) : `http://${options.host}:${port}`,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}
