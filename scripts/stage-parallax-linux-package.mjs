// Set up the private fork's packaging on its own runner checkout. Exact substitutions keep upstream
// packaging and tests intact, while the Parallax DEB uses its own path, launcher, and AppArmor profile.
import { readFileSync, writeFileSync } from "node:fs";

function replace(file, replacements) {
  const original = readFileSync(file, "utf8");
  let text = original;
  for (const [from, to] of replacements) {
    if (!text.includes(from)) throw new Error(`${file}: packaging source changed (${from})`);
    text = text.replaceAll(from, to);
  }
  writeFileSync(file, text);
}

replace("build/electron-builder.yml", [
  ["executableName: duskbot", "executableName: parallax"],
  ["Name: dusk bot", "Name: Parallax"],
  ["to: duskbot-browser.apparmor", "to: parallax-browser.apparmor"],
]);
replace("build/linux-after-install.sh", [
  ['/opt/dusk-bot', '/opt/Parallax'],
  ['duskbot-browser', 'parallax-browser'],
]);
replace("build/linux-after-remove.sh", [
  ['--remove duskbot ', '--remove parallax '],
  ['/opt/dusk-bot/duskbot', '/opt/Parallax/parallax'],
  ['/usr/bin/duskbot', '/usr/bin/parallax'],
  ['duskbot-browser', 'parallax-browser'],
]);
replace("build/linux-dusk-browser.apparmor", [
  ['/opt/dusk-bot', '/opt/Parallax'],
  ['profile duskbot-browser ', 'profile parallax-browser '],
]);
