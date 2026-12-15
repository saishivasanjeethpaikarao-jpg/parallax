// Parallax and the original dusk bot can be installed on one machine. This is the proof that they do not fight:
// separate data folders, separate lease records, separate ports, and neither refuses to start because the other is up.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { DESKTOP_PORTS } from "./desktop-ports.mjs";
import { acquireDataDirLease } from "./data-dir-lease.mjs";
import { defaultDataDir, previousDataDir, SERVER_CHILD_DIR, SERVER_LEASE_NAME } from "./legacy-names.mjs";
import { pickServerPort, portTaken } from "./server-port.mjs";

const home = () => mkdtempSync(path.join(tmpdir(), "parallax-independence-"));

const listen = (port) => new Promise((resolve, reject) => {
  const server = createServer(() => {});
  server.once("error", reject);
  server.listen(port, "127.0.0.1", () => resolve(server));
});

test("Parallax keeps its own data folder, not the original app's", () => {
  const root = home();
  try {
    assert.equal(defaultDataDir(root), path.join(root, ".parallax"));
    assert.equal(previousDataDir(root), path.join(root, ".duskbot"));
    assert.notEqual(defaultDataDir(root), previousDataDir(root), "the original app's folder is never adopted");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("its lease and child records are its own, so the other app's records mean nothing here", () => {
  assert.equal(SERVER_LEASE_NAME, "parallax-server.lease");
  assert.equal(SERVER_CHILD_DIR, ".parallax-server-child");
  // the original app's names, which a shared folder would have made us honour
  assert.notEqual(SERVER_LEASE_NAME, "openmausbot-server.lease");
  assert.notEqual(SERVER_CHILD_DIR, ".openmausbot-server-child");
});

test("both apps take their own folder at the same time: neither lease blocks the other", () => {
  const root = home();
  try {
    const parallaxDir = defaultDataDir(root);
    const originalDir = previousDataDir(root);
    const parallax = acquireDataDirLease(parallaxDir);
    // the original app, as it behaves: its own folder, its own record name
    const original = acquireDataDirLease(originalDir);
    assert.notEqual(parallaxDir, originalDir);
    assert.deepEqual(readdirSync(parallaxDir).filter((name) => name.includes("lease")), [SERVER_LEASE_NAME]);
    assert.deepEqual(readdirSync(originalDir).filter((name) => name.includes("lease")), [SERVER_LEASE_NAME]);
    assert.equal(parallax.release(), true);
    assert.equal(original.release(), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("Parallax opens on its own port range and steps aside from a port already in use", async () => {
  assert.ok(!DESKTOP_PORTS.includes(8799), "8799 is the original app's; Parallax does not start there");
  const held = await listen(DESKTOP_PORTS[0]);
  try {
    const { port, busy } = await pickServerPort(DESKTOP_PORTS, { stranded: async () => null });
    assert.equal(busy[0], DESKTOP_PORTS[0], "the port in use is reported, not assumed free");
    assert.notEqual(port, DESKTOP_PORTS[0]);
    assert.equal(await portTaken(DESKTOP_PORTS[0]), true);
  } finally {
    await new Promise((resolve) => held.close(resolve));
  }
});
