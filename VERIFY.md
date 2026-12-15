# Verify

Every change that has not been typechecked or tested, in the order a machine with
enough memory should run it. This box has 1 CPU and 2 GB, so `pnpm typecheck`
and `pnpm build` are OOM-killed here by design (`scripts/typecheck.mjs` asks for a
4 GB heap) and the suites cannot run. A run adds to this file; a machine that runs
an item deletes it.

Run these first, in this order, on any machine that can:

```sh
pnpm install
pnpm typecheck                     # never run on the 2 GB box: OOM
pnpm vitest run src/components/MobilePairingCard.renew.test.ts src/mobile/connection
pnpm vitest run electron/managed-composio.test.mjs electron/app-update.node-test.mjs
pnpm test:electron
pnpm lint
pnpm build                         # vite build + the packaged pieces
```

## Waiting to be verified

- `shared/mobile-link.ts` `universalPairLink`: the QR is now `duskbot://pair?m=…&c=CODE`
  and the account sign-in fields are dropped. Checked by calling the function
  directly (old: `https://dusk.bot/m/pair#…`, new: the app's own link, sign-in
  variant carries no `a=`, `ae=`, `as=`). **Not** typechecked. The card's test
  expectations were rewritten to the new shape and have not been run.
- `src/components/MobilePairingCard.tsx`: the cloud code bridge and the desktop
  account bridge are forced off, and the cloud page renders the local link. The
  cloud card and code-card builders are still in the file, unreachable. **Not**
  typechecked, and the tests that covered the cloud card will fail until the
  removal pass deletes them.
- `electron/managed-composio.mjs`, `electron/main.mjs`, `server/cloud-connected-apps.ts`:
  `DEFAULT_MANAGED_COMPOSIO_BROKER_URL` and `devDesktopUsesManagedApps` deleted,
  `managedComposioBrokerUrl` takes one argument. `node --check` passes on the two
  `.mjs` files; the `.ts` caller has not been typechecked. Its test was rewritten
  and has not been run.
- `electron/app-update.mjs`: both update feeds are empty, with guards so an empty
  feed reads as up to date. `node --check` passes; the node-test suite has not run.
- The copy sweep: 1007 files and 2579 occurrences of the brand name in `src`,
  `server`, `electron`, `shared` and `apps/mobile/src`, test assertions included.
  Nothing has been typechecked or run since.
- `vite.config.ts`: the dev server no longer watches the non-UI folders. The dev
  server starts and paints on this box, so this one is seen working.

## Known follow-ups, not yet changes

- Delete the cloud card, the cloud code card and `universalSignInLink`, with their
  tests. Queue it behind the accounts design.
- `docs/` still says "dusk bot" where it means the upstream project; decide the
  wording per the licence, then sweep.
- The CLI command rename to `parallax` with `duskbot` kept as an alias.
- The mobile applicationId change to `app.parallax.mobile`, only when the APK is
  actually built.
