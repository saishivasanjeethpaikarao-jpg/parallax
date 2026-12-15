// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ state: { config: { cloudHome: true, botLimit: 12 } as Record<string, unknown>, bots: [] as unknown[] } }));
vi.mock("@/state/store", () => ({ useStore: () => ({ state: fixture.state, dispatch: vi.fn() }) }));
vi.mock("./Avatar", () => ({ MausAvatar: () => createElement("i", { "data-mark": "" }) }));
vi.mock("@/lib/app-links", async (original) => ({ ...await original<typeof import("@/lib/app-links")>(), openExternalLink: vi.fn(async () => {}) }));

import { botLimitShown, closeBotLimit, showBotLimit } from "@/lib/bot-limit";
import { openExternalLink } from "@/lib/app-links";
import { setLocale } from "@/lib/i18n";
import { BotLimitPopup } from "./BotLimitPopup";

const STARTER = { tier: "starter", resetsAt: 1, meters: [], upgrades: [{ tier: "pro", amount: 4900 }, { tier: "max", amount: 9900 }] };
const made = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `b${i}` }));

let root: Root;
let host: HTMLElement;
const dialog = () => document.querySelector<HTMLElement>("[data-bot-limit-popup]");
const buttons = () => [...dialog()!.querySelectorAll("button")].map((node) => node.textContent?.trim() || node.getAttribute("aria-label"));
const press = (label: string, within: ParentNode = document) => act(async () => {
  [...within.querySelectorAll("button")].find((node) => node.textContent?.trim() === label || node.getAttribute("aria-label") === label)!.click();
});
const key = (name: string, init: KeyboardEventInit = {}) => act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init })); });

function bridge(snapshot: Record<string, unknown>) {
  return {
    state: vi.fn(async () => snapshot),
    manage: vi.fn(async () => {}),
    upgradePreview: vi.fn(async (plan: string) => ({ outcome: "preview", preview: { plan, trial: false, price: 4900, chargeNow: 3400, tax: 0 } })),
    upgrade: vi.fn(async (plan: string) => ({ outcome: "upgraded", tier: plan })),
  };
}
async function open(plan?: ReturnType<typeof bridge>) {
  (window as unknown as { duskDesktop?: unknown }).duskDesktop = plan ? { cloudPlan: plan } : undefined;
  await act(async () => { root.render(createElement(BotLimitPopup)); });
  await act(async () => { showBotLimit(); });
  await act(async () => {});
}

beforeEach(() => {
  setLocale("en");
  fixture.state = { config: { cloudHome: true, botLimit: 12 }, bots: made(12) };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => { closeBotLimit(); root.unmount(); });
  host.remove();
  delete (window as unknown as { duskDesktop?: unknown }).duskDesktop;
});

describe("the bot limit popup", () => {
  it("shows nothing until something opens it", async () => {
    await act(async () => { root.render(createElement(BotLimitPopup)); });
    expect(dialog()).toBeNull();
  });

  it("says this computer is at its bot limit, in plain words, and offers nothing to buy", async () => {
    await open(bridge({ status: "paid", tier: "starter", usage: STARTER }));
    expect(dialog()!.getAttribute("aria-modal")).toBe("true");
    expect(dialog()!.querySelector("h2")?.textContent).toBe("This computer is at its 12-bot limit");
    expect(dialog()!.querySelector("p")?.textContent).toBe("Every bot you have keeps working. This build has nothing to buy, so the limit stays as it is.");
    expect(buttons()).toEqual(["Got it", "Close"]);
    expect(document.activeElement?.textContent).toBe("Got it");
    for (const word of ["Upgrade", "$49", "starter", "plan"]) expect(dialog()!.textContent).not.toContain(word);
  });

  it("closes on Got it, and the next press opens it again", async () => {
    const plan = bridge({ status: "paid", tier: "starter", usage: STARTER });
    await open(plan);
    await press("Got it");
    expect(botLimitShown()).toBe(false);
    expect(plan.upgradePreview, "nothing is bought here").not.toHaveBeenCalled();
    await act(async () => { showBotLimit(); });
    expect(dialog()).not.toBeNull();
  });

  it("never previews or buys an upgrade, whatever the plan says", async () => {
    const plan = bridge({ status: "paid", tier: "starter", usage: STARTER });
    await open(plan);
    expect(dialog()!.querySelector('[role="alertdialog"]')).toBeNull();
    expect(plan.upgradePreview).not.toHaveBeenCalled();
    expect(plan.upgrade).not.toHaveBeenCalled();
  });

  it("a template too big for the room left says so, and doesn't claim the limit is reached", async () => {
    fixture.state = { config: { cloudHome: true, botLimit: 12 }, bots: made(11) };
    await open(bridge({ status: "paid", tier: "starter", usage: STARTER }));
    expect(dialog()!.querySelector("h2")?.textContent).toBe("That is more bots than this computer has room for");
  });

  it("in a browser tab, with no bridge, says the same thing and offers nothing", async () => {
    await open();
    expect(dialog()!.querySelector("p")?.textContent).toBe("Every bot you have keeps working. This build has nothing to buy, so the limit stays as it is.");
    expect(buttons()).toEqual(["Got it", "Close"]);
    expect(openExternalLink).not.toHaveBeenCalled();
  });

  it("on a person's other Cloud, which only reads its plan, says the same and closes on Got it", async () => {
    const plan = bridge({ status: "paid", tier: "starter" });
    await open(plan);
    expect(buttons()).toEqual(["Got it", "Close"]);
    await press("Got it");
    expect(plan.manage).not.toHaveBeenCalled();
    expect(botLimitShown()).toBe(false);
  });

  it.each([["Got it"], ["Close"]])("%s closes it, and the next press opens it again", async (label) => {
    await open(bridge({ status: "paid", tier: "starter", usage: STARTER }));
    await press(label);
    expect(dialog()).toBeNull();
    await act(async () => { showBotLimit(); });
    expect(dialog()).not.toBeNull();
  });

  it("Escape closes it, and Tab stays inside", async () => {
    await open(bridge({ status: "paid", tier: "starter", usage: STARTER }));
    await key("Tab");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
    await key("Tab", { shiftKey: true });
    await key("Tab", { shiftKey: true });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
    await key("Escape");
    expect(botLimitShown()).toBe(false);
  });

  it("has no confirmation to step aside for, because nothing is bought", async () => {
    await open(bridge({ status: "paid", tier: "starter", usage: STARTER }));
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    await key("Escape");
    expect(botLimitShown()).toBe(false);
  });
});
