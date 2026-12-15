/** The person's app preferences a bot may change when they ask (app_settings): the synced preference each one is kept
 * under, and the values the page accepts for it. */
export const APP_PREF_SETTINGS = {
  // this fork ships two skins (src/lib/skins.ts): the brand's cream page and the same palette reversed. the other
  // names the previous product had are not values a bot may set here, because the page would refuse them.
  theme: { pref: "dusk-skin", values: ["system", "parallax", "parallax-ink"] },
  font: { pref: "dusk-font", values: ["skin", "system", "inter", "poppins", "serif"] },
  chat_width: { pref: "dusk-chat-width", values: ["standard", "wide", "full"] },
  send_key: { pref: "dusk-send-key", values: ["enter", "shift-enter", "mod-enter"] },
  language: { pref: "dusk-language", values: ["en", "de", "es", "fr", "hi", "it", "ja", "ko", "pl", "pt-br", "ru", "tr", "uk", "vi", "zh", "zh-tw"] },
} as const;

export type AppPrefSetting = keyof typeof APP_PREF_SETTINGS;
export const APP_PREF_NAMES = Object.keys(APP_PREF_SETTINGS) as AppPrefSetting[];
export const isAppPrefSetting = (value: unknown): value is AppPrefSetting =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(APP_PREF_SETTINGS, value);
