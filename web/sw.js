// Generated constants. Run npm run mobile whenever any web file changes.
const RELEASE = "1a7395a8e2b73011";
const FILES = ["/BDQ.webp","/BLR.webp","/BOM.webp","/CJB.webp","/COK.webp","/HYD.webp","/Inter-LICENSE.txt","/Lucide-LICENSE.txt","/MAA.webp","/NDA.webp","/PNQ.webp","/STV.webp","/app.js","/board.js","/cameras.js","/crew.js","/custody.css","/custody.js","/engine.js","/facilities.js","/floor.js","/geometry.js","/icons.js","/index.html","/inter.woff2","/logo.svg","/manifest.webmanifest","/maskable-512.png","/mobile.css","/mobile.js","/monitor.js","/network.css","/network.js","/operations.js","/render.js","/replay.json","/review.js","/rfid-180.png","/rfid-192.png","/rfid-512.png","/roster.js","/scene-0.webp","/scene-1.webp","/scene-2.webp","/scene-3.webp","/snapshot.js","/style.css","/warehouse.css"];
const PREFIX="rfid-monitor-shell-",CACHE=PREFIX+RELEASE;
const paths=new Set(FILES);
const absolute=path=>new URL(path,self.location.origin).href;
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const responses=await Promise.all(FILES.map(async path=>{
   const r=await fetch(absolute(path),{cache:"reload",credentials:"omit",redirect:"error"});
   if(!r.ok||r.redirected||r.type==="opaque"||(path!=="/index.html"&&/text\/html/i.test(r.headers.get("content-type")||"")))throw Error("Offline asset unavailable: "+path);
   if(path==="/index.html"&&!(await r.clone().text()).includes('id="mobileBar"'))throw Error("Unexpected document");
   return r
  }));
  await Promise.all(responses.map((r,i)=>cache.put(absolute(FILES[i]),r)))
 })())
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim()
 })())
});
self.addEventListener("message",event=>{
 if(event.data==="activate-update")event.waitUntil(self.skipWaiting());
 if(event.data==="check-offline"&&event.ports[0])event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 const entries=new Set((await cache.keys()).map(r=>r.url));
 event.ports[0].postMessage({ready:FILES.every(p=>entries.has(absolute(p))),release:RELEASE})
 })())
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||url.search||req.headers.has("Authorization")||req.headers.has("Range"))return;
 const path=url.pathname==="/"?"/index.html":url.pathname;
 if(!paths.has(path))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const response=await cache.match(absolute(path),{ignoreVary:true});
  return response||fetch(req)
 })())
});
