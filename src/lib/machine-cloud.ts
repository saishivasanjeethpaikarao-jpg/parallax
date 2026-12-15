// Running this computer as the person's own cloud, from the app: the three answers the server gives
// (server/routes/machine.ts), and the rules the screen above them must keep.
//
// The key is a secret that is shown once. It arrives in the answer to `startMachine` and nowhere else: no state read
// carries it, and this module never keeps a copy after handing it over. Nothing here talks to anybody's service.

export interface MachineState {
  running: boolean;
  address?: string;
  name?: string;
}

export interface MachineStarted {
  address: string;
  /** Shown once, on the screen that started it. Never stored here. */
  key: string;
  name: string;
}

export interface MachineDeps {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const ANSWER_WAIT_MS = 8_000;

async function call<T>(path: string, init: RequestInit, { fetchImpl = fetch, timeoutMs = ANSWER_WAIT_MS }: MachineDeps): Promise<T> {
  const reply = await fetchImpl(path, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}) } });
  const body = await reply.json().catch(() => null) as { error?: unknown } | null;
  if (!reply.ok) throw new Error(typeof body?.error === "string" && body.error ? body.error : `this computer answered ${reply.status}`);
  return body as T;
}

/** Whether this computer is already acting as a cloud, and what it is called if so. */
export async function readMachineState(deps: MachineDeps = {}): Promise<MachineState> {
  const state = await call<MachineState>("/api/machine", { method: "GET" }, deps);
  return state.running ? { running: true, ...(state.address ? { address: state.address } : {}), ...(state.name ? { name: state.name } : {}) } : { running: false };
}

/** Starts it, or answers with the one already running. The key in the answer is the only time it is ever shown. */
export async function startMachine(options: { name?: string } = {}, deps: MachineDeps = {}): Promise<MachineStarted> {
  const name = options.name?.trim();
  const started = await call<MachineStarted>("/api/machine/start", { method: "POST", body: JSON.stringify(name ? { name } : {}) }, deps);
  if (!started?.address || !started.key) throw new Error("this computer did not say where it is; nothing was started");
  return { address: started.address, key: started.key, name: started.name || "this computer" };
}

/** Stops it. Every desktop that connected needs the key again afterwards. */
export async function stopMachine(deps: MachineDeps = {}): Promise<void> {
  await call<{ running: boolean }>("/api/machine/stop", { method: "POST" }, deps);
}

/** What the screen shows beside the address, in the person's words rather than a port number. */
export function machineAddressLine(address: string): string {
  const match = /^http:\/\/([^/:]+)(?::(\d+))?$/.exec(address.trim());
  if (!match) return address.trim();
  return match[2] && match[2] !== "80" ? `${match[1]}:${match[2]}` : String(match[1]);
}
