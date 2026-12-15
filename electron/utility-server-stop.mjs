// Stopping a server child, and the map of which children have already exited, kept out of main.mjs so that
// file stays inside its size ratchet.
export const utilityServerExits = new WeakMap();
export const UTILITY_SERVER_STOP_TIMEOUT_MS = 6_500;

const waitForExit = (exited, ms) => new Promise((resolve) => {
  const timer = setTimeout(() => resolve(false), ms);
  timer.unref?.();
  void exited.then(() => { clearTimeout(timer); resolve(true); });
});

/**
 * Stops a server child and does not give up while it is still running. A polite signal first, then the one that
 * cannot be ignored: a child left alive here holds the data folder, and the next start then refuses to open with
 * "the previous server is still shutting down", which is what the owner hit. Returns true only when it has exited.
 */
export async function stopUtilityServer(proc, timeoutMs = UTILITY_SERVER_STOP_TIMEOUT_MS) {
  if (!proc) return true;
  const exited = utilityServerExits.get(proc);
  if (!exited) return false;
  try {
    proc.kill();
  } catch {
  }
  if (await waitForExit(exited, timeoutMs)) return true;
  try {
    proc.kill("SIGKILL");
  } catch {
  }
  return waitForExit(exited, UTILITY_SERVER_KILL_TIMEOUT_MS);
}

/** How long the last resort waits for a killed child to be reported gone. */
export const UTILITY_SERVER_KILL_TIMEOUT_MS = 3_000;
