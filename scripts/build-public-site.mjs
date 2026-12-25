// Copies only customer-facing files into the folder that gets published to oceanofink.com.
// Usage: node scripts/build-public-site.mjs _site
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.resolve(process.argv[2] || "_site");
const hiddenFolders = ["_backstage", "agents", "docs", "tools", "scripts", "tests", "command-center", "layers", "node_modules", "_site"];
const hiddenFiles = [/\.md$/i, /\.jsx$/i, /^_config\.yml$/, /^package(-lock)?\.json$/, /^data\/(emerging-trend-radar|studio-resources)\.json$/, /^resume-tester-clean\/(TESTER-HANDOFF|e2e-.*)\.txt$/];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let count = 0;
const copy = (dir = "") => {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const relative = path.posix.join(dir, entry.name);
    if (entry.name.startsWith(".") || (!dir && hiddenFolders.includes(entry.name)) || path.join(root, relative) === out) continue;
    if (entry.isDirectory()) copy(relative);
    else if (!hiddenFiles.some(rule => rule.test(relative))) {
      fs.mkdirSync(path.join(out, dir), { recursive: true });
      fs.copyFileSync(path.join(root, relative), path.join(out, relative));
      count += 1;
    }
  }
};
copy();
console.log(`Public files ready: ${count}`);
