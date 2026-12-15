// Feed back source coordinates and TypeScript diagnostic codes, not compiler messages or raw logs.
import { appendFileSync, readFileSync } from "node:fs";
const output = process.env.GITHUB_OUTPUT;
if (!output || !process.argv[2]) throw Error("Expected a runner output path and compiler log path");
const raw = readFileSync(process.argv[2], "utf8");
const diagnostics = [];
for (const line of raw.split(/\r?\n/)) {
  const match = /^((?:src|server|shared|apps|scripts)\/[\w./-]+)\((\d+),(\d+)\): error (TS\d+):/.exec(line);
  if (!match || match[1].split("/").includes("..")) continue;
  diagnostics.push(`${match[1]}:${match[2]}:${match[3]}:${match[4]}`);
  if (diagnostics.length >= 80) break;
}
appendFileSync(output, `types=${diagnostics.join(";")}\n`);
