/**
 * Connecting to a cloud the owner runs himself: an address and a key, or one code carrying both, then three checks in
 * the order the design note sets out — the machine answers, the key is accepted, a bot is running there. Each check
 * reports what the machine said in its own words, so a person can see where it stopped instead of a spinner.
 *
 * Nothing here talks to anybody else's service: every request goes to the address the person typed, and the key is
 * handed to that address once and then dropped. The caller keeps the session token it gets back, never the key.
 */

export interface CloudTarget {
  /** The machine's own address, as typed or as the code carried it: `http://host:port`, no trailing slash. */
  origin: string;
  /** The key the machine printed. A secret: never logged, never stored after the exchange. */
  key: string;
}

export type ConnectStepId = "reachable" | "key" | "bot";

export interface ConnectStep {
  id: ConnectStepId;
  ok: boolean;
  /** What the machine said, in one line: its name and version, "key accepted", or why it stopped. */
  detail: string;
}

export interface ConnectOutcome {
  steps: ConnectStep[];
  ok: boolean;
  /** The machine's own name, once it has answered. */
  name?: string;
  /** What the desktop keeps after a successful exchange; the key itself is not kept. */
  token?: string;
}

const BAD_ADDRESS = "That address is not a web address. Use the one the machine printed, like http://192.168.1.20:18799.";

/** `https://host/path#<key>` or `http://host:port <key>` or a bare address with the key given separately. */
export function parseConnectCode(text: string, typedKey = ""): CloudTarget | { error: string } {
  const raw = text.trim();
  if (!raw) return { error: "Paste the code the machine printed, or type its address." };
  const [addressPart, hashKey = ""] = raw.split("#", 2);
  const pieces = (addressPart ?? "").trim().split(/\s+/);
  const address = pieces[0] ?? "";
  const key = (hashKey || pieces[1] || typedKey).trim();
  const origin = normalizeOrigin(address);
  if (!origin) return { error: BAD_ADDRESS };
  if (!key) return { error: "That code has no key in it. The machine prints the address and the key together." };
  return { origin, key };
}

/** `host:port` becomes `http://host:port`; a trailing slash and any path are dropped; only http(s) is accepted. */
export function normalizeOrigin(address: string): string | null {
  const trimmed = address.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  let url: URL;
  try { url = new URL(withScheme); } catch { return null; }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname) return null;
  return `${url.protocol}//${url.host}`;
}

/** A machine that answers the way a Parallax machine does, and nothing else: this is what tells it apart. */
export function isParallaxHello(body: unknown): body is { name: string; version?: string; bots?: number; awake?: boolean } {
  if (!body || typeof body !== "object") return false;
  const hello = body as { name?: unknown; version?: unknown; bots?: unknown; awake?: unknown };
  if (typeof hello.name !== "string" || !hello.name.trim()) return false;
  if (hello.version !== undefined && typeof hello.version !== "string") return false;
  if (hello.bots !== undefined && typeof hello.bots !== "number") return false;
  if (hello.awake !== undefined && typeof hello.awake !== "boolean") return false;
  return true;
}

const why = (error: unknown) => {
  // fetch puts the OS reason in `cause`, so the short word has to read both
  const cause = error instanceof Error && error.cause instanceof Error ? `${error.cause.message} ${(error.cause as { code?: string }).code ?? ""}` : "";
  const text = `${error instanceof Error ? error.message : String(error)} ${cause}`;
  // a message from fetch names the address and the OS error; keep it short and free of anything else
  return /timed out|timeout|aborted/i.test(text) ? "it did not answer in time"
    : /ENOTFOUND|getaddrinfo|EAI_AGAIN/i.test(text) ? "that address does not resolve"
      : /ECONNREFUSED/i.test(text) ? "nothing is listening on that address"
        : /certificate|CERT_|self.signed/i.test(text) ? "its certificate is not one this computer trusts"
          : "it could not be reached";
};

export interface ConnectDeps {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * The three checks, in order. Each one stops the flow: a machine that does not answer is not asked for its key, and a
 * key it refuses is not used to look for bots.
 */
export async function connectToCloud(target: CloudTarget, { fetchImpl = fetch, timeoutMs = 8_000 }: ConnectDeps = {}): Promise<ConnectOutcome> {
  const origin = normalizeOrigin(target.origin);
  if (!origin) return { ok: false, steps: [{ id: "reachable", ok: false, detail: BAD_ADDRESS }] };
  const steps: ConnectStep[] = [];

  let hello: { name: string; version?: string; bots?: number; awake?: boolean };
  try {
    const response = await fetchImpl(`${origin}/parallax/hello`, { redirect: "error", signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
    if (!response.ok) {
      steps.push({ id: "reachable", ok: false, detail: `it answered, but not as a Parallax machine (${response.status})` });
      return { ok: false, steps };
    }
    const body = await response.json().catch(() => null);
    if (!isParallaxHello(body)) {
      steps.push({ id: "reachable", ok: false, detail: "something answered there, but not a Parallax machine" });
      return { ok: false, steps };
    }
    hello = body;
    steps.push({ id: "reachable", ok: true, detail: `${body.name}${body.version ? `, version ${body.version}` : ""}` });
  } catch (error) {
    steps.push({ id: "reachable", ok: false, detail: why(error) });
    return { ok: false, steps };
  }

  let token: string;
  try {
    const response = await fetchImpl(`${origin}/parallax/connect`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
      headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ key: target.key }),
    });
    const body = await response.json().catch(() => null) as { token?: unknown; error?: unknown } | null;
    if (!response.ok || typeof body?.token !== "string" || !body.token) {
      const said = typeof body?.error === "string" && body.error.trim() ? `it said: ${body.error.trim().slice(0, 120)}` : `it answered ${response.status}`;
      steps.push({ id: "key", ok: false, detail: `the key was not accepted — ${said}` });
      return { ok: false, steps };
    }
    token = body.token;
    steps.push({ id: "key", ok: true, detail: "the key was accepted" });
  } catch (error) {
    steps.push({ id: "key", ok: false, detail: why(error) });
    return { ok: false, steps };
  }

  try {
    const response = await fetchImpl(`${origin}/parallax/bots`, { redirect: "error", signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json", authorization: `Bearer ${token}` } });
    const body = await response.json().catch(() => null) as { bots?: unknown } | null;
    const bots = Array.isArray(body?.bots) ? body.bots.filter((bot): bot is { id?: unknown; name?: unknown } => Boolean(bot) && typeof bot === "object") : null;
    if (!response.ok || !bots) {
      steps.push({ id: "bot", ok: false, detail: `the machine could not list its bots (${response.status})` });
      return { ok: false, steps };
    }
    const named = bots.map((bot) => (typeof bot.name === "string" ? bot.name : typeof bot.id === "string" ? bot.id : "")).filter(Boolean);
    if (!named.length) {
      steps.push({ id: "bot", ok: false, detail: "the machine answered and took the key, but no bot is running there yet" });
      return { ok: false, steps, name: hello.name, token };
    }
    steps.push({ id: "bot", ok: true, detail: `${named.slice(0, 3).join(", ")}${named.length > 3 ? ` and ${named.length - 3} more` : ""}` });
    return { ok: true, steps, name: hello.name, token };
  } catch (error) {
    steps.push({ id: "bot", ok: false, detail: why(error) });
    return { ok: false, steps };
  }
}
