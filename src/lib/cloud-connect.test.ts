import { describe, expect, it, vi } from "vitest";

import { connectToCloud, isParallaxHello, normalizeOrigin, parseConnectCode } from "./cloud-connect";

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const hello = (extra: Record<string, unknown> = {}) => answer({ name: "Sai's old laptop", version: "0.2.46", bots: 2, awake: true, ...extra });

/** A machine that answers each route, recording what it was asked. */
function machine(routes: { hello?: () => Response | Promise<Response>; connect?: (init?: RequestInit) => Response; bots?: (init?: RequestInit) => Response }) {
  const asked: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const path = String(url);
    asked.push(`${init?.method ?? "GET"} ${path}`);
    if (path.endsWith("/parallax/hello")) return routes.hello ? routes.hello() : hello();
    if (path.endsWith("/parallax/connect")) return routes.connect ? routes.connect(init) : answer({ token: "session-1" });
    if (path.endsWith("/parallax/bots")) return routes.bots ? routes.bots(init) : answer({ bots: [{ id: "a", name: "Juno" }] });
    return answer({ error: "no such route" }, 404);
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}

// each check's own words start with a capital: the sheet shows them as UI text, and the UI-text guard asks for it
describe("reading what the machine printed", () => {
  it("takes an address and a key from one code, from a link's fragment, or typed separately", () => {
    expect(parseConnectCode("http://192.168.1.20:18799#k-123")).toEqual({ origin: "http://192.168.1.20:18799", key: "k-123" });
    expect(parseConnectCode("192.168.1.20:18799 k-123")).toEqual({ origin: "http://192.168.1.20:18799", key: "k-123" });
    expect(parseConnectCode("https://cloud.example.test", "k-9")).toEqual({ origin: "https://cloud.example.test", key: "k-9" });
  });
  it("refuses what cannot be an address, and says which half is missing", () => {
    expect(parseConnectCode("")).toMatchObject({ error: expect.stringContaining("Paste the code") });
    expect(parseConnectCode("ftp://host")).toMatchObject({ error: expect.stringContaining("not a web address") });
    expect(parseConnectCode("http://192.168.1.20:18799")).toMatchObject({ error: expect.stringContaining("no key") });
  });
  it("keeps only the scheme and the host, so a pasted path or trailing slash does not become part of a request", () => {
    expect(normalizeOrigin("http://host:18799/some/path/")).toBe("http://host:18799");
    expect(normalizeOrigin("https://host")).toBe("https://host");
    expect(normalizeOrigin("not a host")).toBeNull();
  });
  it("recognises a Parallax machine's hello and nothing else", () => {
    expect(isParallaxHello({ name: "laptop" })).toBe(true);
    expect(isParallaxHello({ name: "laptop", version: "1", bots: 2, awake: false })).toBe(true);
    expect(isParallaxHello({})).toBe(false);
    expect(isParallaxHello({ name: "" })).toBe(false);
    expect(isParallaxHello({ name: "x", bots: "two" })).toBe(false);
    expect(isParallaxHello(null)).toBe(false);
  });
});

describe("the three checks, in order", () => {
  it("asks the machine who it is, then for a session with the key, then what runs there", async () => {
    const { fetchImpl, asked } = machine({});
    const outcome = await connectToCloud({ origin: "http://192.168.1.20:18799", key: "k-123" }, { fetchImpl });
    expect(outcome.ok).toBe(true);
    expect(outcome.name).toBe("Sai's old laptop");
    expect(outcome.token).toBe("session-1");
    expect(outcome.steps).toEqual([
      { id: "reachable", ok: true, detail: "Sai's old laptop, version 0.2.46" },
      { id: "key", ok: true, detail: "The key was accepted" },
      { id: "bot", ok: true, detail: "Juno" },
    ]);
    expect(asked).toEqual(["GET http://192.168.1.20:18799/parallax/hello", "POST http://192.168.1.20:18799/parallax/connect", "GET http://192.168.1.20:18799/parallax/bots"]);
    // the key goes to the machine once, in the body of the exchange, and nowhere else
    expect(asked.filter((line) => line.includes("k-123"))).toEqual([]);
  });

  it("stops at the first check: a machine that does not answer is never asked for its key", async () => {
    const { fetchImpl, asked } = machine({ hello: () => { throw new TypeError("fetch failed", { cause: Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }) }); } });
    const outcome = await connectToCloud({ origin: "http://192.168.1.20:18799", key: "k-123" }, { fetchImpl });
    expect(outcome.ok).toBe(false);
    expect(outcome.steps).toEqual([{ id: "reachable", ok: false, detail: "nothing is listening on that address" }]);
    expect(asked).toEqual(["GET http://192.168.1.20:18799/parallax/hello"]);
  });

  it("tells a Parallax machine from whatever else answers on that port", async () => {
    const { fetchImpl, asked } = machine({ hello: () => answer({ hello: "world" }) });
    const outcome = await connectToCloud({ origin: "http://192.168.1.20:18799", key: "k" }, { fetchImpl });
    expect(outcome.steps).toEqual([{ id: "reachable", ok: false, detail: "Something answered there, but not a Parallax machine" }]);
    expect(asked).toHaveLength(1);
  });

  it("repeats what the machine said when it refuses the key, and looks for no bots", async () => {
    const { fetchImpl, asked } = machine({ connect: () => answer({ error: "that key was already used" }, 401) });
    const outcome = await connectToCloud({ origin: "http://192.168.1.20:18799", key: "old" }, { fetchImpl });
    expect(outcome.ok).toBe(false);
    expect(outcome.steps.at(-1)).toEqual({ id: "key", ok: false, detail: "The key was not accepted: it said: that key was already used" });
    expect(asked.some((line) => line.includes("/parallax/bots"))).toBe(false);
  });

  it("says plainly when the machine has no bot running there yet, rather than calling the connection good", async () => {
    const { fetchImpl } = machine({ bots: () => answer({ bots: [] }) });
    const outcome = await connectToCloud({ origin: "http://192.168.1.20:18799", key: "k" }, { fetchImpl });
    expect(outcome.ok).toBe(false);
    expect(outcome.steps.at(-1)).toEqual({ id: "bot", ok: false, detail: "The machine answered and took the key, but no bot is running there yet" });
    expect(outcome.token, "the session is still handed back so the caller can keep it").toBe("session-1");
  });

  it("names up to three bots and counts the rest", async () => {
    const { fetchImpl } = machine({ bots: () => answer({ bots: [{ name: "Juno" }, { name: "Quill" }, { name: "Moss" }, { name: "Rivet" }] }) });
    const outcome = await connectToCloud({ origin: "http://192.168.1.20:18799", key: "k" }, { fetchImpl });
    expect(outcome.steps.at(-1)).toEqual({ id: "bot", ok: true, detail: "Juno, Quill, Moss and 1 more" });
  });

  it("sends the session token, never the key, when it asks what runs there", async () => {
    let seen: RequestInit | undefined;
    const { fetchImpl } = machine({ bots: (init) => { seen = init; return answer({ bots: [{ name: "Juno" }] }); } });
    await connectToCloud({ origin: "http://192.168.1.20:18799", key: "k-123" }, { fetchImpl });
    const headers = (seen?.headers ?? {}) as Record<string, string>;
    expect(headers.authorization).toBe("Bearer session-1");
    expect(JSON.stringify(headers)).not.toContain("k-123");
  });
});
