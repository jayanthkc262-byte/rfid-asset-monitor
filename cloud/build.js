// Bundle the same local web files for a standalone Cloudflare module worker.
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import { extname } from "node:path";
const read = (p) => readFileSync(p, "utf8");
const types = {
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".json": "application/json",
};
const assets = {};
for (const file of readdirSync("web")) {
  const type = types[extname(file)];
  if (!type) throw Error(file);
  assets["/" + file] = [type, readFileSync("web/" + file).toString("base64")];
}
const server = [
  "web/engine.js",
  "web/roster.js",
  "web/operations.js",
  "web/snapshot.js",
  "cloud/api.js",
]
  .map((p) =>
    read(p)
      .replace(/^import [^;]+;/gm, "")
      .replace(/^export /gm, ""),
  )
  .join("\n");
mkdirSync("dist/server", { recursive: true });
if (existsSync(".openai/hosting.json")) {
  mkdirSync("dist/.openai", { recursive: true });
  copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
}
writeFileSync(
  "dist/server/index.js",
  server +
    "\nconst assets=" +
    JSON.stringify(assets) +
    ";\n" +
    `
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path.startsWith("/ops/"))return api(req,env);
 if(!["GET","HEAD"].includes(req.method))return new Response(null,{status:405});
 const item=assets[path==="/"?"/index.html":path];if(!item)return new Response("Not found",{status:404});
 return new Response(req.method==="HEAD"?null:Uint8Array.from(atob(item[1]),v=>v.charCodeAt(0)),{headers:{"Content-Type":item[0]+(item[0].startsWith("text/")?"; charset=utf-8":""),"Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'self'; manifest-src 'self'; worker-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'"}})
}};
`,
);
