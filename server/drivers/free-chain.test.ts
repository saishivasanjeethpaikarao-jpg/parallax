import { describe, expect, it } from "vitest";
import {
  FREE_CHAIN_HOPS, hopRefused, sendThroughHops, skippedHops, skippedLine, usableHops, type FreeChainHop,
} from "./free-chain.ts";

const turn = { threadId: "th-1", text: "hello" } as Parameters<typeof sendThroughHops>[2];

const answers = (turnId: string) => ({ sendTurn: async () => ({ turnId }) });
const refuses = (message: string) => ({ sendTurn: async () => { throw new Error(message); } });
const counts = (turnId: string) => {
  const seen: string[] = [];
  return { seen, adapter: { sendTurn: async () => { seen.push(turnId); return { turnId }; } } };
};

const hop = (label: string, url = "https://fixture.test/v1", keyEnv = `${label.toUpperCase()}_KEY`, model = `${label}-model`): FreeChainHop =>
  ({ id: "google", label, url, keyEnv, model });

describe("the free brain chain", () => {
  it("moves to the next hop when the first is rate limited, and remembers where it landed", async () => {
    const state = { index: 0 };
    const trace: string[] = [];
    const started = await sendThroughHops([{ label: "Gemini", adapter: refuses("HTTP 429 Too Many Requests") }, { label: "NVIDIA NIM", adapter: answers("t-2") }], state, turn, trace);
    expect(started).toEqual({ turnId: "t-2" });
    expect(state.index).toBe(1);
    expect(trace).toEqual(["Gemini: HTTP 429 Too Many Requests"]);
  });

  it("moves on when a hop refuses the key", async () => {
    const state = { index: 0 };
    const started = await sendThroughHops([{ label: "Gemini", adapter: refuses("HTTP 401 Unauthorized") }, { label: "Groq", adapter: answers("t-3") }], state, turn);
    expect(started).toEqual({ turnId: "t-3" });
    expect(state.index).toBe(1);
  });

  it("moves on when the connection closes with no status at all", async () => {
    const state = { index: 0 };
    const started = await sendThroughHops([{ label: "Gemini", adapter: { sendTurn: async () => { throw new Error("fetch failed"); } } }, { label: "Groq", adapter: answers("t-4") }], state, turn);
    expect(started).toEqual({ turnId: "t-4" });
  });

  it("answers from the first hop when it works, and never calls the second", async () => {
    const first = counts("t-1");
    const second = counts("t-2");
    const state = { index: 0 };
    const started = await sendThroughHops([{ label: "Gemini", adapter: first.adapter }, { label: "Groq", adapter: second.adapter }], state, turn);
    expect(started).toEqual({ turnId: "t-1" });
    expect(first.seen).toEqual(["t-1"]);
    expect(second.seen).toEqual([]);
  });

  it("starts from the hop that answered last", async () => {
    const first = counts("t-1");
    const second = counts("t-2");
    const started = await sendThroughHops([{ label: "Gemini", adapter: first.adapter }, { label: "Groq", adapter: second.adapter }], { index: 1 }, turn);
    expect(started).toEqual({ turnId: "t-2" });
    expect(first.seen).toEqual([]);
  });

  it("does not move on for a malformed request: that is the turn's own error", async () => {
    const second = counts("t-2");
    await expect(sendThroughHops([{ label: "Gemini", adapter: refuses("HTTP 400 Bad Request: messages must not be empty") }, { label: "Groq", adapter: second.adapter }], { index: 0 }, turn))
      .rejects.toThrow(/400/);
    expect(second.seen).toEqual([]);
  });

  it("names every hop when they all refuse", async () => {
    await expect(sendThroughHops([
      { label: "Gemini", adapter: refuses("HTTP 429 Too Many Requests") },
      { label: "NVIDIA NIM", adapter: refuses("HTTP 503 Service Unavailable") },
      { label: "Groq", adapter: refuses("HTTP 401 Unauthorized") },
    ], { index: 0 }, turn)).rejects.toThrow(/every hop with a key refused this turn \(Gemini, NVIDIA NIM, Groq\)/);
  });

  it("skips a hop with no key and says so, and keeps the order for the ones that have one", () => {
    const environment = { GEMINI_API_KEY: "a-key" };
    expect(usableHops(environment).map((entry) => entry.hop.label)).toEqual(["Gemini"]);
    expect(skippedHops(environment).map(skippedLine)).toEqual(["NVIDIA NIM: no key, skipped", "Groq: no key, skipped"]);
    expect(FREE_CHAIN_HOPS.map((entry) => entry.id)).toEqual(["google", "nvidia", "groq"]);
  });

  it("reads a refusal from the status the provider actually sent", () => {
    for (const status of [401, 402, 403, 404, 429, 500, 503]) expect(hopRefused(new Error(`HTTP ${status} from provider`))).toBe(true);
    for (const status of [400, 422]) expect(hopRefused(new Error(`HTTP ${status} bad`))).toBe(false);
    expect(hopRefused(new Error("fetch failed"))).toBe(true);
    expect(hopRefused(new Error("The operation was aborted"))).toBe(false);
  });
});
