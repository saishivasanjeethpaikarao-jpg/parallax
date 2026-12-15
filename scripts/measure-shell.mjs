// What a person waits on before the chat can paint, measured from a build rather than estimated: the renderer's whole
// JavaScript, the bytes the first screen needs before it renders anything (the entry module and what the page
// preloads), the largest chunks, and how long V8 takes to parse the first-screen set. Run it on an extracted package,
// the way `pnpm build` cannot be run everywhere:
//
//   dpkg-deb -x Parallax-<version>-amd64.deb /tmp/pkg
//   node scripts/measure-shell.mjs /tmp/pkg/opt/Parallax/resources/ui
//
// Every number is a file on disk, so two builds can be compared directly.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Script } from "node:vm";

const dir = process.argv[2];
if (!dir) {
  console.error("usage: node scripts/measure-shell.mjs <resources/ui>");
  process.exit(2);
}

const mb = (bytes) => `${(bytes / 1048576).toFixed(2)} MB`;
const files = [];
const walk = (at) => {
  for (const entry of readdirSync(at, { withFileTypes: true })) {
    const path = join(at, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.name.endsWith(".js")) files.push({ path, bytes: statSync(path).size });
  }
};
walk(dir);

const html = readFileSync(join(dir, "index.html"), "utf8");
const entry = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((match) => match[1]);
const preloads = [...html.matchAll(/<link rel="modulepreload"[^>]*href="([^"]+)"/g)].map((match) => match[1]);
const firstScreen = [...new Set([...entry, ...preloads])].map((href) => join(dir, href.replace(/^\//, "")));

let firstBytes = 0;
let parseMs = 0;
for (const file of firstScreen) {
  let source;
  try {
    source = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  firstBytes += Buffer.byteLength(source);
  const started = process.hrtime.bigint();
  // Parse only: the browser compiles the same source before it runs, and this is that cost without a browser here.
  try {
    new Script(source, { filename: file });
  } catch {
    // A module cannot be parsed as a script (top-level import): its size still counts, its parse time is not measured.
  }
  parseMs += Number(process.hrtime.bigint() - started) / 1e6;
}

const total = files.reduce((sum, file) => sum + file.bytes, 0);
const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 6);

console.log(`renderer: ${files.length} JS files, ${mb(total)} in total`);
console.log(`first screen: ${firstScreen.length} files, ${mb(firstBytes)} before it renders, parse ${parseMs.toFixed(0)} ms`);
for (const file of firstScreen) {
  const size = files.find((one) => one.path === file)?.bytes ?? 0;
  console.log(`  ${mb(size)} ${file.slice(dir.length + 1)}`);
}
console.log("largest chunks:");
for (const file of largest) console.log(`  ${mb(file.bytes)} ${file.path.slice(dir.length + 1)}`);
