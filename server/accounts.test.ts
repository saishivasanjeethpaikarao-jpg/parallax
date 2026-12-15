// The test that has to fail loudly: one account's key must never open another account's saved login. It comes before
// any vault UI, because a vault that leaks between a father and his son is worse than no vault.
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loginPlace } from "../shared/logins.ts";
import { Accounts } from "./accounts.ts";
import { decryptBrowserState } from "./browser-sites.ts";
import { LOGINS_FILE, LOGINS_KEY_FILE } from "./login-store.ts";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "parallax-accounts-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const SECRET = "fake-OnlyForTests-1";
const PLACE = loginPlace("example.test");

describe("accounts on a machine anyone can use", () => {
  it("makes the first account the admin and everyone after it a user, with nobody special-cased", () => {
    const accounts = new Accounts({ dataDir: dir });
    const first = accounts.create({ name: "Sai", password: "a-good-password" });
    const second = accounts.create({ name: "Father", password: "another-password" });
    const third = accounts.create({ name: "Anyone", password: "third-password" });
    expect(first.role).toBe("admin");
    expect(second.role).toBe("user");
    expect(third.role).toBe("user");
    expect(accounts.admin()?.id).toBe(first.id);
    expect(accounts.list().map((account) => account.name)).toEqual(["Sai", "Father", "Anyone"]);
  });

  it("never stores the password itself, and only the right password opens an account", () => {
    const accounts = new Accounts({ dataDir: dir });
    const account = accounts.create({ name: "Sai", password: "a-good-password" });
    const raw = readFileSync(join(dir, "accounts", "accounts.json"), "utf8");
    expect(raw).not.toContain("a-good-password");
    expect(statSync(join(dir, "accounts", "accounts.json")).mode & 0o777).toBe(0o600);
    expect(accounts.verify(account.id, "a-good-password")).toBe(true);
    expect(accounts.verify(account.id, "a-good-passwore")).toBe(false);
    expect(accounts.verify(account.id, "short")).toBe(false);
    expect(accounts.verify("someone-else", "a-good-password")).toBe(false);
  });

  it("asks for a password a person can actually type, and refuses a name-less account", () => {
    const accounts = new Accounts({ dataDir: dir });
    expect(() => accounts.create({ name: "Sai", password: "short" })).toThrow(/at least 8/u);
    expect(() => accounts.create({ name: "   ", password: "a-good-password" })).toThrow(/needs a name/u);
  });

  it("keeps each account's saved logins in its own folder, under its own key", () => {
    const accounts = new Accounts({ dataDir: dir });
    const sai = accounts.create({ name: "Sai", password: "a-good-password" });
    const father = accounts.create({ name: "Father", password: "another-password" });
    expect(accounts.dataDir(sai.id)).not.toBe(accounts.dataDir(father.id));

    const saved = accounts.vault(sai.id).create({ ...PLACE, username: "sai", password: SECRET, source: "settings", bots: "all" });
    expect(accounts.vault(sai.id).list().map((login) => login.id)).toContain(saved.id);
    expect(accounts.vault(father.id).list()).toEqual([]);
    expect(accounts.vault(father.id).get(saved.id)).toBeNull();
  });

  it("makes one account's key useless against another account's file", () => {
    const accounts = new Accounts({ dataDir: dir });
    const sai = accounts.create({ name: "Sai", password: "a-good-password" });
    const father = accounts.create({ name: "Father", password: "another-password" });
    accounts.vault(sai.id).create({ ...PLACE, username: "sai", password: SECRET, source: "settings", bots: "all" });
    // the father's own vault has its own login, so both key files exist and can be compared
    accounts.vault(father.id).create({ ...loginPlace("father.test"), username: "father", password: "fake-FatherOnly-2", source: "settings", bots: "all" });

    const saiKey = readFileSync(join(accounts.dataDir(sai.id), LOGINS_KEY_FILE), "utf8").trim();
    const fatherKey = readFileSync(join(accounts.dataDir(father.id), LOGINS_KEY_FILE), "utf8").trim();
    expect(saiKey).not.toBe(fatherKey);

    const saiFile = readFileSync(join(accounts.dataDir(sai.id), LOGINS_FILE));
    // the right key opens it
    expect(decryptBrowserState(saiFile, saiKey)).toContain("example.test");
    // the other account's key does not, and neither does the other account's store
    expect(() => decryptBrowserState(saiFile, fatherKey)).toThrow();
    expect(JSON.stringify(accounts.vault(father.id).list())).not.toContain("example.test");
  });

  it("refuses to hand a vault to an id that names no account", () => {
    const accounts = new Accounts({ dataDir: dir });
    accounts.create({ name: "Sai", password: "a-good-password" });
    expect(() => accounts.vault("not-an-account")).toThrow(/no account/u);
    expect(() => accounts.vault("")).toThrow();
  });

  it("does not leave one account's file readable by the others", () => {
    const accounts = new Accounts({ dataDir: dir });
    const sai = accounts.create({ name: "Sai", password: "a-good-password" });
    accounts.vault(sai.id).create({ ...PLACE, username: "sai", password: SECRET, source: "settings", bots: "all" });
    const files = readdirSync(accounts.dataDir(sai.id));
    expect(files).toContain(LOGINS_FILE);
    for (const file of files) {
      const mode = statSync(join(accounts.dataDir(sai.id), file)).mode & 0o777;
      expect(mode & 0o077, `${file} must not be group or world readable`).toBe(0);
    }
  });
});
