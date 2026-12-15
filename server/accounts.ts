// Accounts on this machine: one owner, one or more members, each with a folder of their own. Slice one keeps the
// smallest thing that can be true: an account has an id, a name, a role and a way in, and its data lives under its own
// directory, so isolation between two people is a property of the filesystem rather than a filter someone can forget.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { writeFileAtomic } from "./atomic.ts";
import { LoginStore } from "./login-store.ts";

export const ACCOUNTS_FILE = "accounts.json";

const accountSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{6,64}$/u),
  name: z.string().min(1).max(80),
  role: z.enum(["owner", "member"]),
  /** A six-digit code, salted and hashed. The code itself is never stored and never logged. */
  code: z.object({ salt: z.string().regex(/^[0-9a-f]{32}$/u), hash: z.string().regex(/^[0-9a-f]{64}$/u) }),
  createdAt: z.number(),
});
const fileSchema = z.object({ version: z.literal(1), accounts: z.array(accountSchema) });

export type AccountRole = "owner" | "member";
export interface Account { id: string; name: string; role: AccountRole; createdAt: number }

const hash = (code: string, salt: string) => createHash("sha256").update(`${salt}:${code}`).digest("hex");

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
    return this.read().accounts.map(({ code: _code, ...rest }) => rest);
  }

  find(id: string): Account | undefined {
    return this.list().find((account) => account.id === id);
  }

  /** The person who set this machine up. There is exactly one, and only they can add anyone else. */
  owner(): Account | undefined {
    return this.list().find((account) => account.role === "owner");
  }

  /** Creates an account with a six-digit code. The first account is the owner; later ones are members. */
  create(input: { name: string; code: string }): Account {
    const name = input.name.trim();
    if (!name) throw new Error("an account needs a name");
    if (!/^\d{6}$/u.test(input.code)) throw new Error("the code is six digits");
    const data = this.read();
    const role: AccountRole = data.accounts.some((account) => account.role === "owner") ? "member" : "owner";
    const salt = randomBytes(16).toString("hex");
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "").slice(0, 40) || "person"}-${randomBytes(3).toString("hex")}`;
    const account = { id, name, role, code: { salt, hash: hash(input.code, salt) }, createdAt: this.now() } as const;
    this.write({ version: 1, accounts: [...data.accounts, account] });
    mkdirSync(this.dataDir(id), { recursive: true, mode: 0o700 });
    return { id, name, role, createdAt: account.createdAt };
  }

  /** Whether a typed code is this account's. Constant time, so a wrong code learns nothing from the timing. */
  verify(id: string, code: string): boolean {
    const account = this.read().accounts.find((entry) => entry.id === id);
    if (!account || !/^\d{6}$/u.test(code)) return false;
    const given = Buffer.from(hash(code, account.code.salt), "hex");
    const held = Buffer.from(account.code.hash, "hex");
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
