/** What the page may know about the machine it is connected to: the card, never the session token. */
export interface OwnCloudBot {
  id: string;
  name: string;
  awake: boolean;
}

export interface OwnCloudView {
  /** The machine's own address, `http://host:port`. */
  origin: string;
  /** The machine's own name, as it printed it. */
  name: string;
  connectedAt: number;
  /** When the machine last answered. 0 when it has not since the connection. */
  lastSeenAt: number;
  /** What runs there, as the machine listed it at the connection. */
  bots: OwnCloudBot[];
  awake: boolean;
  /** False when this computer has no keychain to seal the connection in, so it lasts only for this run. */
  remembered: boolean;
}

export type OwnCloudStepId = "reachable" | "key" | "bot";

export interface OwnCloudStep {
  id: OwnCloudStepId;
  ok: boolean;
  /** What the machine said, in its own words. */
  detail: string;
}

export interface OwnCloudResult {
  ok: boolean;
  steps: OwnCloudStep[];
  name?: string;
  bots?: OwnCloudBot[];
  awake?: boolean;
  /** The connection as the card shows it, or the one already kept when the checks stopped short. */
  state: OwnCloudView | null;
}

export interface OwnCloudCheck {
  ok: boolean;
  /** Why it did not answer, in the words the card shows. Empty when it did. */
  said: string;
  state: OwnCloudView | null;
}

export interface OwnCloudBridge {
  state(): Promise<OwnCloudView | null>;
  connect(target: { origin: string; key: string }): Promise<OwnCloudResult>;
  check(): Promise<OwnCloudCheck>;
  disconnect(): Promise<{ ok: boolean; state: null }>;
}
