// The machine service, run from inside Parallax rather than from a terminal: one at a time, started and stopped by the
// person who owns this computer. It is the same service `parallax machine` starts (server/parallax-machine.ts), so there
// is one implementation of the three routes, the key and the sessions.
//
// What it keeps: the key lives in this process's memory and nowhere else. `start` hands it back once, to whoever asked on
// this computer, so the screen can show it; nothing here writes it to a file, a log or a settings record, and no reply
// carries it after that. Stopping drops the sessions with it, so a desktop that connected has to be given the key again.
import { startParallaxMachine, type MachineBot, type ParallaxMachine } from "./parallax-machine.ts";

export interface MachineHostOptions {
  /** What runs on this computer, read fresh so a bot that starts later shows up. */
  bots: () => MachineBot[];
  /** This app's version, told to a desktop that asks who is there. */
  version?: string;
  /** What this computer is called when the person does not name it. */
  defaultName?: string;
  /** Fixed for tests; the system picks a free port otherwise. */
  port?: number;
}

export interface MachineStarted {
  address: string;
  /** The key, shown once. The caller shows it and forgets it. */
  key: string;
  name: string;
}

export interface MachineState {
  running: boolean;
  address?: string;
  name?: string;
}

export interface MachineHost {
  state: () => MachineState;
  /** Starts the service, or answers with the running one. The key is only ever in the answer to the start that made it. */
  start: (options?: { name?: string; port?: number }) => Promise<MachineStarted>;
  stop: () => Promise<void>;
}

export function createMachineHost({ bots, version, defaultName = "this computer", port }: MachineHostOptions): MachineHost {
  let running: { address: string; name: string; key: string; machine: ParallaxMachine; close: () => Promise<void> } | null = null;
  let starting: Promise<MachineStarted> | null = null;

  const start = async (options: { name?: string; port?: number } = {}): Promise<MachineStarted> => {
    if (running) return { address: running.address, key: running.key, name: running.name };
    starting ??= (async () => {
      const name = options.name?.trim() || defaultName;
      const started = await startParallaxMachine({
        name, bots, ...(version ? { version } : {}),
        ...(options.port === undefined && port === undefined ? {} : { port: options.port ?? port }),
      });
      running = { address: started.address, name, key: started.machine.key, machine: started.machine, close: started.close };
      return { address: started.address, key: started.machine.key, name };
    })().finally(() => { starting = null; });
    return starting;
  };

  const stop = async () => {
    const open = running;
    running = null;
    await open?.close();
  };

  return {
    state: () => running ? { running: true, address: running.address, name: running.name } : { running: false },
    start,
    stop,
  };
}
