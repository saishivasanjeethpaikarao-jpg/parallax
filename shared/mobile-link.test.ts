import { describe, expect, it } from "vitest";
import { appLinkFromUniversal, cleanPairSignIn, pairSignIn, MOBILE_LINK_VERSION, mobileLinkUrl, mobileOpenLink, parseMobileOpenLink, parseMobilePairingLink, parseSignInLink, universalPairLink, universalSignInLink, type MobileLinkPayload } from "./mobile-link.ts";
import { phonePairingLink } from "./pairing-link.ts";

const token = `omb_pair_${"a".repeat(43)}`;
const payload: MobileLinkPayload = {
  v: MOBILE_LINK_VERSION,
  workspace: { name: "My VPS", environmentId: "env_1", kind: "vps" },
  grant: { id: "g1", secret: "s3cret", expiresAt: 1_900_000_000_000 },
  via: [
    { kind: "https", url: "https://vps.example.com" },
    { kind: "relay", base: "https://link.dusk.bot", channel: "abcdefghij", token: "tok_1", key: "k".repeat(43) },
  ],
};

describe("mobile pairing link adapter", () => {
  it("reads a v2 link into the phone's view", () => {
    expect(parseMobilePairingLink(mobileLinkUrl(payload))).toMatchObject({
      v: 2, transport: "https", origin: "https://vps.example.com", credential: "s3cret", name: "My VPS", environmentId: "env_1",
      relay: { base: "https://link.dusk.bot", channel: "abcdefghij", token: "tok_1" }, grantId: "g1", workspaceKind: "vps",
    });
  });

  it("reads a relay-only v2 link", () => {
    const link = mobileLinkUrl({ ...payload, via: [payload.via[1]!] });
    expect(parseMobilePairingLink(link)).toMatchObject({ transport: "relay", relay: { channel: "abcdefghij" } });
    expect(parseMobilePairingLink(link)?.origin).toBeUndefined();
  });

  it("still reads an older server or companion link", () => {
    expect(parseMobilePairingLink(phonePairingLink({ address: "https://vps.example.com", token, name: "Old" })!)).toMatchObject({ v: 1, transport: "https", origin: "https://vps.example.com", credential: token });
    expect(parseMobilePairingLink(phonePairingLink({ address: "192.168.1.4", port: 8810, token, code: "123456" })!)).toMatchObject({ transport: "companion", origin: "http://192.168.1.4:8810", code: "123456" });
  });

  it("refuses malformed links", () => {
    expect(parseMobilePairingLink("duskbot://pair?token=short&address=https://a.b")).toBeNull();
    expect(parseMobilePairingLink(`duskbot://pair?token=${token}`)).toBeNull();
    expect(parseMobilePairingLink("duskbot://pair?m=notjson")).toBeNull();
  });

  it("reads a universal link as the app link it stands for", () => {
    const open = mobileOpenLink({ botId: "nova", threadId: "t-1" });
    expect(appLinkFromUniversal(`https://dusk.bot/m/open?${open.split("?")[1]}`)).toBe(open);
    expect(appLinkFromUniversal(`https://dusk.bot/m/open#${open.split("?")[1]}`)).toBe(open);
    const pair = mobileLinkUrl(payload);
    expect(parseMobilePairingLink(appLinkFromUniversal(`https://dusk.bot/m/pair#${pair.split("?")[1]}`)!)).toMatchObject({ v: 2, credential: "s3cret" });
  });

  it("a pairing secret is only taken from the part of a universal link no web server sees", () => {
    const pair = mobileLinkUrl(payload);
    expect(appLinkFromUniversal(`https://dusk.bot/m/pair?${pair.split("?")[1]}`)).toBeNull();
  });

  it("the desktop's one qr: the app's own link, with the typed code added beside it", () => {
    // This fork pairs on the machine that shows the code, so the QR is the app's own scheme rather than a page on
    // somebody's website, and the typed code rides beside the pairing offer for a phone that has to enter it by hand.
    const link = universalPairLink(mobileLinkUrl(payload), "ABCD-EFGH-JKLM");
    expect(link.startsWith("duskbot://pair?m=")).toBe(true);
    expect(link.endsWith("&c=ABCDEFGHJKLM")).toBe(true);
    expect(parseMobilePairingLink(link)).toMatchObject({ v: 2, credential: "s3cret" });
    expect(parseMobilePairingLink(`https://dusk.bot/m/pair?${mobileLinkUrl(payload).split("?")[1]}`)).toBeNull();
    expect(universalPairLink(mobileLinkUrl(payload), null)).not.toContain("c=");
  });

  it("a dusk cloud's qr opens the app's log in with the email filled in", () => {
    const link = universalSignInLink("a+b@example.test");
    expect(link).toBe("https://dusk.bot/m/signin#email=a%2Bb%40example.test");
    expect(appLinkFromUniversal(link)).toBe("duskbot://signin?email=a%2Bb%40example.test");
    expect(parseSignInLink(link)).toEqual({ email: "a+b@example.test" });
    expect(parseSignInLink("duskbot://signin")).toEqual({ email: "" });
    // the code's account service rides along, so a phone on the other one can follow it
    expect(universalSignInLink("a@b.test", "ABCD-EFGH", "https://preview.dusk.bot")).toBe("https://dusk.bot/m/signin#c=ABCDEFGH&email=a%40b.test&s=preview");
    expect(parseSignInLink(universalSignInLink("a@b.test", "ABCD-EFGH", "https://preview.dusk.bot"))).toEqual({ email: "a@b.test", code: "ABCDEFGH", service: "preview" });
    expect(parseSignInLink(universalSignInLink("a@b.test", "ABCD-EFGH", "https://dusk.bot"))).toMatchObject({ service: "production" });
    expect(universalSignInLink("a@b.test", null, "http://127.0.0.1:9000")).toBe("https://dusk.bot/m/signin#email=a%40b.test");
    expect(parseSignInLink("duskbot://signin?s=elsewhere")).toEqual({ email: "" });
    expect(parseSignInLink(universalSignInLink(null))).toEqual({ email: "" });
    expect(parseSignInLink("duskbot://signin?email=not-an-email")).toEqual({ email: "" });
    expect(appLinkFromUniversal("https://dusk.bot/m/signin?email=a@b.c"), "the email stays where no server sees it").toBeNull();
    expect(parseSignInLink("duskbot://pair?m=x")).toBeNull();
    expect(parseSignInLink("https://evil.example/m/signin#email=a@b.c")).toBeNull();
  });

  it("a signed-in desktop's pairing qr never carries an account sign-in", () => {
    // scanning a code must not sign a phone in to anybody's account: the fork's QR carries the pairing and the typed
    // code, and the account sign-in it is handed is dropped rather than written into the link
    const link = universalPairLink("duskbot://pair?m=abc", "ABCD-EFGH-JKLM", { code: "WXYZ-QRST", email: "o@b.test", serviceOrigin: "https://dusk.bot" });
    expect(link).toBe("duskbot://pair?m=abc&c=ABCDEFGHJKLM");
    expect(pairSignIn(link)).toBeNull();
    const real = universalPairLink(mobileLinkUrl(payload), null, { code: "WXYZQRST", email: "o@b.test" });
    // the link is the app's own scheme now, so it is read as one rather than unwrapped from a website address
    expect(parseMobilePairingLink(real), "apps that predate it still pair").toEqual(parseMobilePairingLink(mobileLinkUrl(payload)));
    expect(parseMobilePairingLink(mobileLinkUrl(payload))).not.toBeNull();
    expect(pairSignIn(universalPairLink("duskbot://pair?m=abc", null))).toBeNull();
    const carried = cleanPairSignIn({ code: "wxyz-qrst", email: " o@b.test ", serviceOrigin: "https://preview.dusk.bot" });
    expect(carried).toEqual({ code: "WXYZQRST", email: "o@b.test", service: "preview" });
    const withSignIn = mobileLinkUrl({ ...payload, signIn: carried! });
    expect(parseMobilePairingLink(withSignIn)?.signIn).toEqual(carried);
    expect(pairSignIn(withSignIn)).toEqual(carried);
  });

  it("a dusk cloud's qr names the cloud it was drawn on, and only a dusk cloud's own address", () => {
    const cloud = "https://d0123456789abcdef0123.dusk.bot";
    const link = universalSignInLink("a@b.test", "ABCD-EFGH", "https://dusk.bot", cloud);
    expect(parseSignInLink(link)).toEqual({ email: "a@b.test", code: "ABCDEFGH", service: "production", cloud });
    expect(universalSignInLink("a@b.test", null, null, "https://evil.example")).toBe("https://dusk.bot/m/signin#email=a%40b.test");
    expect(parseSignInLink(`duskbot://signin?email=a@b.test&o=${encodeURIComponent("https://evil.example")}`)).toEqual({ email: "a@b.test" });
  });

  it("a dusk cloud's qr with a desktop's code carries it beside the email, after the # where no server sees it", () => {
    const link = universalSignInLink("a@example.test", "ABCD-EFGH");
    expect(link).toBe("https://dusk.bot/m/signin#c=ABCDEFGH&email=a%40example.test");
    expect(parseSignInLink(link)).toEqual({ email: "a@example.test", code: "ABCDEFGH" });
    expect(parseSignInLink("duskbot://signin?c=abcdefgh")).toEqual({ email: "", code: "ABCDEFGH" });
    expect(parseSignInLink("duskbot://signin?c=ABCD1234"), "never a code with digits").toEqual({ email: "" });
    expect(parseSignInLink("duskbot://signin?c=ABCDEFGHJKLM"), "nor a computer's 12").toEqual({ email: "" });
  });

  it("leaves every other address alone", () => {
    for (const link of ["https://dusk.bot/", "https://dusk.bot/pricing", "https://dusk.bot/m/buy?x=1", "https://evil.example/m/open?bot=a", "http://dusk.bot/m/open?bot=a", "https://user@dusk.bot/m/open?bot=a", "duskbot://open?bot=a", "not a link"]) {
      expect(appLinkFromUniversal(link)).toBeNull();
    }
  });

  it("round-trips an open link", () => {
    const target = { environmentId: "env_1", botId: "nova", threadId: "t-1", view: "computer" as const };
    expect(parseMobileOpenLink(mobileOpenLink(target))).toEqual(target);
    expect(parseMobileOpenLink("duskbot://open?view=nope&bot=a b")).toEqual({});
  });
});
