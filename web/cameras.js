import { stations, frameState, cameraError } from "./monitor.js";
const $ = (q) => document.querySelector(q);
let stream,
  localFile,
  session = 0,
  timer,
  stepTimer,
  lastFrame = null,
  tab = "showcase",
  model = 0,
  step = 0,
  playing = false,
  frameCount = 0,
  kind = "";
const stamp = () => new Date().toLocaleTimeString("en-GB");
function showBoard() {
  const s = stations[model];
  return `<div class="watchGrid"><div class="wall">${stations
    .map(
      (
        c,
        j,
      ) => `<button class="monitorTile" data-cam="scene" data-index="${j}" aria-pressed="${j === model}">
 <img src="/scene-${j}.webp" alt=""><span class="camNo">CAM 0${j + 1}</span><span class="still">AI STILL</span>
 <span class="camName"><b>${c.name}</b><small>${c.city} · ${c.area}</small></span></button>`,
    )
    .join("")}</div>
 <section class="card monitorFlow"><div class="signal">DEMO WORKFLOW</div><h2>${s.name}</h2><p>${s.city} · ${s.area}</p>
 <div class="watchTag"><b>${s.asset}</b><span>${s.id}</span></div>
 <ol id="processSteps">${s.steps.map((name, j) => `<li><span>0${j + 1}</span>${name}</li>`).join("")}</ol>
 <div class="actions"><button class="primary" data-cam="play">Run demo</button><button data-cam="next">Next step</button></div>
 <button class="link" data-action="showTag:${model}">Find this asset in 3D ↗</button>
 <p>Generated stills illustrate the work areas. The walkthrough uses simulated steps and leaves inventory unchanged.</p></section></div>`;
}
export function floorCamera() {
  return (
    '<div id="camPanel" class="floorCam"><div class="floorCamHead"><b>Local camera</b><button data-action="dismissCam">Close</button></div>' +
    showInput(true) +
    "</div>"
  );
}
function showInput(camera = tab === "camera") {
  return `<div class="watchGrid"><section class="monitorScreen"><video id="monitorFeed" playsinline ${camera ? "muted" : "controls"}></video><div class="viewEmpty"><b>${camera ? "Camera disconnected" : "Choose a local video"}</b><span>${camera ? "Start an authorized camera to see its feed." : "Footage stays on this device."}</span></div><span id="camIndicator">${camera ? "Disconnected" : "Playback"}</span><span id="camTime"></span></section>
 <section class="card monitorFlow"><div class="signal">${camera ? "DEVICE CAMERA" : "LOCAL PLAYBACK"}</div><h2>${camera ? "Camera controls" : "Review footage"}</h2>
 ${camera ? `<label>Video source<select id="deviceChoice"><option value="back">Rear or default camera</option><option value="front">Front camera</option></select></label><div class="actions"><button class="primary" data-cam="start">Start camera</button><button data-cam="stop">Stop</button></div>` : `<label>Authorized video<input type="file" id="selectClip" accept="video/*"></label><button data-cam="stop">Close video</button>`}
 <p id="camInfo" role="status"></p><div class="pair"><span>Resolution</span><strong id="resolution">—</strong></div><div class="pair"><span>${camera ? "Last frame" : "Source"}</span><strong id="fresh">${camera ? "—" : "Local file"}</strong></div><button data-cam="expand">Full screen</button>
 <p>${camera ? "Video only. No microphone, recording or upload. Use an authorized device with consent. Switching views or hiding the page stops the camera." : "Recorded footage is labeled playback. It is never uploaded or saved by the app."}</p></section></div>`;
}
function syncSteps() {
  document.querySelectorAll("#processSteps li").forEach((li, j) => {
    li.className = j === step ? "inProgress" : j < step ? "done" : "";
    li.querySelector("span").textContent = j < step ? "✓" : "0" + (j + 1);
  });
  const b = $('[data-cam="play"]');
  if (b)
    b.textContent = playing
      ? "Pause"
      : step >= 4
        ? "Run again"
        : step
          ? "Resume"
          : "Run demo";
  const next = $('[data-cam="next"]');
  if (next) next.textContent = step >= 4 ? "Reset" : "Next step";
}
function pause() {
  playing = false;
  clearInterval(stepTimer);
}
function advance() {
  step = step >= 4 ? 0 : step + 1;
  if (step === 4) pause();
  syncSteps();
}
function info(v) {
  if ($("#camInfo")) $("#camInfo").textContent = v;
}
export function closeMonitor() {
  session++;
  pause();
  clearInterval(timer);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  const video = $("#monitorFeed");
  if (video) {
    video.pause();
    video.srcObject = null;
    video.removeAttribute("src");
    video.load();
    video.classList.remove("viewing");
  }
  if (localFile) URL.revokeObjectURL(localFile);
  localFile = null;
  kind = "";
  lastFrame = null;
  frameCount = 0;
  if ($("#camIndicator")) {
    $("#camIndicator").textContent =
      tab === "camera" || $(".floorCam") ? "Disconnected" : "Playback";
    $("#camIndicator").classList.remove("active");
    $("#camTime").textContent = "";
    $("#resolution").textContent = "—";
    $("#fresh").textContent = "—";
  }
}
function observeVideo(video, key) {
  let at = -1;
  const callback = () => {
    if (session !== key) return;
    lastFrame = performance.now();
    frameCount++;
    video.requestVideoFrameCallback(callback);
  };
  if (video.requestVideoFrameCallback)
    video.requestVideoFrameCallback(callback);
  function tick() {
    if (session !== key || !video.isConnected) return;
    const track = stream?.getVideoTracks()[0],
      now = performance.now();
    if (
      !video.requestVideoFrameCallback &&
      video.readyState >= 2 &&
      video.currentTime !== at &&
      video.currentTime > 0
    ) {
      lastFrame = now;
      at = video.currentTime;
      frameCount++;
    }
    const state = frameState({
      kind,
      active: track?.readyState === "live",
      muted: track?.muted,
      ready: video.readyState >= 2,
      paused: video.paused,
      ended: video.ended,
      now,
      last: lastFrame,
    });
    const live = state === "Live camera";
    $("#camIndicator").textContent = state;
    $("#camIndicator").classList.toggle("active", live);
    $("#camTime").textContent = live ? stamp() : "";
    $("#resolution").textContent = video.videoWidth
      ? video.videoWidth + " × " + video.videoHeight
      : "—";
    $("#fresh").textContent =
      kind === "file"
        ? "Local file"
        : lastFrame === null
          ? "—"
          : Math.floor((now - lastFrame) / 100) / 10 + " s ago";
    video.classList.toggle("viewing", kind === "file" || frameCount > 0);
  }
  tick();
  timer = setInterval(tick, 500);
}
async function startCamera() {
  closeMonitor();
  const video = $("#monitorFeed"),
    key = session,
    choice = $("#deviceChoice").value;
  if (!navigator.mediaDevices?.getUserMedia || !isSecureContext)
    return info("Camera access needs a supported browser on HTTPS.");
  info("Waiting for camera access…");
  try {
    const input = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video:
        choice === "front" || choice === "back"
          ? {
              facingMode: { ideal: choice === "back" ? "environment" : "user" },
            }
          : { deviceId: { exact: choice } },
    });
    if (session !== key || document.hidden || !video.isConnected) {
      input.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = input;
    kind = "camera";
    video.srcObject = stream;
    video.muted = true;
    const track = stream.getVideoTracks()[0];
    track.onended = () => {
      if (session === key) {
        closeMonitor();
        info("Video input disconnected.");
      }
    };
    await video.play();
    if (session !== key) return;
    observeVideo(video, key);
    info(track.label || "Device camera");
    const devices = await navigator.mediaDevices
      .enumerateDevices()
      .catch(() => []);
    const select = $("#deviceChoice");
    if (key !== session || !select) return;
    select.querySelectorAll("[data-local]").forEach((o) => o.remove());
    for (const d of devices.filter(
      (d) => d.kind === "videoinput" && d.deviceId,
    )) {
      const o = new Option(
        d.label || "Camera " + select.options.length,
        d.deviceId,
      );
      o.dataset.local = "yes";
      select.add(o);
      if (track.getSettings().deviceId === d.deviceId) o.selected = true;
    }
  } catch (e) {
    if (session === key) {
      closeMonitor();
      info(cameraError(e.name));
    }
  }
}
export function cameraPage() {
  return `<div class="camTabs">${[
    ["showcase", "Workplace demo"],
    ["camera", "Live camera"],
    ["file", "Video playback"],
  ]
    .map(
      ([id, name]) =>
        `<button data-cam="tab" data-id="${id}" aria-pressed="${tab === id}">${name}</button>`,
    )
    .join(
      "",
    )}</div><section id="monitorStats" class="card"></section><div id="camPanel">${tab === "showcase" ? showBoard() : showInput()}</div>`;
}
export function mountMonitor() {
  if (!$("#camPanel")) return;
  syncSteps();
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-cam]");
  if (!b) return;
  const k = b.dataset.cam;
  if (k === "tab" || k === "scene") {
    closeMonitor();
    step = 0;
    if (k === "tab") tab = b.dataset.id;
    else model = +b.dataset.index;
    document
      .querySelectorAll(".camTabs button")
      .forEach((x) => x.setAttribute("aria-pressed", x.dataset.id === tab));
    $("#camPanel").innerHTML = tab === "showcase" ? showBoard() : showInput();
    syncSteps();
    return;
  }
  if (k === "next") {
    pause();
    advance();
  }
  if (k === "play") {
    if (playing) pause();
    else {
      if (step >= 4) step = 0;
      playing = true;
      stepTimer = setInterval(advance, 3200);
    }
    syncSteps();
  }
  if (k === "start") await startCamera();
  if (k === "stop") {
    closeMonitor();
    if ($("#selectClip")) $("#selectClip").value = "";
    info("Video stopped.");
  }
  if (k === "expand") {
    const el = $(".monitorScreen");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (el.requestFullscreen) await el.requestFullscreen();
      else $("#monitorFeed").webkitEnterFullscreen();
    } catch {
      info("Full screen is unavailable on this device.");
    }
  }
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "deviceChoice" && stream) await startCamera();
  if (e.target.id !== "selectClip" || !e.target.files[0]) return;
  const file = e.target.files[0];
  closeMonitor();
  const video = $("#monitorFeed"),
    key = session;
  kind = "file";
  localFile = URL.createObjectURL(file);
  video.src = localFile;
  info(file.name);
  try {
    await video.play();
    if (session === key) observeVideo(video, key);
  } catch {
    if (session === key) {
      closeMonitor();
      info("Unsupported or invalid video. Try an MP4 or WebM file.");
    }
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && $("#camPanel")) {
    closeMonitor();
    syncSteps();
    info("Monitoring stopped when this page was hidden.");
  }
});
window.addEventListener("pagehide", closeMonitor);
