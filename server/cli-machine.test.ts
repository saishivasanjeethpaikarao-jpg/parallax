import { describe, expect, it } from "vitest";

import { machineLines } from "./cli-machine.ts";
import { parseArgs } from "./cli.ts";

describe("parallax machine", () => {
  it("prints the address, the key and what to do with them, with no account or provider in the words", () => {
    const lines = machineLines({ address: "http://192.168.1.20:18799", key: "abc123" }).join("\n");
    expect(lines).toContain("Address: http://192.168.1.20:18799");
    expect(lines).toContain("Key:     abc123");
    expect(lines).toContain("Settings, Your cloud, Add a cloud");
    expect(lines).toContain("Ctrl-C");
    for (const word of ["dusk cloud", "plan", "subscribe", "account", "sign in", "$"]) expect(lines.toLowerCase()).not.toContain(word);
  });

  it("is a command, and takes the port and the name it should use", () => {
    const options = parseArgs(["machine", "--machine-port", "18799", "--machine-name", "old laptop"], {});
    expect("error" in options).toBe(false);
    if ("error" in options) return;
    expect(options.command).toBe("machine");
    expect(options.machinePort).toBe(18799);
    expect(options.machineName).toBe("old laptop");
  });

  it("runs with no port and no name, and asks the system for a free port", () => {
    const options = parseArgs(["machine"], {});
    if ("error" in options) throw new Error(options.error);
    expect(options.command).toBe("machine");
    expect(options.machinePort).toBeUndefined();
    expect(options.machineName).toBeUndefined();
  });
});
