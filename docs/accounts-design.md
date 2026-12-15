# Accounts: an ordinary app on one machine

Anyone installs Parallax, creates an account and uses it. The first account created
on a machine is the admin by default and everyone after that is a normal user;
nobody is special-cased, and nobody is designed around a particular family. What
does not bend is isolation: each account's bots, notes and saved logins stay
private to that account.

This is the design, before the sign-in screen. It answers three questions: what an
account is, where bots, memory and the vault get their owner, and what the first
slice is.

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

- an id, a name, and a password they chose: no email, no verification step, no
  internet needed, because this runs on their own machine;
- their own bots (and therefore their own chats, rooms, routines and skills);
- their own memory: every note is written under their account, so a bot of theirs
  cannot recall another account's notes even if a bug hands it the wrong bot;
- their own vault: a saved login belongs to the account that saved it;
- their own sessions, so signing out on one device signs out that device only.

Two roles only, and the difference is small: `admin` (the first account on the
machine, who can remove other accounts) and `user`. No per-bot sharing in slice
one. Anyone can create an account from inside the app; creating one never needs
another person's approval.

## Where ownership lands

Four stores gain an `accountId`, and every read is scoped by the account the
request resolved, not by the route:

| Store | Today | After |
| --- | --- | --- |
| Bots (`bots.json` roster) | one list on the machine | `accountId` on each bot; the roster lists only the caller's |
| Memory notes | per bot, machine-wide | `accountId` on each note; a bot reads only its account's notes |
| Vault items | one vault | one vault per account, in that account's folder, with its own key |
| Sessions | owner or admin | an account id on every session, resolved before any handler runs |

The rule that makes this safe: the store refuses a cross-account read or write
itself. A route that forgets a filter returns nothing rather than someone else's
bot, and a vault asked for an id that names no account gets nothing at all.

## What is built

Slice one, `server/accounts.ts`, with seven tests passing:

- account records: id, name, role, and the password as a salted scrypt hash
  (16 MB of work per guess), written to a 0600 file;
- the first account is the admin, everyone after it a user, and there is no other
  special case;
- a per-account data folder, and one `LoginStore` per account rooted in it, so two
  accounts never share a key file;
- the isolation test that comes before any vault UI: one account's key throws
  against another account's file, the other account's vault lists nothing and
  cannot fetch a login by id, and no file in an account's folder is readable by
  group or others;
- a vault for an id that names no account is refused before the filesystem is
  touched.

## What slice one does not do

Nothing resolves a request to an account yet: `request-auth.ts` still answers owner
or service per request, bots and memory have no `accountId`, and there is no
sign-in screen. The guarantee today is "the store cannot leak between accounts",
not "a person is signed in as someone". Slice two is the session resolution, then
the bot and memory stores, then the phone pairs to an account rather than to a
machine.

## Risks worth naming

- **The owner header.** A loopback request is the owner today, and everything
  behind it assumes one person. Slice two must resolve the account first and keep
  the desktop window's own requests working.
- **Vault keys.** One vault per account means one key per account. Getting it
  wrong either locks a person out or lets one key open another's items, which is
  why the test exists before the UI.
- **Pairing.** The phone must pair to an account, or one person's phone will show
  another person's bots.
- **Simplicity is a requirement.** One screen, a name and a password, and "add
  someone" inside the app. No email, no verification, no roles UI beyond that.
