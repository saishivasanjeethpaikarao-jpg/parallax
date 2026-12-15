# Accounts: two people, one machine

Sai's father will use this too. Two people, each with their own bots, their own
memory and their own saved logins, neither able to see the other's, and simple
enough that a non-technical person can sit down and use it.

This is the design, before any code. It answers three questions: what an account
is, where bots, memory and the vault get their owner, and what the first slice is.

## What the server does today

Verified in the code, not assumed:

- Trust is per request, not per person. `server/request-auth.ts` decides between
  `owner` (the desktop app, or a self-hosted server's loopback, its default) and
  `service` (a shared host where every bot's shell is also a loopback caller), plus
  an admin-scoped session for a paired owner device.
- Bots, their memory notes and the vault belong to the machine. There is one
  roster, one memory store per bot, one vault. Nothing in a bot record names a
  person, because there is only ever one.
- One multi-person notion already exists: a Team Cloud keeps a layer of memory
  notes per person (`server/memory-for-bot.ts`), which proves the shape is
  workable but lives on their cloud, not here.

So "an account" is not a new concept to bolt on. It is the missing owner on three
stores that already have per-bot keys.

## What an account is

A person on this machine, with:

- an id, a display name, and a way in that a non-technical person can use: a
  6-digit code shown on the machine's own screen, or a passcode they choose;
- their own bots (and therefore their own chats, rooms, routines and skills);
- their own memory: every note is written under their account, so a bot of theirs
  cannot recall the other person's notes even if a bug hands it the wrong bot;
- their own vault items: a saved login belongs to the account that saved it;
- their own sessions, so signing out on one phone signs out that phone only.

Two roles only: `owner` (the person who set the machine up, who alone can add or
remove accounts) and `member` (everyone else). No per-bot sharing in slice 1.

## Where ownership lands

Three stores gain an `accountId`, and every read is scoped by the account the
request resolved, not by the route:

| Store | Today | After |
| --- | --- | --- |
| Bots (`bots.json` roster) | one list on the machine | `accountId` on each bot; the roster lists only the caller's |
| Memory notes | per bot, machine-wide | `accountId` on each note; a bot reads only its account's notes |
| Vault items | one vault | `accountId` on each item; unlock derives from that account |
| Sessions | owner or admin | an account id on every session, and `request-auth.ts` resolves it before any handler runs |

The rule that makes this safe: the store refuses a cross-account read or write
itself. A route that forgets a filter returns nothing rather than someone else's
bot.

## The first slice

Small enough to build and prove, and useful on its own:

1. Accounts list on disk, owner role, a sign-in screen that offers the two people
   by name and a 6-digit code, no email, no password rules.
2. `accountId` on bots, notes and vault items, with the store-level scoping above.
3. Existing data is claimed by the first account created (Sai, the owner). A member
   starts empty.
4. The desktop window and the phone pairing both bind to the account that signed
   in; the owner header stops meaning "the machine's owner" and starts meaning
   "this account".

Not in the first slice, on purpose: sharing a bot between accounts, more than two
roles, any cloud account, and migrating between machines.

## Risks worth naming now

- **The owner header.** Today a loopback request is the owner. That is the single
  most dangerous line to change, because everything behind it assumes one person.
  Slice 1 must resolve the account first and keep the loopback path working for the
  desktop window's own requests.
- **Vault keys.** Per-account vault means per-account key derivation. Getting this
  wrong either locks a person out or lets one account's key open another's items.
  It gets its own test before any UI.
- **Pairing.** The phone must pair to an account, not to a machine, or the father's
  phone will show Sai's bots.
- **Simplicity is a requirement, not a preference.** One screen, two names, one
  code. No server settings, no roles UI beyond "add a person", no sign-up flow.

## Settled

Sai is the `owner`; his father is a `member` from day one. A member cannot reach
the settings that break the machine, and the owner is the one who will be fixing it.

Three requirements, each one a way to embarrass Sai in front of his father:

1. **The vault isolation test comes before the vault UI.** One account's key must
   never open another account's item, proved by a test that fails loudly.
2. **The phone pairs to an account, not to the machine.** A phone that shows the
   other person's bots is the worst possible first impression.
3. **Loopback owner trust, answered plainly.** Slice one closes it *inside the app*:
   the desktop app asks who is using it and switching person needs that person's
   code, so a second person at the laptop cannot open the first person's bots by
   launching the app. Slice one does **not** close it for a local process that is
   not the app: a CLI or a script talking to the loopback port still resolves as
   owner, because the port has no per-account credential yet. That hole closes in
   slice two, with a per-account token on the loopback path, and until then the
   guarantee is "the app cannot be walked into", not "the machine cannot be".
