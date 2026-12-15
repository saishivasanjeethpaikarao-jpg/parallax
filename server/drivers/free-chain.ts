// The free brain chain: one connection that tries Gemini, then NVIDIA NIM, then Groq, and moves to the next hop when
// one refuses the turn. Sai's rule is free models only, so no paid provider is ever a hop and a hop without a key is
// skipped rather than failing. See docs/free-brain-chain.md.
//
// The chain is a wrapper, not a runtime of its own: every hop is an instance of the OpenAI-compatible driver, and only
// sendTurn is new code. Interrupting, answering a request and steering all go to the hop that started the turn.
import type {
  ModelCatalog, ProviderAdapter, ProviderDriver, ProviderInstance, RuntimeEventListener, SendTurnInput, ThreadId,
  TurnId, TurnStartResult,
} from "../contracts.ts";
import { OpenAICompatDriver, type OpenAICompatConfig } from "./openai-compat.ts";
import { httpStatusOf } from "./engine-errors.ts";

export const FREE_CHAIN_KIND = "free-chain";

export interface FreeChainHop {
  id: "google" | "nvidia" | "groq";
  label: string;
  url: string;
  keyEnv: string;
  model: string;
}

/** The order Sai asked for. Only Gemini has a key today; NIM and Groq are off until one is added. */
export const FREE_CHAIN_HOPS: readonly FreeChainHop[] = [
  { id: "google", label: "Gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai", keyEnv: "GEMINI_API_KEY", model: "gemini-2.5-flash" },
  { id: "nvidia", label: "NVIDIA NIM", url: "https://integrate.api.nvidia.com/v1", keyEnv: "NVIDIA_API_KEY", model: "meta/llama-3.3-70b-instruct" },
  { id: "groq", label: "Groq", url: "https://api.groq.com/openai/v1", keyEnv: "GROQ_API_KEY", model: "llama-3.3-70b-versatile" },
];

export interface FreeChainConfig {
  /** A model to ask of every hop that lists it; unset uses each hop's own default. */
  model?: string;
  /** Hops to use instead of FREE_CHAIN_HOPS: a test's fixture servers, or an instance that names its own. */
  hops?: FreeChainHop[];
}

export function decodeConfig(raw: unknown): FreeChainConfig {
  if (!raw || typeof raw !== "object") return {};
  const value = raw as Record<string, unknown>;
  const model = typeof value.model === "string" && value.model.trim() ? value.model.trim() : undefined;
  const hops = Array.isArray(value.hops)
    ? value.hops.filter((hop): hop is FreeChainHop => Boolean(hop) && typeof hop === "object"
      && typeof (hop as FreeChainHop).url === "string" && typeof (hop as FreeChainHop).keyEnv === "string"
      && typeof (hop as FreeChainHop).model === "string" && typeof (hop as FreeChainHop).label === "string")
    : undefined;
  return { ...(model ? { model } : {}), ...(hops?.length ? { hops } : {}) };
}

/** Statuses that mean this hop cannot answer now, so the next one should be tried. A 400 that names the request as
 * malformed, a cancellation and anything the person did are not on this list: those end the turn. */
const REFUSALS = new Set([401, 402, 403, 404, 408, 409, 425, 429, 500, 502, 503, 504, 529]);

export function hopRefused(error: unknown): boolean {
  const message = error instanceof Error ? `${error.message} ${String((error as { cause?: unknown }).cause ?? "")}` : String(error);
  const status = httpStatusOf(message);
  if (status !== null) return REFUSALS.has(status);
  // a cancellation is the person's, never the next hop's business
  if (/AbortError|the operation was aborted|aborted by the user/i.test(message)) return false;
  // no status at all: a closed socket, a DNS failure or a timeout is the next hop's business
  return /fetch failed|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|UND_ERR|socket|network|timed? ?out/i.test(message);
}

/** Which hops this instance can use: a hop whose key is absent is skipped, and the trace says so. */
export function usableHops(environment: Record<string, string>, hops: readonly FreeChainHop[] = FREE_CHAIN_HOPS): { hop: FreeChainHop; key: string }[] {
  return hops
    .map((hop) => ({ hop, key: (environment[hop.keyEnv] ?? "").trim() }))
    .filter((entry) => entry.key.length > 0);
}

export function skippedHops(environment: Record<string, string>, hops: readonly FreeChainHop[] = FREE_CHAIN_HOPS): FreeChainHop[] {
  return hops.filter((hop) => !(environment[hop.keyEnv] ?? "").trim());
}

/** The line a hop that was passed over leaves in the trace. */
export const skippedLine = (hop: FreeChainHop) => `${hop.label}: no key, skipped`;

function chainFailure(last: unknown, labels: readonly string[]): Error {
  const detail = last instanceof Error ? last.message : String(last ?? "no hop answered");
  return new Error(`Free brain: every hop with a key refused this turn (${labels.join(", ")}). Last refusal: ${detail}`);
}

/** The whole of the chain's new behaviour: try the hop that worked last, then the rest in order, and stop at the first
 * refusal that is not a refusal (a 400, a cancellation, anything the person did). Exported so the tests drive it with
 * fake adapters instead of three real providers. */
export async function sendThroughHops(
  hops: readonly { label: string; adapter: Pick<ProviderAdapter, "sendTurn"> }[],
  state: { index: number },
  turn: SendTurnInput,
  trace: string[] = [],
): Promise<TurnStartResult> {
  let last: unknown = null;
  for (let step = 0; step < hops.length; step += 1) {
    const index = (state.index + step) % hops.length;
    try {
      const started = await hops[index].adapter.sendTurn(turn);
      state.index = index;
      return started;
    } catch (error) {
      if (!hopRefused(error)) throw error;
      trace.push(`${hops[index].label}: ${error instanceof Error ? error.message : String(error)}`);
      last = error;
    }
  }
  throw chainFailure(last, hops.map((hop) => hop.label));
}

export const FreeChainDriver: ProviderDriver<FreeChainConfig> = {
  driverKind: FREE_CHAIN_KIND,
  metadata: { displayName: "Free brain (Gemini, then NVIDIA NIM, then Groq)", supportsMultipleInstances: false, access: "api" },
  models: { default: FREE_CHAIN_HOPS[0].model, options: FREE_CHAIN_HOPS.map((hop) => ({ id: hop.model, label: `${hop.model} (${hop.label})`, custom: true })) },
  install: {
    docsUrl: "https://aistudio.google.com/apikey",
    settings: "connections",
    signInCommand: "Add a free Gemini key in Settings → API keys. NVIDIA NIM and Groq join the chain when their keys are added.",
  },
  decodeConfig,
  defaultConfig: () => ({}),

  async create(input) {
    const hopList = input.config.hops?.length ? input.config.hops : FREE_CHAIN_HOPS;
    const usable = usableHops(input.environment, hopList);
    const hops = (usable.length ? usable : [{ hop: hopList[0], key: "" }]).map(({ hop, key }) => {
      const config: OpenAICompatConfig = {
        ...(input.config.model ? { model: input.config.model } : { model: hop.model }),
        url: hop.url,
        apiKeyEnv: hop.keyEnv,
        key,
      };
      return { hop, config };
    });
    const instances = await Promise.all(hops.map(({ hop, config }) =>
      OpenAICompatDriver.create({ ...input, instanceId: `${input.instanceId}:${hop.id}`, displayName: `${input.displayName ?? "Free brain"} · ${hop.label}`, config })));

    const first = instances[0];
    const models: ModelCatalog = {
      default: first.models.default,
      options: instances.flatMap((instance, index) => index === 0
        ? instance.models.options
        : instance.models.options.filter((option) => option.id === hops[index].hop.model)),
    };
    const trace = skippedHops(input.environment, hopList).map(skippedLine);
    const active = { index: 0 };
    const listeners = new Set<RuntimeEventListener>();

    const adapter: ProviderAdapter = {
      provider: FREE_CHAIN_KIND,
      capabilities: first.adapter.capabilities,

      sendTurn: (turn: SendTurnInput) => sendThroughHops(
        hops.map((entry, index) => ({ label: entry.hop.label, adapter: instances[index].adapter })), active, turn, trace),

      // A turn lives on the hop that started it, so these follow that hop rather than the order.
      interruptTurn: (threadId: ThreadId, turnId?: TurnId) => instances[active.index].adapter.interruptTurn(threadId, turnId),
      respondToRequest: (threadId: ThreadId, requestId: string, answer: Parameters<ProviderAdapter["respondToRequest"]>[2]) =>
        instances[active.index].adapter.respondToRequest(threadId, requestId, answer),
      ...(first.adapter.steer ? { steer: (threadId: ThreadId, text: string, images?: Parameters<NonNullable<ProviderAdapter["steer"]>>[2]) => instances[active.index].adapter.steer!(threadId, text, images) } : {}),
      hasSession: (threadId: ThreadId) => instances.some((instance) => instance.adapter.hasSession(threadId)),
      stopAll: () => Promise.all(instances.map((instance) => instance.adapter.stopAll())).then(() => {}),

      onEvent(listener: RuntimeEventListener) {
        listeners.add(listener);
        const offs = instances.map((instance) => instance.adapter.onEvent((event) => {
          if (listeners.has(listener)) listener(event);
        }));
        return () => {
          listeners.delete(listener);
          for (const off of offs) off();
        };
      },
    };

    const instance: ProviderInstance = {
      ...first,
      instanceId: input.instanceId,
      driverKind: FREE_CHAIN_KIND,
      displayName: input.displayName,
      models,
      adapter,
      refreshModels: async () => { await Promise.all(instances.map((entry) => entry.refreshModels?.())); },
    };
    return instance;
  },
};
