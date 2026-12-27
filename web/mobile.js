let installPrompt,
  reg,
  refreshing = false,
  status = "Checking offline files…",
  offline = false;
const standalone = () =>
  matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;
const apple =
  /iP(ad|hone|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const android = /Android/i.test(navigator.userAgent);
const update = () => {
  const el = document.querySelector("#appState");
  if (el) el.textContent = status;
  document
    .querySelectorAll("[data-install-now]")
    .forEach((x) => (x.hidden = !installPrompt || standalone()));
  document
    .querySelectorAll("[data-app-update]")
    .forEach((x) => (x.hidden = !reg?.waiting));
  const running = document.querySelector("#running");
  if (running)
    running.textContent = standalone() ? "Standalone window" : "Browser tab";
  const note = document.querySelector("#offlineNote");
  if (note) {
    note.hidden = navigator.onLine;
    note.textContent = offline
      ? "Offline · Local demo available"
      : "Offline · Cloud unavailable";
  }
};
async function verify() {
  if (!reg?.active) return;
  try {
    const ch = new MessageChannel();
    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(reject, 4500);
      ch.port1.onmessage = (e) => {
        clearTimeout(timeout);
        resolve(e.data);
      };
      reg.active.postMessage("check-offline", [ch.port2]);
    });
    offline = !!result.ready;
    ch.port1.close();
    status = offline
      ? "Offline demo ready"
      : "Files incomplete · reconnect and retry";
  } catch {
    status = "Offline files unverified";
  }
  update();
}
async function bounded(p) {
  let timer;
  try {
    return await Promise.race([
      p,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("No response")), 12000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function register() {
  status = "Checking offline files…";
  update();
  setTimeout(() => {
    if (status === "Checking offline files…") {
      status = "Offline files unverified · retry online";
      update();
    }
  }, 18000);
  if (!window.isSecureContext || !("serviceWorker" in navigator)) {
    status = "Offline mode unavailable in this browser";
    update();
    return;
  }
  try {
    reg = await bounded(
      navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      }),
    );
    function watch() {
      const worker = reg.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "redundant" && !reg.active)
          status = "Offline setup failed · retry online";
        if (worker.state === "activated") verify();
        update();
      });
    }
    reg.addEventListener("updatefound", watch);
    watch();
    update();
    if (reg.active) verify();
    else navigator.serviceWorker.ready.then(() => verify());
  } catch {
    status = "Offline setup unavailable on this origin";
    update();
  }
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  update();
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  update();
  const msg = document.querySelector("#installMessage");
  if (msg) msg.textContent = "Installed. Open RFID Monitor from your apps.";
});
window.addEventListener("online", update);
window.addEventListener("offline", update);
navigator.serviceWorker?.addEventListener("controllerchange", () => {
  if (refreshing) location.reload();
  else verify();
});
register();
export function appPage() {
  return `<section class="appHero"><img src="/rfid-192.png" width="78" height="78" alt=""><div><h2>RFID Asset Monitor</h2><p>Open the network, check inventory and view an authorized camera from your home screen.</p></div><button class="primary" data-install-now hidden>Install app</button></section>
 <div class="appLayout"><section class="card appPanel"><h2>Home screen setup</h2><div class="platforms">${["Android", "iPhone / iPad", "Desktop"].map((p, n) => `<button data-platform="${n}" aria-pressed="${n === (apple ? 1 : android ? 0 : 2)}">${p}</button>`).join("")}</div>
 ${[
   [
     "Open this page in Chrome on Android.",
     "Tap Install app if offered, or open Chrome’s ⋮ menu and choose Install or Add to Home screen.",
     "Confirm installation and launch RFID Monitor.",
   ],
   [
     "Open this page in Safari.",
     "Open Share, then choose Add to Home Screen.",
     "Turn on Open as Web App if shown and tap Add.",
   ],
   [
     "Open this site in Chrome or Edge.",
     "Select the install icon in the address bar or use the browser’s app menu.",
     "Confirm and open RFID Asset Monitor from your apps.",
   ],
 ]
   .map(
     (rows, n) =>
       `<ol class="setupSteps" data-steps="${n}" ${n === (apple ? 1 : android ? 0 : 2) ? "" : "hidden"}>${rows.map((v) => "<li>" + v + "</li>").join("")}</ol>`,
   )
   .join("")}
 <p id="installMessage" role="status">In an embedded preview? Open the full site in your browser first.</p>
 <button data-copy-app>Copy app link</button></section>
 <section class="card appPanel"><h2>Device status</h2><div class="pair"><span>Display</span><strong id="running"></strong></div><div class="pair"><span>App files</span><strong id="appState" role="status"></strong></div><div class="pair"><span>Camera API</span><strong>${navigator.mediaDevices?.getUserMedia ? "Available" : "Unavailable"}</strong></div>
 <p>Demo records stay in this browser. Cloud backups and team reports require a connection. Keep the app open for monitoring.</p>
 <button data-app-check>Check for updates</button> <button data-app-update hidden class="primary">Update and reopen</button><p id="updateNote" role="status"></p></section></div>`;
}
export function mobileBar(page, i) {
  document.querySelector("#mobileBar").innerHTML = [
    ["network", "Network", "layout-dashboard"],
    ["warehouse", "Floor", "warehouse"],
    ["cameras", "Cameras", "camera"],
    ["inventory", "Assets", "boxes"],
    ["install", "App", "tablet"],
  ]
    .map(
      ([id, name, ico]) =>
        `<a href="#${id}" ${id === page ? 'aria-current="page"' : ""}>${i(ico, 21)}${name}</a>`,
    )
    .join("");
  update();
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.hasAttribute("data-platform")) {
    document
      .querySelectorAll("[data-platform]")
      .forEach((x) => x.setAttribute("aria-pressed", x === b));
    document
      .querySelectorAll("[data-steps]")
      .forEach((x) => (x.hidden = x.dataset.steps !== b.dataset.platform));
  }
  if (b.hasAttribute("data-install-now") && installPrompt) {
    const msg = document.querySelector("#installMessage");
    try {
      const p = installPrompt;
      installPrompt = null;
      await p.prompt();
      const choice = await p.userChoice;
      msg.textContent =
        choice.outcome === "accepted"
          ? "Installation requested."
          : "Installation cancelled. You can use the browser menu later.";
    } catch {
      msg.textContent = "Use the browser menu to install.";
    }
    update();
  }
  if (b.hasAttribute("data-copy-app")) {
    const url = location.origin + "/#install",
      msg = document.querySelector("#installMessage");
    try {
      await navigator.clipboard.writeText(url);
      msg.textContent = "App link copied.";
    } catch {
      msg.textContent = url;
    }
  }
  if (b.hasAttribute("data-app-check")) {
    const msg = document.querySelector("#updateNote");
    msg.textContent = "Checking…";
    try {
      if (!reg) await register();
      if (!reg) throw Error();
      await bounded(reg.update());
      await verify();
      msg.textContent = reg.waiting
        ? "Update ready."
        : reg.installing
          ? "Downloading new files…"
          : "Update check complete.";
    } catch {
      msg.textContent = "Unable to check. Reconnect and try again.";
    }
    update();
  }
  if (b.hasAttribute("data-app-update") && reg?.waiting) {
    refreshing = true;
    reg.waiting.postMessage("activate-update");
  }
});
