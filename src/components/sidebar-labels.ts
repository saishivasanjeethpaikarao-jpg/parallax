// The sidebar's section label lookup and its waiting line, kept in their own file so Sidebar.tsx stays
// inside its size ratchet.
import type { LocaleKey } from "@/locales";
import { t } from "@/lib/i18n";
import { BOT_CHATS_SECTION_ID, BOTS_SECTION_ID, CHANNELS_SECTION_ID, PINNED_SECTION_ID, sidebarSectionLabel } from "@/lib/sidebar-layout";

const SECTION_LABEL_KEYS: Record<string, LocaleKey> = {
  [PINNED_SECTION_ID]: "sidebar.section.pinned",
  [CHANNELS_SECTION_ID]: "sidebar.section.channels",
  [BOT_CHATS_SECTION_ID]: "sidebar.section.botChatsChat",
  [BOTS_SECTION_ID]: "sidebar.section.bots",
};

export function sectionLabel(id: string, simple = false): string {
  if (simple && id === BOTS_SECTION_ID) return t("sidebar.grok.unassigned");
  const key = SECTION_LABEL_KEYS[id];
  return key ? t(key) : sidebarSectionLabel(id);
}

/** grok's waiting row names what it waits on: "Waiting for you: send the reply?" */
export function grokWaiting(preview: string): string {
  const text = preview.trim();
  return text ? t("sidebar.grok.waiting", { text }) : t("sidebar.preview.waiting");
}
