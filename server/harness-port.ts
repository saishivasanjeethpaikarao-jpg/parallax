import { DEFAULT_SERVER_PORT } from "./default-port.ts";

/** The port this server's HTTP API listens on: DUSK_PORT if set, else this fork's own default, never the other app's. */
export function harnessPort(env: NodeJS.ProcessEnv = process.env): number {
  return Number(env.DUSK_PORT || DEFAULT_SERVER_PORT);
}
