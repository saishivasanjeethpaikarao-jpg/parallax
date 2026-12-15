// Stopping a server child, and the map of which children have already exited, kept out of main.mjs so that
// file stays inside its size ratchet.
export const utilityServerExits = new WeakMap();
export const UTILITY_SERVER_STOP_TIMEOUT_MS = 6_500;

export async function stopUtilityServer(proc, timeoutMs = UTILITY_SERVER_STOP_TIMEOUT_MS) {
  if (!proc) return true;
  const exited = utilityServerExits.get(proc);
  if (!exited) return false;
  try {
    proc.kill();
  } catch {
  }
  let timer;
  return Promise.race([
    exited.then(() => true),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
      timer.unref?.();
    }),
  ]).finally(() => clearTimeout(timer));
}
