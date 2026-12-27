import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const paths = readdirSync("web")
  .filter(
    (p) =>
      p !== "sw.js" &&
      /\.(js|css|woff2|svg|png|webp|webmanifest|txt|html|json)$/.test(p),
  )
  .sort();
const file = "web/sw.js";
const current = readFileSync(file, "utf8");
const source = current
  .replace(/^const RELEASE = .*;$/m, 'const RELEASE = "";')
  .replace(/^const FILES = .*;$/m, "const FILES = [];");
const hash = createHash("sha256").update(source);
for (const path of paths) hash.update(path).update(readFileSync("web/" + path));
const version = hash.digest("hex").slice(0, 16);
const updated = source
  .replace('const RELEASE = "";', 'const RELEASE = "' + version + '";')
  .replace(
    "const FILES = [];",
    "const FILES = " + JSON.stringify(paths.map((p) => "/" + p)) + ";",
  );
if (updated !== current) {
  if (process.argv.includes("--check"))
    throw Error("Refresh the offline file list with npm run mobile");
  writeFileSync(file, updated);
}
console.log("Offline files verified:", paths.length);
