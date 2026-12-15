# The free brain chain

Sai's rule is free models only. The app ships as if everyone already pays for
ChatGPT or Claude, and its first screen asks a person to sign in to one of them.
This is the one provider that costs nothing to run and needs no subscription: a
single connection that tries Google Gemini, then NVIDIA NIM, then Groq, in that
order, and moves to the next one when a hop refuses the turn.

## What already exists

The three providers are already in the table, each with its own key, address and
model list (`shared/model-providers.ts`): `google` at
`https://generativelanguage.googleapis.com/v1beta/openai`, `nvidia` at
`https://integrate.api.nvidia.com/v1`, `groq` at
`https://api.groq.com/openai/v1`. All three speak the OpenAI chat-completions
contract, and `server/drivers/openai-compat.ts` already talks that contract
(`createOpenAIChatRuntime`, kind `openai-compat`).

So nothing here is a new wire protocol. The chain is one more driver that owns an
ordered list of hops and reuses the existing runtime per hop.

## The shape

One driver kind, `free-chain`, one instance, no per-provider sign-in:

```
instances: {
  "free-brain": {
    driver: "free-chain",
    displayName: "Free brain",
    environment: { GEMINI_API_KEY: "…", NVIDIA_API_KEY: "…", GROQ_API_KEY: "…" },
    config: { model: "gemini-2.5-flash" }
  }
}
```

- Hops, in order, with their key env names and a default model each:
  1. `google` — `GEMINI_API_KEY` — `gemini-2.5-flash`
  2. `nvidia` — `NVIDIA_API_KEY` — a Nemotron instruct model, resolved from the
     endpoint's `/models` at boot rather than hard-coded
  3. `groq` — `GROQ_API_KEY` — `llama-3.3-70b-versatile`
- A hop is skipped, not failed, when its key is absent, and the trace says so
  ("NIM: no key, skipped"). A person with one free key still gets a working bot.
- Only Gemini has a key today. NIM and Groq are hops that exist and are off until
  a key is added, so the UI shows them as "add a key" rather than as a dead
  option, and adding one switches that hop on without a restart. No key ever goes
  into the repo, a test, or a message: they arrive through the vault.
- `config.model` names the model per hop when a person wants a different one;
  the default is the first hop that has a key.

## When the chain moves on

Move to the next hop on: a 401 or 403 (key refused), 402 (quota or billing), 404
(model gone at that hop), 429 (rate limit), any 5xx, and any network error or
timeout. Do not move on: a 400 that names the request as malformed, or a
cancellation the person asked for. A hop that answers with a stream already
started is never retried mid-stream: the turn fails and the next turn starts at
the next hop.

Remember the hop that last worked for this instance and start there, so a
rate-limited first hop does not cost a wasted call every turn. Forget it when it
fails, and try the full order again after a cooldown of five minutes.

## What it must report

- The bot's model picker shows one entry, "Free brain", and the chain's hops in
  its detail line, in order.
- Usage and the turn trace record which hop answered, because a person debugging
  a refusal needs to know whether Gemini, NIM or Groq said no.
- When every hop fails, the chat error names all three refusals, one line each,
  and the fix: add a key, or wait out the rate limit.

## Where it goes

1. `server/drivers/free-chain.ts`, kind `free-chain`, wrapping
   `createOpenAIChatRuntime` per hop. Register it beside `openai-compat` in the
   driver registry the server loads at boot.
2. `shared/model-providers.ts`: one entry, section `open`, keyless only in the
   sense that each hop's key is optional, `listModels: "openai"` against the
   first hop that has a key.
3. The first-run "Connect your AI" screen: the chain is offered above the
   subscription sign-ins, because it is the only one that needs no account.
4. Tests: hop order, skip-on-missing-key, each refusal code above moving on,
   the remembered hop, and the all-hops-failed message. A fixture server that
   answers 429 then 200 covers the main path without any real key.

## What it does not do

No paid provider is ever a hop. No hop is added silently: the order is the three
named here until a person edits the instance.

## How to build it without rewriting the driver

`ProviderInstance` in `server/contracts.ts` carries about forty members (catalog,
auth flows, runtime install, snapshot, generateText, the adapter, the turn
surface). A hand-written chain instance that satisfies all of them is a week of
work and a week of bugs, so do not write one.

Build it as a wrapper instead:

1. `server/drivers/free-chain.ts` holds the hop list and calls
   `OpenAICompatDriver.create()` once per hop that has a key, with that hop's URL,
   key variable and model.
2. The instance it returns is the first hop's instance, with `adapter` replaced by
   a thin adapter that forwards each turn to the current hop and, on the refusal
   codes above, retries the same turn on the next hop's adapter.
3. `models` is the first hop's catalog, plus the other hops' default models
   marked `custom: true`, so a person can pick Groq's model without switching
   connection.
4. `refreshModels` refreshes every hop, so a hop whose key was added later starts
   working without a restart.

That keeps every auth, catalog and snapshot behaviour in the one driver that
already has it, and puts the chain's whole risk surface in the adapter's retry.

## Next run, in order

1. Read `ProviderAdapter` in `server/contracts.ts` end to end (it is larger than the
   turn call: capabilities, tool identity, cancel, resume) and list the members a
   forwarding adapter must implement rather than inherit.
2. Write the forwarding adapter alone, with the fixture tests, before any hop
   logic: a fixture that answers 429 then 200, one that answers 401, one that
   closes the socket, and one that succeeds first time. The adapter is the whole
   risk surface, so it is proved before the chain exists.
3. Then the hop list, the remembered hop and its five-minute cooldown, and the
   all-hops-failed message.
4. Then the provider entry, the model picker line and the first-run screen.

Nothing in the chain touches a real provider key in a test. Keys arrive through
the vault when they arrive at all.
