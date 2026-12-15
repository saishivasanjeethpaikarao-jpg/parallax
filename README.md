<div align="center">

<img src="docs/brand/banner.png" alt="Parallax: a team of AI agents, on your own machine" width="100%">

<p><b>A local-first app for a team of AI agents, with an account for each person.</b><br><br>
Parallax is a fork of <a href="https://github.com/DuskBotAI/duskbot">dusk bot</a>, kept for personal use under its
PolyForm Noncommercial licence: the LICENSE file and its Required Notice are unchanged.<br><br>
Use the ChatGPT, Claude or Grok subscription you already pay for,<br>
and get a team of bots, each with its own memory and computer.</p>

<p>
<a href="https://github.com/saishivasanjeethpaikarao-jpg/parallax"><b>Source</b></a> &nbsp;·&nbsp;
<a href="https://github.com/saishivasanjeethpaikarao-jpg/parallax/issues">Issues</a>
</p>

<sub>a personal build · free for personal use · source available</sub>

</div>

<br>

## What it does today

Bots are contacts. You text one in plain words and it does the work.

Each bot has its own face and its own colour, so a list of them reads as a row of characters rather than a list of names.

<p align="center"><img src="docs/brand/bot-faces.jpg" alt="The eight bot faces: a leaf, a cloud, a ghost, a radio, a hill, a flower, an egg and a bear" width="720"></p>

Each bot has its own browser and, on a computer that can host one, its own desktop. You can watch it live and take the mouse for a sign-in or a captcha.

Routines start a bot on their own: a schedule, an app event, or a webhook.

Each bot has an approval level, from ask first to full access. Anything risky arrives as a card you answer in one tap.

Every bot keeps notes on how you like things done. You can read them and edit them.

Several bots can share one thread, in a room, and hand work to each other.

Apps connect on your own accounts: GitHub, Notion, Linear, Stripe and others, plus any MCP server.

A saved login goes in the vault. A bot signs in with it and never sees the value.

Sign in with the AI plan you already pay for, use an API key, or run a model on your own machine. Each bot can use a different one.

The phone app pairs to the computer that runs your bots, so you can text them from your phone.

By default all of this runs on the computer you are sitting at. A computer of your own can also act as the cloud, so bots keep working with your laptop shut. That part is new, and it is below.

## Install

The files come from this repository's own build runs. The newest one is a test build: [ci-2026-12-15-2209](https://github.com/saishivasanjeethpaikarao-jpg/parallax/releases/tag/ci-2026-12-15-2209). The SHA-256 of every file is in that release's notes, so you can check what you downloaded.

**Windows.** Run `Parallax-0.2.46-setup.exe`. Windows 10 or 11, 64-bit, no admin rights needed. The installer is not code-signed, because this repository has no signing certificate, so Windows will warn you: click **More info**, then **Run anyway**.

**Linux.** `Parallax-0.2.46-amd64.deb`, for Ubuntu 24.04, 64-bit:

```sh
sudo apt install ./Parallax-0.2.46-amd64.deb
```

Or `Parallax-0.2.46-x86_64.AppImage`, after `chmod +x`. These are not signed either.

**Android.** `Parallax-1.2-test.apk`. Allow installs from unknown apps, then open the file. It is signed with a key made inside the build run and thrown away afterwards, so a later build signed with a different key will need this one uninstalled first. The phone app is a remote for a computer that runs your bots.

**macOS.** There is no macOS build. No Mac has built one, so the only route is from source, and that has not been tried.

## Run a computer as your own cloud

One computer runs the bots. Another one talks to it.

1. On the computer that will be the cloud, open Parallax, then **Settings**, **Your cloud**. Under it, in **Run this computer as your cloud**, press **Start**. It shows an address and a key. The key is shown once.
2. On the computer you want to work from, open **Settings**, **Your cloud**, **Add a cloud**, paste the address and the key, and press **Connect**.
3. It checks three things in order: the machine answers, the machine accepts the key, and a bot is running there. Each check repeats what the machine said, so a refusal reads in the machine's own words.

From a source checkout, the same service starts from a terminal:

```sh
pnpm dusk machine --machine-name "Sai laptop"
```

That prints the address and the key, and stays up until Ctrl-C.

Nothing is bought and no account is made. The key is made on the machine, kept there, and never sent anywhere. The other computer keeps only a session token, and nothing leaves the machine except the answer to a request that came in.

Once the checks pass, this computer keeps the connection: the card shows the machine's name, its address, what runs there and when it last answered, and **Disconnect** forgets the key here. Everything on that machine stays where it is. The session token the machine gave back is sealed with this computer's keychain, and the key itself is not kept.

## What is not built yet, or not proved

- The phone's own **Run as your cloud** switch is written and has never run on a phone, and it has never served a desktop. Its Java compiles in the build runs. That is all that is proved.
- The notch is macOS only, has never been seen opening on a Mac, and there is no macOS build.
- The screens for the own-cloud path have been tested and not looked at, the connected card included. There is no display on the machine they were written on, so their layout and how they read at a glance are unverified.
- The desktop typecheck runs on the build runners. It cannot run on the machine these changes were written on.
- No one except the person building this has used any of it.

## What it sends

Anonymous usage counts and crash reports are on until you turn off **Help improve Parallax** in Settings. They never include your messages or files, and the phone app sends none. What is sent, and what is not, is in [docs/analytics.md](docs/analytics.md).

## Build from source

Node 24 and pnpm 10.

```sh
git clone https://github.com/saishivasanjeethpaikarao-jpg/parallax.git
cd parallax
pnpm install
pnpm dev:app
```

```sh
pnpm typecheck     # types for the app and the server
pnpm lint          # oxlint
pnpm test          # the test suites
pnpm dev:server    # just the server, on 127.0.0.1:18799
```

The installers are built by `.github/workflows/parallax-package.yml` on a `v*` or `ci-*` tag, on GitHub's runners: the Windows installer, the `.deb` and the AppImage, and the APK. A tagged build publishes a prerelease with the files in it. A laptop with less than about 4 GB of memory cannot build the packages itself; the typecheck and the phone bundle run out of memory.

```text
src/              the app UI (React)
electron/         the desktop shell: windows, updates, the desktop driver
server/           bots, engines, routines, the vault, the machine service
shared/           code the app and the server both use
apps/mobile/      the phone app (Capacitor)
skills/           skills that ship with the app
```

## Where this comes from

The LICENSE file is upstream's PolyForm Noncommercial 1.0.0 with its Required Notice, unchanged. Upstream is [dusk bot](https://github.com/DuskBotAI/duskbot), which says it began as a fork of [OpenMausBot](https://github.com/milind-soni/OpenMausBot) under Apache 2.0. Nothing here changes the licence, and no other licence is offered. Upstream's `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `SECURITY.md` are still in the tree as they came.

<br>

<p align="center"><img src="docs/brand/mark.jpg" alt="The Parallax mark" width="96"></p>
