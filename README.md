# RFID Asset Monitor

**IoT-Enabled Real-Time Asset Monitoring System Using RFID and Flexible Sensors**

[Open the public demo](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/) · [Explore the inventory](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#inventory) · [Technical design](docs/TECHNICAL.md) · [Hardware setup](docs/HARDWARE.md) · [Test results](docs/TESTING.md)

Track equipment observations, record deliberate inventory movements and review changes in ambient temperature and humidity. The public dashboard runs with **synthetic data** and requires no hardware, login, API key or cloud subscription. An optional local gateway accepts readings from a compatible ESP32 over USB.

## Inventory operations

[Run the five-minute demonstration and review deployment requirements](docs/OPERATIONS.md)

Count stock by zone, check repeated reads, investigate unseen and unexpected items and export discrepancies. Use **Inspections** to review holds, record a test and schedule follow-up. **Reports** includes assignment, stocktake and inspection histories. The public demo uses synthetic data and stores these changes in your browser.

## Equipment assignments

[Open Inventory](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#inventory) · [Walk through registration, assignment and return](docs/ASSIGNMENTS.md)

Configure an item, choose an employee by badge or select a numbered worker on the floor. Review handovers, extend deadlines and record the condition at return. Inspection holds prevent another assignment until resolved. All 148 animated workers have internal demo badges. Four shared employees retain their original permissions.

[**Chemical plant**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#floor-BDQ) · [**Auto assembly**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#floor-CJB) · [**Textile mill**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#floor-STV) · [**IT office**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#floor-NDA)

Choose **Crew close-up** to see the workstations. 148 animated figures populate ten simulated facilities. They illustrate work routines and never represent measured staff locations. **Device camera** opens an independent, permission-based local camera panel.

![Simulated operators on the production floor](docs/crew.jpg)

[**Install the mobile web app**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#install) · [**Open camera monitor**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#cameras) · [Showcase and camera setup](docs/MOBILE.md)

Select a workplace and press **Run demo** to follow a tagged item through a four-step process. The workplace illustrations are AI-generated stills. An authorized camera on the current device can provide live video. Local video playback is separate. No remote workplace footage is provided.

![Camera monitor with a simulated Chennai workflow](docs/workplace.jpg)

[**Open the network dashboard**](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#network) · [Follow an asset across warehouses](docs/NETWORK.md)

Search across facilities, schedule inspections and confirm handoffs with two simulated employee badges. Use the Insights tab to review zone occupancy, environmental outliers and hourly scan volume. Team summaries are optional and require server-side role configuration.

[Explore all ten locations and inventory workflows](docs/WAREHOUSE.md)

**Ten fictional facilities · 480 initial assets · 6 zones per site**  
Switch between electronics, automotive, cold storage, air cargo, fulfilment, container handling, chemical equipment, car assembly, textiles and IT. Drag the 3D view to orbit, zoom in to inspect the equipment or open **Zone stock** to select an item. Each facility keeps a separate movement log.

![Pune cold store after the simulated transfer of a sealed crate](docs/warehouse.jpg)

[Open the reader station](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#overview) · [Warehouse workflow, access rules and cloud setup](docs/WAREHOUSE.md)

![RFID Asset Monitor showing the illustrated RFID station, 48 demo assets, two sensor gauges and recent scans](docs/dashboard.jpg)

*Screenshot of the deployed simulation. The illustrated MFRC522 board responds to simulated tag scans. Pressure and bend inputs are simulated. Real sensors require separate calibration.*

## Try it in one minute

Start in **Warehouse → Bengaluru**. Select **Test denied exit** to inspect a rejected transfer. Assign the laptop to a logistics employee. Move it to Dispatch and try the exit with the matching badge. Return it to Receiving. Choose **Flex sensor** to simulate a load warning.

Try a second workflow in **Pune**. Choose **Load example → Move asset** to deliver a sealed crate to the chilled bay. Open **Controls → High temperature**. Wait at least 10 seconds and inspect the alert. Restore normal conditions and open **Environment** to review the readings. These are illustrative limits.

To explore the reader and environmental analysis, select **Reader**.

1. Click **Simulate scan**, choose an asset and station, then **Scan asset**. Watch the card move toward the reader and **Tag detected** return to **Awaiting tag** after 1.5 seconds. The event stays in **Recent scans**.
2. Select the asset and choose **Check out**. Its inventory status changes. A tag observation alone leaves status unchanged.
3. Choose **Demo controls → Both limits exceeded**. Leave the tab open for at least ten seconds. Open an alert to see the reading, duration and suggested checks. Acknowledge it, then select **Return to normal**.
4. Choose **Environment → Anomaly analysis** to compare the latest pair with its nearest observations. Inspect how a persistent high reading differs from a statistical outlier.
5. Choose **Demo controls → Reader disconnected**. The reader goes offline and the current sensor values disappear. History remains available.
6. For a repeatable walkthrough choose **Demo mode → Replay** and click **Next event** three times. The fourth sample triggers a 34 °C alert. Continue to see recovery, sensor failure and a final valid reading.

On a small screen, open the navigation menu at the top left. The **Demo mode** control at the top also opens the scenarios. Use **Settings → Reset demo** to restore the fixture in this browser.

## Engineering decisions

An RFID tap is brief. A dashboard that interprets the last tap as continuous possession could leave an item marked present indefinitely. This prototype records a time-stamped observation, shows a short recency interval and reserves check-in and check-out for explicit operator actions. Environmental warnings and recovery are separate from inventory changes.

| Source | Data and storage | Use |
|---|---|---|
| Demo | 48 initial assets per facility, generated history, browser-local state | Try normal, repeated, unknown, missing, warm, humid, invalid and disconnected scenarios |
| Replay | Seven fixed synthetic observations from [replay.json](web/replay.json), held in memory | Reproduce the same alert sequence |
| Private gateway | Reader events in SQLite, inventory labels and edits in the local browser | Connect one board using the upgraded sketch and USB bridge |

All ten site simulators generate readings every five seconds and schedule scans roughly every 25 seconds (a 22-second minimum checked at five-second intervals) in a foreground tab. The station clock follows the browser. Replay uses its own fixed clock for events. A reader marked online in Demo refers to the simulator. There is no shared public inventory.

## Architecture

```mermaid
flowchart LR
  A[MFRC522] --> B[ESP32]
  C[RTC and optional DHT22] --> B
  B --> D[OLED and local indicators]
  B -->|USB JSON| E[Private Python bridge]
  E -->|Authenticated loopback| F[Flask API]
  F --> G[(SQLite)]
  E -. Optional ambient mirror .-> H[Blynk]
  F -->|Viewer key| I[Local dashboard]
  J[Synthetic generator] --> K[Public dashboard]
  L[Replay fixture] --> K
  K --> M[Browser storage and CSV]
  K --> N[Warehouse simulation]
  N -->|Signed-in snapshot| O[(D1)]
```

The software serves equipment labs, stores and logistics demonstrations. It has no safety certification. Neither tag IDs nor environmental changes establish custody, identity, GPS position or damage.

## Run the demo in VS Code

Extract the ZIP, open the folder containing this README in VS Code and install Python 3.12. On Windows, double-click **demo.bat** or use PowerShell from that folder.

```powershell
py -3.12 -m http.server 8080 --bind 127.0.0.1 --directory web
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). On Linux or macOS substitute `python3` for `py -3.12`. The dashboard uses ES modules and requires HTTP. All runtime web assets are bundled. Use Ctrl+C to stop the server. No Python packages are needed for this demo.

## Connect a board later

Follow [Hardware and gateway setup](docs/HARDWARE.md) for the bill of materials, pin conflict, USB protocol, clock, Windows commands, Blynk and Arduino IDE instructions. The **default build has DHT disabled**. Select the optional DHT22 target only after verifying the module and wiring. The existing public site never ingests hardware data.

The server accepts authenticated `POST /api/v1/events` and serves authenticated `GET /api/v1/events?after=0`. See the [packet contract, retention and privacy boundaries](docs/TECHNICAL.md). Revoke any previously exposed Blynk credential. Keep replacement credentials in the local environment only.

The optional signed-in backup service uses a Sites Worker and D1. It stores explicitly saved demo inventory and movement records, notification preferences and optional team summaries. See the [deployment and notification guide](docs/WAREHOUSE.md).

## Repository guide

| Path | Purpose |
|---|---|
| [web/](web/) | 3D models, rasterizer, HTML, CSS, JavaScript, chart, alert engine, fixture, fonts and reader illustration |
| [cloud/](cloud/) and [drizzle/](drizzle/) | Personal demo backups, optional email and SQL schema |
| [backend/](backend/) | Python USB bridge, strict protocol validator and Flask/SQLite service |
| [firmware/reader/](firmware/reader/) | Integrated serial firmware and timing logic |
| [firmware/original/](firmware/original/) and [reference/](reference/) | Supplied source transcription and original design notes |
| [RFID_Monitor.ino](RFID_Monitor.ino), [indicator.h](indicator.h), [test.cpp](test.cpp) | Preserved GitHub baseline and its host test |
| [tests/](tests/) and [research/](research/) | Automated checks and reproducible synthetic anomaly evaluation |
| [sample_data/](sample_data/) | Synthetic API example |
| [tools/](tools/), [.github/workflows/](.github/workflows/), [.vscode/](.vscode/) | Static build, CI and editor tasks |
| [docs/](docs/) | Source history, hardware, implementation, verification and publishing guide |

## Verification and deployment

Both firmware configurations compiled in an earlier build. The local run passed 34 Python cases, 79 JavaScript cases and two C++ programs. See [test evidence and manual checks](docs/TESTING.md). Cloud CI results depend on the repository workflow after merging. No physical reader or Blynk device was available.

Run `npm ci --ignore-scripts` and `npm run build` with Node 24 to produce the static `dist/` directory. The build copies the tested web assets. After web edits run `npm run mobile` first to refresh the offline list. Serve that directory over HTTPS at the origin root. Do not publish the repository root, private API, database or any credentials. See [manual GitHub publishing](docs/PUBLISHING.md).

## What I learned

- A tag scan needs a timestamp and a source. Assigning custody needs a separate inventory action.
- Preserving a missing reading prevents a sensor fault from appearing as a zero-temperature sample.
- A local statistical model can explain a deviation and still flag ordinary changes. Validation requires real labeled observations.

## Credits and scope

Project owner: Jayanth K C. This software extension builds on the academic prototype and existing [RFID Asset Monitor repository](https://github.com/jayanthkc262-byte/rfid-asset-monitor). The [earlier README](docs/ORIGINAL-README.md) preserves the original scope. The handoff did not supply an operational flexible sensor, an asset database, independent board measurements or a damage dataset. Further work includes sensor calibration, hardware trials, multi-reader synchronization and access control for a shared service.

The dashboard bundles [Inter](web/Inter-LICENSE.txt) and [Lucide icons](web/Lucide-LICENSE.txt) under their respective licenses. The board and card are inline SVG illustrations in [board.js](web/board.js). No new license is asserted for the academic source.
