# RFID Asset Monitor on a phone

[Mobile setup](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#install) · [Camera monitor](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#cameras) · [Warehouse network](NETWORK.md)

## Install and check

Open the HTTPS site in a regular browser. In **App**, choose the platform tab for your device. On Android, use Chrome's install option or Add to Home screen. On iPhone or iPad, open Safari, choose Share, then Add to Home Screen. Enable Open as Web App if offered. On desktop, use the browser install option when available. The installed app starts on Network. Installation and offline storage depend on browser and hosting support.

Under Device status, check **App files**. Wait for **Offline demo ready** before disconnecting. In airplane mode, reopen the installed app, check the warehouse and search for `MAA-0002`. Reconnect before updating, backing up or using cloud features. If a check fails, stay online and try Check for updates. A home screen shortcut alone does not prove offline readiness. Clearing site storage can remove local changes. Do not store private records on a shared demonstration device.

## Present a workflow

1. In Demo mode, open Cameras and select Automotive factory. Check the Chennai source and latest sensor timestamp.
2. Press Run demo. The checklist follows a traction motor from receiving through a tag match, strain check and inspection. Pause or advance the steps manually.
3. Press Find this asset in 3D. The app searches all simulated locations for the example ID, including assets moved to another site. The walkthrough itself does not change custody or invent camera detections.
4. Repeat for a parcel tote in Hyderabad, a laptop at the Bengaluru office or an oscilloscope in the Bengaluru quality lab. The office and electronics scenes share the Bengaluru inventory. Each site's latest scan can differ from the selected example.

The four WebP illustrations were generated with OpenAI image generation. They depict fictional work areas and people. They are static images, separate from the simulated events and the live camera. The prototype has no employee recognition or automated video analytics.

## Test an authorized camera

Choose Live camera, select the front or rear camera and tap Start camera. Only allow access when everyone in view has consented. Test first with an object, such as a tagged box. Look for resolution and the last frame age. A recent frame on an active, unmuted track is required for Live camera. If frames stop for over three seconds the indicator changes. Stop, switching views or hiding the app releases the camera. This is a local preview with no microphone request, recording or video upload.

Video playback opens a supported local file with a temporary browser URL. Use only footage you are allowed to review. It never becomes a live feed. No external CCTV server, DVR, remote phone stream or real workplace is connected. A phone camera does not read RFID tags. Live reader events require the [private gateway](HARDWARE.md). Demo and replay labels refer to the telemetry, independent of the video source.

## Development

Use Node 24 at the project root. After editing web assets run `npm run mobile`, then `npm run build` and `npm test`. Test locally with `python -m http.server 8080 --bind 127.0.0.1 --directory dist` and open http://127.0.0.1:8080/#install on that computer. Serve the static build at the root of a dedicated HTTPS origin on phones. Do not expose the local gateway publicly.

The service worker caches only the explicit public file list using credential-free requests. It skips other origins, query strings, authenticated requests with an Authorization header, ranges, writes and unlisted paths including the API. Camera frames and selected video files never enter that list. Update and reopen activates a waiting build. Keep the app in the foreground for the demonstration. This app does not run continuous background surveillance or alerts.
