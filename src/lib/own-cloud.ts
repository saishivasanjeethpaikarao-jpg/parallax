/**
 * The machine of the person's own, seen from the page: read the connection this computer keeps, make one, ask the
 * machine how it is now, and disconnect.
 *
 * The three checks and the session token live in main (`electron/own-cloud.mjs`), for two reasons the machine's own
 * design sets: it answers no browser page (no CORS grant), and the token is a secret that must not reach the page. What
 * crosses here is the card: the machine's name, its address, what runs there and when it last answered.
 */
import { connectToCloud, type CloudTarget } from "@/lib/cloud-connect";
import type { OwnCloudBridge, OwnCloudCheck, OwnCloudResult, OwnCloudView } from "../../electron/own-cloud.mjs";

export type { OwnCloudBot, OwnCloudCheck, OwnCloudResult, OwnCloudStep, OwnCloudView } from "../../electron/own-cloud.mjs";

const bridge = (): OwnCloudBridge | undefined => window.duskDesktop?.ownCloud;

/** The connection this computer keeps, or null: none, or no main process to keep one in. */
export async function readOwnCloud(from = bridge()): Promise<OwnCloudView | null> {
  if (!from) return null;
  try { return await from.state(); } catch { return null; }
}

/** The three checks, and the connection kept when they pass. A page with no main process still runs the checks, and keeps nothing. */
export async function connectOwnCloud(target: CloudTarget, from = bridge()): Promise<OwnCloudResult> {
  if (from) return from.connect({ origin: target.origin, key: target.key });
  const outcome = await connectToCloud(target);
  return { ok: outcome.ok, steps: outcome.steps, ...(outcome.name ? { name: outcome.name } : {}), state: null };
}

/** Asks the machine how it is now; main remembers when it answered. */
export async function checkOwnCloud(from = bridge()): Promise<OwnCloudCheck> {
  if (!from) return { ok: false, said: "this page has no connection to keep", state: null };
  return from.check();
}

/** Forgets the connection here. Nothing on the machine is touched. */
export async function disconnectOwnCloud(from = bridge()): Promise<OwnCloudView | null> {
  if (!from) return null;
  await from.disconnect();
  return null;
}

// One connection, several screens: the card in settings hears about a connect or a disconnect made anywhere else.
const listeners = new Set<() => void>();

export function subscribeOwnCloud(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Tells every screen showing the card to read the connection again. */
export function announceOwnCloud(): void {
  for (const listener of listeners) listener();
}
