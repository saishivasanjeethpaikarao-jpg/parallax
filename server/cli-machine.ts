/**
 * `parallax machine`: run this computer as the cloud, and show the one line a person needs to connect to it.
 *
 * The address and the key are printed once, on this machine's own console, and the key stays here. The command then
 * keeps running until it is stopped, because the service has to be up for the desktop to reach it.
 */
import { harnessPort } from "./harness-port.ts";
import { startParallaxMachine, type MachineBot } from "./parallax-machine.ts";

export interface MachineStartLine {
  address: string;
  key: string;
}

/** What the console shows: the address, the key, and what to do with them. No plan, no provider, no account. */
export function machineLines({ address, key }: MachineStartLine): string[] {
  return [
    "This computer is now your cloud.",
    "",
    `  Address: ${address}`,
    `  Key:     ${key}`,
    "",
    "Type both on the computer you want to use it from: Parallax, Settings, Your cloud, Add a cloud.",
    "The key is shown here and kept on this computer. It is not sent anywhere, and nothing here talks to anybody else.",
    "Leave this running, and stop it with Ctrl-C when you are done.",
  ];
}

/** The bots this machine runs, read from the Parallax server on this computer; none when it is not running. */
async function localBots(port: number): Promise<MachineBot[]> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/bots`, { signal: AbortSignal.timeout(2_000), headers: { accept: "application/json" } });
    if (!response.ok) return [];
    const body = await response.json() as { bots?: { id?: unknown; name?: unknown; busy?: unknown }[] } | null;
    return (body?.bots ?? [])
      .filter((bot) => typeof bot?.id === "string")
      .map((bot) => ({ id: String(bot.id), name: typeof bot.name === "string" && bot.name ? bot.name : String(bot.id), awake: bot.busy !== true }));
  } catch {
    return [];
  }
}

export interface MachineCliOptions {
  port?: number;
  name?: string;
  key?: string;
}

export async function runMachineCommand(options: MachineCliOptions, io: { log: (line: string) => void } = { log: (line) => console.log(line) }): Promise<number> {
  const serverPort = harnessPort();
  const started = await startParallaxMachine({
    name: options.name ?? process.env.HOSTNAME ?? "this computer",
    version: process.env.npm_package_version,
    ...(options.key ? { key: options.key } : {}),
    bots: () => localBots(serverPort),
    ...(options.port === undefined ? {} : { port: options.port }),
  });
  for (const line of machineLines({ address: started.address, key: started.machine.key })) io.log(line);
  // until it is stopped: the desktop has to be able to reach it
  await new Promise<void>((done) => {
    const stop = () => { void started.close().then(() => done()); };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  return 0;
}
