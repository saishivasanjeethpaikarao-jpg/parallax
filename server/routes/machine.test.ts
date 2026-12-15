// The app's own way in: start and stop this computer as a cloud, and never hand the key to anybody but the owner.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { json, readBody } from "../harness/http.ts";
import { createMachineHost, type MachineHost } from "../machine-host.ts";
import type { RequestAuth } from "../request-auth.ts";
import { createMachineRoutes } from "./machine.ts";
import { dispatchRoutes } from "./table.ts";

const OWNER: RequestAuth = { kind: "loopback", scopes: ["admin", "client"] };
const PAIRED_PHONE: RequestAuth = { kind: "loopback", scopes: ["client"], trust: "service" };

let host: MachineHost | null = null;
const closers: Array<() => Promise<void>> = [];
afterEach(async () => { for (const close of closers.splice(0)) await close(); await host?.stop(); host = null; });

async function serve(auth: RequestAuth) {
  host = createMachineHost({ bots: () => [{ id: "echo", name: "Echo" }], defaultName: "Sai laptop" });
  const routes = [createMachineRoutes(host)];
  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    try {
      if (!(await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody }))) json(res, 404, { error: "no route" });
    } catch (error) { json(res, 500, { error: String(error) }); }
  };
  const server = createServer((req, res) => void handle(req, res));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  closers.push(() => new Promise((done) => server.close(() => done())));
  const call = async (method: string, path: string, body?: unknown) => {
    const reply = await fetch(`${base}${path}`, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
    return { status: reply.status, body: await reply.json() as Record<string, unknown> };
  };
  return { call };
}

describe("running this computer as a cloud, from the app", () => {
  it("says it is off, starts with a name, and tells the owner the address and the key once", async () => {
    const { call } = await serve(OWNER);
    expect(await call("GET", "/api/machine")).toEqual({ status: 200, body: { running: false } });
    const started = await call("POST", "/api/machine/start", { name: "Old laptop" });
    expect(started.status).toBe(200);
    expect(started.body.address).toMatch(/^http:\/\/[^/]+:\d+$/);
    expect(started.body.name).toBe("Old laptop");
    expect(String(started.body.key)).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    const state = await call("GET", "/api/machine");
    expect(state.body).toEqual({ running: true, address: started.body.address, name: "Old laptop" });
  });

  it("never puts the key in a state read, and drops the whole thing on stop", async () => {
    const { call } = await serve(OWNER);
    const started = await call("POST", "/api/machine/start");
    const state = JSON.stringify(await call("GET", "/api/machine"));
    expect(state).not.toContain(String(started.body.key));
    expect(await call("POST", "/api/machine/stop")).toEqual({ status: 200, body: { running: false } });
    expect(await call("GET", "/api/machine")).toEqual({ status: 200, body: { running: false } });
  });

  it("refuses a paired phone: the key is the owner's to hand out, not a device's", async () => {
    const { call } = await serve(PAIRED_PHONE);
    expect(await call("POST", "/api/machine/start")).toEqual({ status: 403, body: { error: "only the person at this computer can run it as a cloud" } });
    expect(await call("GET", "/api/machine")).toMatchObject({ status: 403 });
    expect(await call("POST", "/api/machine/stop")).toMatchObject({ status: 403 });
  });

  it("answers nothing else under its path", async () => {
    const { call } = await serve(OWNER);
    expect(await call("GET", "/api/machine/anything-else")).toEqual({ status: 404, body: { error: "no such machine route" } });
    expect(await call("POST", "/api/machine/start", { port: "lots" })).toMatchObject({ status: 200 });
  });
});
