# Verification record

## Stocktakes and inspections · 27 December 2026

- A fresh extraction passed 79 Node tests, 34 Python tests and two host C++ programs. The static build and Worker syntax check passed. All 49 web files matched the generated Worker responses byte for byte. The extracted Worker matched the Site build.
- Tested the Vadodara preview with a previously added tablet. The Receiving count showed 8 of 9 expected, three exceptions and one repeat. Saved the count and triggered a CSV download. Recorded a passing repair and retest on the tablet. After reloading, the hold count was zero and the reports listed the inspection and count. A later refinement added explicit empty-count confirmation and validation for separator-only input. The final automated suite covers these underlying count rules.
- The synthetic anomaly probe flagged 16 of 100 unchanged windows and 100 of 100 for each injected temperature and humidity shift. Ordinary samples can trigger alerts. These probes measure behavior under controlled inputs and cannot establish field accuracy.
- No new physical hardware, Windows, real phone, hosted email, remote camera, full browser CI or GitHub Actions run was performed. The [operator guide](OPERATIONS.md) defines the scope and remaining work.

## Asset management · 27 December 2026

- The local Node suite passed 68 tests. Eight new cases cover badge mapping, asset configuration, custody, validation failures, holds, exit permissions, snapshot validation and transfer history. The generated Worker served 48 matching public files in a local response comparison.
- In the browser preview, added a tablet at Vadodara, assigned BDQ-W01, selected BDQ-W02 in the 3D scene and confirmed handover. Verified the new holder after reload, extended the deadline, returned the item for inspection and saw the hold. Also inspected the 390-pixel inventory and floor layouts. A simultaneous preview tab triggered the expected storage conflict warning.
- The updated browser CI script was syntax checked. No hosted CI run, physical reader, real employee badges or physical phone test is claimed.


## Industrial floors · 27 December 2026

- On the published site, used Update and reopen from the previous cached app. Confirmed Offline demo ready, opened Coimbatore, and checked the 13-person crew, close-up and CJB-0002 selection.

- The 60 Node checks include ten independent inventories, 480 unique initial tags, 148 simulated workers, finite joint coordinates, animation timing, depth occlusion and industry searches. The hosted build returned all 45 web files byte for byte in local Worker tests.
- In preview, selected the new locations, inspected the chemical and auto models, switched between close-up and full floor, paused and resumed movement, and opened and closed the camera controls. Reviewed the city picker at 390 pixels. Previously saved browser changes can affect the totals. The preview retained an earlier test item. Concurrent tabs changing the same network can trigger a reload warning.
- Physical devices, actual camera footage and remote CCTV were not tested. The full browser CI script was updated for the location selector but was not executed locally.


## Mobile web app and camera monitor · 27 December 2026

- The static build passed. 56 Node tests, 34 Python gateway tests and both C++ host programs passed locally. The 40 public web files matched the generated Worker responses byte for byte. The manifest and service worker returned the expected MIME types.
- Node tests simulate an offline network and a browser cache. They verify the 39 public cached files, absence of private API caching, handling of a login page in place of assets, real icon dimensions, sample tag mappings, frame expiry and playback labeling.
- The public site reported **Offline demo ready** in desktop Chrome. Selected Automotive factory, observed the source change to Chennai and the workflow advance, then opened the 3D floor with MAA-0002 selected. Reviewed the three main mobile views at 390 CSS pixels in preview. Checked the disconnected and local playback controls.
- No physical phone installation, airplane-mode device trial, webcam, external CCTV feed, video playback with a real file, ESP32 connection or real environmental readings were verified. Hosted email and team roles were unconfigured. No new firmware build or GitHub Actions run was performed for this change.


## Warehouse network · 27 December 2026

- Local runs passed 49 Node tests, 34 Python gateway tests and both C++ host programs. The static build and Worker syntax check passed. All 26 web files matched the corresponding generated Worker responses byte for byte.
- In preview, transferred PNQ-0002 from Pune to Mumbai using two simulated employees. Reloaded the site, found one matching tag at Receiving, located it in the 3D floor and moved it to Dispatch. Verified the overall count stayed constant. The preview retained an extra earlier test asset, so it displayed 289 assets. The clean inventory test checks 288.
- Reviewed desktop and 390-pixel layouts, lighting, individual tags and occupancy overlays. Tested team permissions in simulated requests using SQLite. Live team setup, real accounts, camera hardware, email, Windows, hosted CI and physical devices were not tested. The extended browser automation script is included for CI and was not run locally.

## Six-facility update · 27 December 2026

- Passed 41 JavaScript tests, 34 Python gateway tests and both host C++ programs locally. No firmware source changed in this update.
- The new tests cover 288 distinct starting aliases, separate movement and scan logs, temperature delay and recovery, six distinct renders, camera projection, animated pallet geometry and per-facility backup isolation. SQL uses SQLite with simulated identity headers.
- Opened all six warehouses in Chromium preview. Moved a Pune crate to Chilled bay, checked the log and confirmed that its location persisted after switching to Mumbai and back. Checked rotation, zoom, reset, zone stock and a 390-pixel layout.
- The static build and Worker syntax checks passed. The local Worker returned 18 resources identical to their source bytes. The preview checks are separate from the browser CI script. Physical hardware, hosted CI, real account backups and email delivery remain unverified.

## Warehouse update · 27 December 2026

- Node 24 passed 35 tests, including 14 warehouse and cloud checks. The Python suite passed 34 checks. The two C++ host programs passed. The firmware was unchanged.
- The SQL tests run the deployment migration in memory through a small SQLite adapter. They exercise account isolation, version conflicts, invalid requests, email opt-in, recipient selection and cooldown. Identity headers and the email provider are simulated. No external mail was sent.
- Chromium preview checks covered the 390 and 890 pixel layouts, a denied exit, assignment, flex overload and recovery, approval, an unusual route flag and a confirmed return to Receiving. The phone header was corrected and rechecked.
- Verified the live warehouse on the existing HTTPS URL. A guest exit attempt kept the laptop in Electronics. An approved move changed the location to Dispatch. The hosted guest prompt offered sign-in. The deployed DB binding contains the workspace table.
- Validated that all 15 web resources returned by the generated Worker matched the source files. The browser script was updated for the new entry point and assignment confirmation. Hosted CI, real login, cloud restore from a second device, email delivery, physical sensor tests and Windows execution are pending.

## Reader station update · 27 December 2026

- The Linux checks passed 34 Python tests, 21 JavaScript tests and both C++ assertion programs. The static build completed.
- In Chromium, the station displayed the scanned name, incremented the scan count and showed tag detection. Disconnecting cleared both gauges. Normal mode restored the values. The fourth replay event produced a 34 °C alert and acknowledgement cleared the open alert.
- Inspected the desktop station and embedded 390 and 890 pixel layouts. Physical mobile devices remain untested.
- The original public URL served the new station. A simulated scan of Digital multimeter 01 raised the visible counter from 135 to 136. Those counts describe the test session only.
- The updated Playwright script is provided for reproduction. Browser checks above were performed interactively. This update leaves firmware and backend source unchanged.

## Earlier verification

Local checks on Linux, 26 December 2026. These are software results. Hardware, Windows and third-party device delivery were not tested.

| Check | Observed result |
|---|---|
| Fresh Python 3.12 virtual environment | Development dependencies installed and pip check found no broken requirements |
| Flask, SQLite, serial parser and bridge | 34 pytest cases passed |
| JavaScript engine and replay | 21 Node tests passed |
| Original host program | Six original assertions passed |
| New host program | Fifteen timing, debounce, rollover and sensor assertions passed |
| PlatformIO esp32dev | Build succeeded, 333,969 flash bytes and 23,292 RAM bytes reported |
| PlatformIO esp32dev_dht22 | Build succeeded, 335,053 flash bytes and 23,292 RAM bytes reported |
| Static package | Node build completed, local assets bundled |
| Workflow syntax | actionlint passed |
| Continuous integration | Workflow supplied for GitHub. No hosted Actions run requested or claimed |
| Interactive preview | Registered a temporary asset, searched it, checked it out and verified the downloaded CSV contained one selected record with the DEMO SYNTHETIC source |
| Fault handling | Disconnect displayed Offline and blank current values. Return to normal restored readings. Replay triggered a heat alert on event four. Acknowledgement cleared the open alert |
| Layout | Desktop overview and a 390-pixel-wide embedded phone viewport inspected in Chromium |
| Published site | Opened over HTTPS, inspected the model explanation, scanned an asset, verified the hardware information screen, reproduced the replay warning, switched back to demo |

The interactions above were exercised through a controlled browser. The separate Playwright script is included for CI reproduction and has been syntax checked. Hosted execution is pending.

## Reproduce

From the root, in an activated Python 3.12 environment with Node 24, g++ with C++17 support and PlatformIO Core 6.2.0, run the following. Use a terminal with the necessary build tools installed.

```sh
python -m pip install -r requirements-dev.txt
python -m pip check
python -m pytest -q tests/test_gateway.py
npm ci --ignore-scripts
npm test
npm run build
node research/evaluate.js
g++ -std=c++17 test.cpp -o original && ./original
g++ -std=c++17 tests/firmware.cpp -o logic && ./logic
pio run
python -m playwright install chromium
python tests/browser.py
```

The API tests isolate data in temporary SQLite files, generate temporary keys and mock the Blynk client. They exercise authentication boundaries, pagination, duplicate replay, adjacent tag reads, rate limits, invalid RTC timestamps, stale RTC time, gateway fallback, impossible readings, oversize and malformed packets, retry sequences and optional forwarding. The C++ tests never energize a peripheral.

## Synthetic stress test

The evaluation script creates 100 deterministic windows anchored one hour apart. Each uses 60 two-minute synthetic reference samples and one held-out observation. The same held-out observation is evaluated unchanged, with an added 10 °C and with an added 25 percentage points of humidity.

| Condition | Flagged by the 5-neighbor model |
|---|---:|
| Unchanged synthetic reading | 16 of 100 |
| Added heat | 100 of 100 |
| Added humidity | 100 of 100 |

The large perturbations are deliberately easy to distinguish. Sixteen unchanged examples were flagged, and neighboring windows overlap. These numbers do not measure real-world accuracy. A model warning should prompt inspection. The deployed five-second stream also differs from the two-minute benchmark spacing.

## Still to verify on the bench

- Confirm the exact ESP32 board, power, signal levels and sensor variants before connection. Check that all peripherals start together.
- Tap, hold, remove and re-present test tags. Test two different tags and repeat taps inside and outside 1.5 seconds. Measure actual pulse timing and verify local output continues without an OLED.
- Verify UTC, absent RTC, invalid date, backup battery loss, disconnected DHT and calibrated environmental comparisons. Validate the 5-second heartbeat and clock drift.
- Unplug USB and confirm the offline state. Reconnect and inspect duplicate protection and persistence across restart. Test network loss and recovery with a new private Blynk token.
- Confirm OS notification permission, browser delivery and denial fallback on the actual laptop or phone. Verify local Windows launch, COM port and browser storage isolation.
- Collect labeled field data before considering accuracy claims, automated custody or safety decisions.
