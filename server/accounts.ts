// Accounts on this machine: anyone can create one, each with a folder of their own. It is an ordinary app: the first
// account created is the admin, everyone after it is a normal user, and nobody is special-cased. What matters is that
// isolation is a property of the filesystem rather than a filter someone can forget: an account's bots, notes and
// saved logins live under its own directory, behind its own key.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { writeFileAtomic } from "./atomic.ts";
import { LoginStore } from "./login-store.ts";

export const ACCOUNTS_FILE = "accounts.json";

const accountSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{6,64}$/u),
  name: z.string().min(1).max(80),
  role: z.enum(["admin", "user"]),
  /** The password they chose, salted and stretched with scrypt. The password itself is never stored and never logged. */
  password: z.object({ salt: z.string().regex(/^[0-9a-f]{32}$/u), hash: z.string().regex(/^[0-9a-f]{64}$/u) }),
  createdAt: z.number(),
});
const fileSchema = z.object({ version: z.literal(1), accounts: z.array(accountSchema) });

export type AccountRole = "admin" | "user";
export interface Account { id: string; name: string; role: AccountRole; createdAt: number }

/** scrypt, because this is a password a person chose rather than a code a machine generated: 16 MB of work per guess. */
const stretch = (password: string, salt: string) => scryptSync(password, salt, 32, { N: 16_384, r: 8, p: 1 }).toString("hex");
export const PASSWORD_MIN = 8;

export class Accounts {
  private readonly root: string;
  private readonly file: string;
  private readonly now: () => number;
  private cache: z.infer<typeof fileSchema> | null = null;
  private readonly vaults = new Map<string, LoginStore>();

  constructor(options: { dataDir: string; now?: () => number }) {
    this.root = join(options.dataDir, "accounts");
    this.file = join(this.root, ACCOUNTS_FILE);
    this.now = options.now ?? Date.now;
  }

  /** The folder an account owns: its saved logins, its notes, its bots' data. Nothing here is shared between accounts. */
  dataDir(id: string): string {
    return join(this.root, id);
  }

  /** One vault per account, rooted in that account's folder, so two accounts never share a key file. An id that names
   * no account gets nothing: a route that passes a stale or invented id cannot conjure a vault to read or write. */
  vault(id: string): LoginStore {
    if (!this.find(id)) throw new Error(`no account ${id}`);
    const existing = this.vaults.get(id);
    if (existing) return existing;
    const store = new LoginStore({ dataDir: this.dataDir(id), now: this.now });
    this.vaults.set(id, store);
    return store;
  }

  list(): Account[] {
    return this.read().accounts.map(({ password: _password, ...rest }) => rest);
  }

  find(id: string): Account | undefined {
    return this.list().find((account) => account.id === id);
  }

  /** The account that created this machine's first account: the admin, and the only one who can remove others. */
  admin(): Account | undefined {
    return this.list().find((account) => account.role === "admin");
  }

  /** Creates an account with a password they chose. The first account on a machine is the admin, the rest are users,
   * and anyone can create one from inside the app. No email, no verification: this runs on their own machine. */
  create(input: { name: string; password: string }): Account {
    const name = input.name.trim();
    if (!name) throw new Error("an account needs a name");
    if (input.password.length < PASSWORD_MIN) throw new Error(`the password is at least ${PASSWORD_MIN} characters`);
    const data = this.read();
    const role: AccountRole = data.accounts.some((account) => account.role === "admin") ? "user" : "admin";
    const salt = randomBytes(16).toString("hex");
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "").slice(0, 40) || "person"}-${randomBytes(3).toString("hex")}`;
    const account: z.infer<typeof accountSchema> = { id, name, role, password: { salt, hash: stretch(input.password, salt) }, createdAt: this.now() };
    this.write({ version: 1, accounts: [...data.accounts, account] });
    mkdirSync(this.dataDir(id), { recursive: true, mode: 0o700 });
    return { id, name, role, createdAt: account.createdAt };
  }

  /** Whether a typed password is this account's. Constant time, so a wrong guess learns nothing from the timing. */
  verify(id: string, password: string): boolean {
    const account = this.read().accounts.find((entry) => entry.id === id);
    if (!account || password.length < PASSWORD_MIN) return false;
    const given = Buffer.from(stretch(password, account.password.salt), "hex");
    const held = Buffer.from(account.password.hash, "hex");
    return given.length === held.length && timingSafeEqual(given, held);
  }

  private read(): z.infer<typeof fileSchema> {
    if (this.cache) return this.cache;
    let data: z.infer<typeof fileSchema> = { version: 1, accounts: [] };
    try {
      data = fileSchema.parse(JSON.parse(readFileSync(this.file, "utf8")));
    } catch {
      data = { version: 1, accounts: [] };
    }
    this.cache = data;
    return data;
  }

  private write(next: z.infer<typeof fileSchema>): void {
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    writeFileAtomic(this.file, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
    this.cache = next;
  }
}
