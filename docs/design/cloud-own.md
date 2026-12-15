# Your own cloud: what it replaces, and the order it lands in

The rendered screens are in `cloud-own.html`. This note is the work behind them.

## What exists today

Their cloud is a hosted product: it hands out machines, checks an account and a plan, and shows buy, usage and
transfer surfaces. In this fork that machinery is spread across `CloudAccountSettings`, `CloudAddDialog`,
`PlaceSetup`, `AddPlaceSettings`, `CloudUpsell`, `CloudMoveSheet`, `VpsCloudMoveSheet`, `AccountMove`, the settings
rail's plan and usage panes, and their locale strings (167 in English).

The owner's cloud is a different thing: a machine he owns, an address, and a key that machine shows him. Nothing
is bought, nobody signs in, and no provider is named.

## The order it lands in

1. **Hide what cannot work yet.** Transfer off, the buy and upgrade entry points off, the cloud usage meter off.
   Not deleted: gated behind one named constant with a comment saying why, so turning it back on later is a line,
   not an archaeology dig.
2. **Say the truth on the account screen.** "Your cloud" with a grey "not connected" pill and the line that
   nothing is connected yet, and the connect action where their "Sign in to your cloud plan" is today. No plan
   words, no vendor words.
3. **The connect flow.** Address plus key, or a code that carries both, then the three checks in order: reachable,
   key accepted, a bot started there. Each check reports what the machine said.
4. **The machine side.** A small service that runs on his machine, prints its address and a key once, and accepts
   a connection from the desktop. This is the part that makes it real, and it is new code rather than a change to
   theirs.
5. **Connected state.** The machine's name, what runs there, when it was last seen, and Disconnect, which leaves
   everything on that machine.

## The machine-side service, sketched

- `GET /parallax/hello` → `{ name, version, bots, awake }`, no key needed, so the desktop can tell a Parallax
  machine from anything else answering on that port.
- `POST /parallax/connect` with the key → `{ token }`, a session token the desktop keeps; the key itself is never
  stored on the desktop after this.
- Everything else goes over that session token, on the loopback of that machine or through his tunnel.
- The key is generated on the machine, shown once, and can be re-shown there. It is a secret: it goes in the
  vault on the desktop, never in a message, a log or a settings file.

## What must stay true

- No account with anybody, no provider name, no plan, no upgrade, no usage meter, no transfer.
- The app never claims the cloud works before a machine is connected; the account screen says "not connected" and
  means it.
- Local use is unchanged: bots, chats and model accounts on this computer work whether or not a machine is
  connected.
- The old strings go with the surfaces they belong to, not left behind as orphans.

## Copy, for a host the person brings

The connect screen names examples rather than assuming one kind of machine: an old laptop, an old phone, a small
server at home, or a free tier from a host. Nothing in the copy implies a provider, a plan or an account, because
there is none: the address and the key come from the machine itself.

## The Android side, later than the desktop one

The machine-side service has to run on an Android phone without Termux, without a command line and without a
laptop: a switch inside the Parallax app, "Run as your cloud", which starts the service, shows the address and the
key or code, and stops it again. It runs as a foreground service with a persistent notification and asks for the
battery optimisation exemption, because Doze will otherwise pause it and the desktop's connection will fail with
no explanation; the screen says plainly that the phone should stay on charge. When the service drops, the desktop
shows the machine as unreachable rather than hanging on a spinner.

## Where this has landed so far

- Transfer is off (`OWN_CLOUD_ONLY` in `src/lib/cloud-plan.ts`), which takes the transfer block out of Settings
  and the "More" group with it. SettingsModal's tests assert the new shape; 114 of them pass.
- Buy is off: `buyOfferAllowed` is false under `OWN_CLOUD_ONLY`, which silences the corner trial card, the
  sidebar's cloud card, the Pro settings card's offer row and every inline upsell. `Add a cloud` stays, in every
  state, with no trial or price beside it, because that is the connect action rather than a purchase. Twenty-two
  tests that asserted the offers now assert their absence, each keeping its own scenario.
- The slept-pause notice has a home of its own: the same information, one plain "Got it", no cloud call to action
  and no upsell count. It is due on its own rather than only when the cloud card was.
- The usage meter is done in the shape the owner asked for: meters and their plain lines stay, because they describe
  real limits; upgrade buttons, plan rows, prices and the confirm dialog are gone, and the corner card that existed
  to nudge an upgrade no longer renders. The bot limit popup keeps its message and loses its upgrade: "This computer
  is at its {count}-bot limit", with one "Got it".
- The account copy is in: the card is "Your cloud", a signed-out card shows a grey "Not connected" pill and
  "Nothing is connected yet. Add a cloud to use a machine of your own.", and Add a cloud is the way in. No sign-in
  link, no trial, no price.
- The plan vocabulary is out too: "{plan} active" instead of "verified by dusk cloud", "Manage your cloud" instead
  of "Manage cloud subscription", "Usage" and "What {plan} includes this month" for the pane, and trial lines do not
  render at all.
- The connect flow's engine is in (`src/lib/cloud-connect.ts`): address and key or one code, then reachable, key
  accepted, a bot started there, each reporting what the machine said. The screen around it is not.
- The machine-side service is in (`server/parallax-machine.ts`): the three routes, the key shown once and kept on the
  machine, session tokens in memory, no outbound request at all. The desktop's real connect flow runs against it in
  the tests. What is missing is a way to start it from the app or the CLI, and the screen.
