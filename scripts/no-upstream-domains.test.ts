// No string in this build may name the previous product's service: not in a link, a redirect, a fetch, a document URL,
// a mailto, a support address or a legal page. Everything a person can reach in this fork is his: his machine, his
// providers, his repository. A new one of their addresses cannot come back in without this test saying so.
//
// The list below is what is left to take out, one file at a time, each with what it still carries. A file leaves the
// list when its last address does, and this test fails if an entry is stale, so the list can only shrink.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOTS = ["src", "server", "shared", "electron"];
const FORBIDDEN: [string, RegExp][] = [
  ["their site", /dusk\.bot/i],
  ["their other domain", /duskbot\.(com|app)/i],
  ["their GitHub org", /duskbotai/i],
  ["their support address", /hello@dusk\.bot/i],
  // Their product under its own name, which the addresses above never caught: the mascot's name, the protocol, the
  // header prefixes and the old paths. This is the same leftover in a form a URL rule misses.
  ["their product name", /openmausbot/i],
  ["their mascot", /mausavatar|mausbot|openmaus/i],
];
const SKIP = /(\.test\.|node-test|\.test\.mjs|\.d\.mts$|\.d\.ts$)/;
const EXT = /\.(ts|tsx|mjs|js|css|html|json)$/;
const ROOT = join(import.meta.dirname, "..");

/** Still carrying one of their addresses, and what it is. Shrinks only: a fixed file leaves, a new one never joins. */
const REMAINING: Record<string, string> = {
  "electron/account-fetch.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/account-gate.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/app-update-linux.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/app-update.mjs": "the updater's copy on their site",
  "electron/appimage-menu-entry.mjs": "their mascot's or product's name in the code; goes with the eight-face swap",
  "electron/artifacts-window.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/cloud-account.mjs": "the cloud account's Admin",
  "electron/cloud-home.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/cloud-mac.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/companion-account-service.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/desktop-companion-client.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/legacy-names.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/main.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/phone-relay.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/product-events.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/trail-main.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/vps-link-direct.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/vps-link-main.mjs": "names their service somewhere in a string this build can show or fetch",
  "electron/vps-link.mjs": "names their service somewhere in a string this build can show or fetch",
  "server/app-parts.ts": "server parts that name their site",
  "server/app-tokens/device.ts": "names their service somewhere in a string this build can show or fetch",
  "server/artifacts/service.ts": "names their service somewhere in a string this build can show or fetch",
  "server/attachments.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/bot-mail.ts": "names their service somewhere in a string this build can show or fetch",
  "server/bot-move-local.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/browser-engine-release.ts": "names their service somewhere in a string this build can show or fetch",
  "server/cli-update.ts": "the CLI's update feed and its changelog and docs pages",
  "server/cli-usage.ts": "names their service somewhere in a string this build can show or fetch",
  "server/contracts.ts": "names their service somewhere in a string this build can show or fetch",
  "server/default-bot.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/devs-report-send.ts": "names their service somewhere in a string this build can show or fetch",
  "server/drivers/acp/hermes.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/group-goal-run.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/harness/registry.ts": "names their service somewhere in a string this build can show or fetch",
  "server/host/routine-mail-host.ts": "names their service somewhere in a string this build can show or fetch",
  "server/index.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/link-preview/sites.ts": "names their service somewhere in a string this build can show or fetch",
  "server/local-voice/models.ts": "names their service somewhere in a string this build can show or fetch",
  "server/mac-control/seal.ts": "names their service somewhere in a string this build can show or fetch",
  "server/messengers/discord.ts": "names their service somewhere in a string this build can show or fetch",
  "server/messengers/email.ts": "names their service somewhere in a string this build can show or fetch",
  "server/mobile/link.ts": "names their service somewhere in a string this build can show or fetch",
  "server/model-catalog/dusk-models.ts": "was their model list; the URL is empty now, the log lines still say their name",
  "server/package-export.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/routine-script.ts": "names their service somewhere in a string this build can show or fetch",
  "server/setup-import.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/testing/agent-app-fixtures.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/testing/fake-pages.ts": "names their service somewhere in a string this build can show or fetch",
  "server/tunnel.ts": "names their service somewhere in a string this build can show or fetch",
  "server/update-check.ts": "names their service somewhere in a string this build can show or fetch",
  "server/vps-docker-transport.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "server/wsl-port-share.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/account-api.ts": "names their service somewhere in a string this build can show or fetch",
  "shared/bot-desktop.ts": "names their service somewhere in a string this build can show or fetch",
  "shared/bot-move.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/cloud-mac.ts": "names their service somewhere in a string this build can show or fetch",
  "shared/dashboard-protocol.ts": "names their service somewhere in a string this build can show or fetch",
  "shared/grok-import.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/mcp-client-metadata.ts": "the MCP client-id document they host",
  "shared/mobile-link.ts": "the phone pairing link and its relay",
  "shared/package-fixtures/full-team.v2.json": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/package-fixtures/legacy-team.v1.json": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/package-fixtures/library-only.v2.json": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/package-fixtures/newer.v3.json": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/package-fixtures/secret-in-soul.v2.json": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/package-format.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/release-notes.ts": "release-note links",
  "shared/setup-import.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "shared/slack.ts": "names their service somewhere in a string this build can show or fetch",
  "shared/widget-samples.ts": "names their service somewhere in a string this build can show or fetch",
  "src/ambient/shared.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/AppEmptyMain.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/AppVersionRow.tsx": "names their service somewhere in a string this build can show or fetch",
  "src/components/Avatar.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/BotLimitPopup.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/BotProfileAvatarCard.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/BringIn.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/CloudEngineSignIn.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/CloudIntent.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/CloudMoveScene.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/CloudSetup.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/ComputerPanel.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/CreateBotDialog.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/OrganizationSettings.tsx": "names their service somewhere in a string this build can show or fetch",
  "src/components/ReadyBotGallery.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/SettingsPanes.tsx": "names their service somewhere in a string this build can show or fetch",
  "src/components/SidebarSpot.tsx": "the download page",
  "src/components/WhatsNewDialog.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/account-gate/AccountGate.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/account-gate/SignIn.tsx": "names their service somewhere in a string this build can show or fetch",
  "src/components/bot-panel/AvatarEditorCard.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/bot-panel/ComputerScreenMascot.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/onboarding/IslandIntro.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/onboarding/NotesAskCard.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/onboarding/Spotlight.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/components/onboarding/funnel.ts": "names their service somewhere in a string this build can show or fetch",
  "src/components/vps-link/Scene.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/lib/app-links.ts": "the site, docs and plan links",
  "src/lib/failed-reply.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/lib/feature-flags.ts": "names their service somewhere in a string this build can show or fetch",
  "src/lib/first-run-import.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/lib/onboarding.ts": "names their service somewhere in a string this build can show or fetch",
  "src/lib/page-open.ts": "published pages hosted on their domain",
  "src/lib/release-notes.ts": "names their service somewhere in a string this build can show or fetch",
  "src/lib/server-compat.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/lib/site-icon.ts": "their site icon",
  "src/lib/team-import.ts": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/lib/vps-cloud-move.ts": "names their service somewhere in a string this build can show or fetch",
  "src/locales/de.json": "names their service somewhere in a string this build can show or fetch",
  "src/locales/en.json": "names their service somewhere in a string this build can show or fetch",
  "src/locales/es.json": "names their service somewhere in a string this build can show or fetch",
  "src/locales/zh-tw.json": "names their service somewhere in a string this build can show or fetch",
  "src/locales/zh.json": "names their service somewhere in a string this build can show or fetch",
  "src/mobile/HomeScreen.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/Illustration.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/account/environment.ts": "the phone app's account service",
  "src/mobile/connection/connection-notice.ts": "names their service somewhere in a string this build can show or fetch",
  "src/mobile/connection/phone-update.ts": "the phone app's update check",
  "src/mobile/legal.ts": "privacy, terms, support and the support address",
  "src/mobile/onboarding/Scanner.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/onboarding/SkyScene.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/onboarding/Success.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/sheets/CreateBotSheet.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/sheets/NotificationsSheet.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/sheets/SearchSheet.tsx": "their mascot's or product's name in the code; goes with the eight-face swap",
  "src/mobile/sheets/SettingsSheet.tsx": "names their service somewhere in a string this build can show or fetch",
  "src/styles/docs-look.css": "a look named after their product",
  "src/styles/settings.css": "a skin named after their product",
};

function shippedFiles(): string[] {
  const out: string[] = [];
  for (const root of ROOTS) {
    const walk = (at: string) => {
      for (const entry of readdirSync(at, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) continue;
        const path = join(at, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (EXT.test(entry.name) && !SKIP.test(entry.name)) out.push(relative(ROOT, path));
      }
    };
    walk(join(ROOT, root));
  }
  return out;
}

describe("no string in this build names the previous product's service", () => {
  it("finds none in a file that is not on the list of what is left", () => {
    const offenders: string[] = [];
    for (const file of shippedFiles()) {
      if (REMAINING[file]) continue;
      const text = readFileSync(join(ROOT, file), "utf8");
      for (const [what, pattern] of FORBIDDEN) if (pattern.test(text)) offenders.push(`${file}: ${what}`);
    }
    expect(offenders, "their address came back; replace it with his, or with nothing").toEqual([]);
  });

  it("keeps the list honest: every entry still has one, so a fixed file leaves", () => {
    const stale = Object.keys(REMAINING).filter((file) => {
      const text = readFileSync(join(ROOT, file), "utf8");
      return !FORBIDDEN.some(([, pattern]) => pattern.test(text));
    });
    expect(stale, "fixed: delete its line from REMAINING").toEqual([]);
  });
});
