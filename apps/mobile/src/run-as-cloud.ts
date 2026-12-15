// "Run as your cloud" on the phone: the switch that makes this phone the machine another computer connects to.
//
// The service itself is native (a foreground service with a persistent notification, apps/mobile/android), because Doze
// stops anything less. This module is the contract between that service and the screen: what it answers, what the screen
// says while it runs, and the one thing a person has to do for it to keep working, which is leave the phone on charge.
//
// Nothing here is bought, no account is involved, and the key is shown once: it comes back in the answer to `start` and
// the screen shows it, and no state read carries it again.
import { Capacitor, registerPlugin } from "@capacitor/core";

export interface RunAsCloudState {
  running: boolean;
  /** What the phone is called on the other computer, once it is running. */
  name?: string;
  address?: string;
  /** False while Android is allowed to pause the service; the screen says what that means. */
  batteryExempt?: boolean;
}

export interface RunAsCloudStarted {
  address: string;
  /** Shown once, on the screen that started it. Never stored by this module. */
  key: string;
  name: string;
  batteryExempt: boolean;
}

export interface RunAsCloudPlugin {
  state(): Promise<RunAsCloudState>;
  /** `bots` is what this phone can offer a desktop; the service only repeats it back on `GET /parallax/bots`. */
  start(options: { name?: string; bots?: ReadonlyArray<{ id: string; name: string }> }): Promise<RunAsCloudStarted>;
  stop(): Promise<void>;
  /** Asks Android to exempt this app from battery optimisation; the answer says whether it was already granted. */
  askBatteryExemption(): Promise<{ granted: boolean }>;
  /** Opens this app's battery settings page, for a phone that would not grant it from the dialog. */
  openBatterySettings(): Promise<void>;
}

const plugin = registerPlugin<RunAsCloudPlugin>("ParallaxCloud");

/** True where the native service exists (the phone app); the browser build has no switch to offer. */
export function runAsCloudAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export interface RunAsCloudLine { title: string; body: string }

/** What the screen says, in the person's words rather than Android's. The charge line is not a nicety: Doze pauses a
 * service on battery and the other computer then cannot reach this phone, with nothing to explain it. */
export const RUN_AS_CLOUD_LINES = {
  title: "Run as your cloud",
  body: "Another computer can use this phone as its cloud while this is on. Keep the phone on charge and on Wi-Fi, or Android will pause it in the background and the other computer will lose the connection.",
  keyOnce: "This key is shown once. Type it on the other computer now; if you lose it, stop and start again.",
  batteryOff: "Android is still allowed to pause this. Allow it to run without that, or it will stop when the screen sleeps.",
  batteryAllow: "Allow it to keep running",
} as const;

export interface RunAsCloudBridge {
  available: () => boolean;
  state: () => Promise<RunAsCloudState>;
  start: (options?: { name?: string; bots?: ReadonlyArray<{ id: string; name: string }> }) => Promise<RunAsCloudStarted>;
  stop: () => Promise<void>;
  allowBattery: () => Promise<{ granted: boolean }>;
}

export function createRunAsCloud({ native = plugin, available = runAsCloudAvailable }: {
  native?: RunAsCloudPlugin;
  available?: () => boolean;
} = {}): RunAsCloudBridge {
  return {
    available,
    state: async () => available() ? native.state() : { running: false },
    start: async (options = {}) => {
      if (!available()) throw new Error("This build has no phone service to run.");
      const name = options.name?.trim();
      const asked = { ...(name ? { name } : {}), ...(options.bots?.length ? { bots: options.bots } : {}) };
      const started = await native.start(asked);
      if (!started?.address || !started.key) throw new Error("The phone did not say where it is; nothing was started.");
      return { address: started.address, key: started.key, name: started.name || "this phone", batteryExempt: started.batteryExempt !== false };
    },
    stop: async () => { if (available()) await native.stop(); },
    allowBattery: async () => available() ? native.askBatteryExemption() : { granted: false },
  };
}
