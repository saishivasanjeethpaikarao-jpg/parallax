import en from "./en.json";
import staleCatalogs from "./stale-catalogs.json";

export { en };
export type LocaleKey = keyof typeof en;
export type LocalePack = Partial<Record<LocaleKey, string>>;

const packLoaders = {
  de: () => import("./de.json"),
  es: () => import("./es.json"),
  fr: () => import("./fr.json"),
  hi: () => import("./hi.json"),
  ja: () => import("./ja.json"),
  "pt-br": () => import("./pt-br.json"),
  zh: () => import("./zh.json"),
  "zh-tw": () => import("./zh-tw.json"),
  uk: () => import("./uk.json"),
  vi: () => import("./vi.json"),
  tr: () => import("./tr.json"),
  pl: () => import("./pl.json"),
  ru: () => import("./ru.json"),
  it: () => import("./it.json"),
  ko: () => import("./ko.json"),
} satisfies Record<string, () => Promise<{ default: LocalePack }>>;

export type PackName = "en" | keyof typeof packLoaders;

/** Every language tag the app answers to, and the pack it shows. */
export const localePacks: Readonly<Record<string, PackName>> = {
  en: "en",
  de: "de",
  es: "es",
  fr: "fr",
  hi: "hi",
  ja: "ja",
  pt: "pt-br",
  "pt-br": "pt-br",
  zh: "zh",
  "zh-hant": "zh-tw",
  "zh-hk": "zh-tw",
  "zh-mo": "zh-tw",
  "zh-tw": "zh-tw",
  uk: "uk",
  vi: "vi",
  tr: "tr",
  pl: "pl",
  ru: "ru",
  it: "it",
  ko: "ko",
};

/** The packs this page has loaded, under every tag that shows them: English, and each one loadLocalePack fetched. */
export const locales: Record<string, LocalePack> = { en };

/** The translations the rebrand left behind the English, by pack name. The app shows English for these, so a
 * person never reads a sentence about a product that no longer exists; the packs keep them for a later refresh. */
const staleByLocale: Readonly<Record<string, readonly string[]>> = (staleCatalogs as { locales?: Record<string, string[]> }).locales ?? {};

/** The pack without its stale entries: every one of them falls back to the English string. */
export function withoutStaleTranslations(pack: LocalePack, name: string): LocalePack {
  const stale = new Set(staleByLocale[name] ?? []);
  if (stale.size === 0) return pack;
  return Object.fromEntries(Object.entries(pack).filter(([key]) => !stale.has(key))) as LocalePack;
}

export async function loadLocalePack(tag: string): Promise<LocalePack | undefined> {
  const name = localePacks[tag];
  if (locales[tag] || !name || name === "en") return locales[tag];
  const pack: LocalePack = withoutStaleTranslations((await packLoaders[name]()).default, name);
  for (const [alias, shown] of Object.entries(localePacks)) if (shown === name) locales[alias] ??= pack;
  return pack;
}

export const localeChoices: ReadonlyArray<{ code: string; label: string }> = [
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "hi", label: "हिन्दी" },
  { code: "ja", label: "日本語" },
  { code: "pt-br", label: "Português (Brasil)" },
  { code: "zh", label: "简体中文" },
  { code: "zh-tw", label: "繁體中文（台灣）" },
  { code: "uk", label: "Українська" },
  { code: "vi", label: "Tiếng Việt" },
  { code: "tr", label: "Türkçe" },
  { code: "pl", label: "Polski" },
  { code: "ru", label: "Русский" },
  { code: "it", label: "Italiano" },
  { code: "ko", label: "한국어" },
];
