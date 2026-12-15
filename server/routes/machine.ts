// Running this computer as the person's own cloud, from the app instead of a terminal:
//   GET  /api/machine         → { running, address?, name? }  (no key, ever)
//   POST /api/machine/start   → { address, key, name }         the key is shown once, here and nowhere else
//   POST /api/machine/stop    → { running: false }
// Only the person at this computer may do any of it: the machine service accepts a key from anybody who has it, so
// handing one out is an owner's action, never a paired phone's and never a shared client.
import type { MachineHost } from "../machine-host.ts";
import { PASS, type RouteHandler } from "./table.ts";

export function createMachineRoutes(host: MachineHost): RouteHandler {
  return async ({ res, path, method, auth, json, readBody, req }) => {
    if (!path.startsWith("/api/machine")) return PASS;
    if (auth.kind === "session" ? !auth.scopes.includes("admin") : !auth.scopes.includes("admin")) {
      return json(res, 403, { error: "only the person at this computer can run it as a cloud" });
    }
    if (method === "GET" && path === "/api/machine") return json(res, 200, host.state());
    if (method === "POST" && path === "/api/machine/start") {
      let body: unknown = null;
      try { body = await readBody(req, 4_096); } catch { return json(res, 400, { error: "expected a small JSON body" }); }
      const asked = body && typeof body === "object" ? body as { name?: unknown; port?: unknown } : {};
      const name = typeof asked.name === "string" ? asked.name.slice(0, 80) : undefined;
      const port = typeof asked.port === "number" && Number.isInteger(asked.port) && asked.port > 0 && asked.port < 65_536 ? asked.port : undefined;
      try {
        return json(res, 200, await host.start({ ...(name ? { name } : {}), ...(port ? { port } : {}) }));
      } catch (error) {
        return json(res, 500, { error: `could not start the machine service: ${error instanceof Error ? error.message : String(error)}` });
      }
    }
    if (method === "POST" && path === "/api/machine/stop") {
      await host.stop();
      return json(res, 200, { running: false });
    }
    return json(res, 404, { error: "no such machine route" });
  };
}
