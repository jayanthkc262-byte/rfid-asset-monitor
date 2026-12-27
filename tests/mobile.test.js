import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { stations, frameState, cameraError } from "../web/monitor.js";
import { createFacility } from "../web/facilities.js";
const read = (p) => readFileSync("web/" + p);
test("Mobile launch, scope, icon sizes and app shortcuts", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.start_url, "/#network");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
  for (const { src, sizes } of manifest.icons.concat({
    src: "/rfid-180.png",
    sizes: "180x180",
  })) {
    const img = read(src.slice(1));
    assert.equal(img.toString("hex", 0, 8), "89504e470d0a1a0a");
    assert.equal(img.readUInt32BE(16) + "x" + img.readUInt32BE(20), sizes);
  }
  for (const { url } of manifest.shortcuts)
    assert.match(url, /^\/#(warehouse|inventory|cameras)$/);
});
test("All four scene shortcuts lead to the correct seeded asset", () => {
  assert.equal(stations.length, 4);
  for (const [j, s] of stations.entries()) {
    assert.equal(s.steps.length, 4);
    assert.ok(
      createFacility(s.site)
        .assets.find((a) => a.id === s.id)
        ?.name.startsWith(s.asset),
    );
    assert.equal(read("scene-" + j + ".webp").toString("ascii", 8, 12), "WEBP");
  }
});
const frame = {
  kind: "camera",
  active: true,
  muted: false,
  ready: true,
  paused: false,
  ended: false,
  last: 100,
  now: 111,
};
test("Camera status requires fresh frames on a running track", () => {
  assert.equal(frameState(frame), "Live camera");
  for (const override of [
    { last: null },
    { now: 3101 },
    { muted: true },
    { paused: true },
    { ready: false },
  ])
    assert.equal(frameState({ ...frame, ...override }), "No fresh frames");
  for (const override of [{ active: false }, { ended: true }, { kind: "" }])
    assert.equal(frameState({ ...frame, ...override }), "Disconnected");
});
test("Playback never receives a live badge and permission errors are actionable", () => {
  for (const state of [{}, { paused: true }, { ended: true }])
    assert.match(frameState({ ...frame, kind: "file", ...state }), /playback/i);
  assert.match(cameraError("NotAllowedError"), /permission/i);
  assert.match(cameraError("NotFoundError"), /No camera/i);
});
const origin = "https://rfid.example";
function harness() {
  const events = {},
    storage = new Map();
  const sandbox = {
    URL,
    self: {
      location: { origin },
      addEventListener: (k, f) => (events[k] = f),
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
    },
    caches: {
      open: async () => ({
        put: async (k, r) => storage.set(k, r),
        match: async (k) => storage.get(k)?.clone(),
        keys: async () => [...storage.keys()].map((url) => ({ url })),
      }),
      keys: async () => [],
    },
    fetch: async (url, opts) => {
      assert.equal(opts.credentials, "omit");
      assert.equal(opts.redirect, "error");
      return new Response(read(new URL(url).pathname.slice(1)));
    },
  };
  vm.runInNewContext(read("sw.js").toString(), sandbox);
  function trigger(event, body = {}) {
    let result;
    events[event]({
      ...body,
      waitUntil: (p) => (result = p),
      respondWith: (p) => (result = p),
    });
    return result;
  }
  return {
    sandbox,
    storage,
    trigger,
    get: (path, opt) =>
      trigger("fetch", { request: new Request(new URL(path, origin), opt) }),
  };
}
test("Offline shell loads every public file byte for byte without network", async () => {
  const { sandbox, storage, trigger, get } = harness();
  await trigger("install");
  await trigger("activate");
  sandbox.fetch = async () => {
    throw Error("offline");
  };
  let ready;
  const verify = () =>
    trigger("message", {
      data: "check-offline",
      ports: [{ postMessage: (msg) => (ready = msg.ready) }],
    });
  await verify();
  assert.equal(ready, true);
  assert.match(await (await get("/")).text(), /mobileBar/);
  for (const f of readdirSync("web").filter((p) => p !== "sw.js"))
    assert.deepEqual(
      Buffer.from(await (await get("/" + f)).arrayBuffer()),
      read(f),
    );
  storage.delete(origin + "/index.html");
  await verify();
  assert.equal(ready, false);
});
test("Private operations, requests with credentials and video bypass cache", () => {
  const { get } = harness();
  for (const path of [
    "/ops/team",
    "/api/events",
    "/logout",
    "/?code=private",
    "https://other.example/app.js",
    "/video.mp4",
    "/sw.js",
  ])
    assert.equal(get(path), undefined);
  for (const opts of [
    { method: "POST" },
    { headers: { Authorization: "test" } },
    { headers: { Range: "bytes=0-50" } },
  ])
    assert.equal(get("/app.js", opts), undefined);
});
test("Offline setup rejects a login page in place of app content", async () => {
  const { sandbox, trigger, storage } = harness();
  sandbox.fetch = async () =>
    new Response("Sign in", { headers: { "content-type": "text/html" } });
  await assert.rejects(
    trigger("install"),
    /Offline asset unavailable|Unexpected document/,
  );
  assert.equal(storage.size, 0);
});
