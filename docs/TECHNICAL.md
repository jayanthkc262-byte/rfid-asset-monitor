# Technical design

## Components and data boundaries

The browser application uses ES modules. `web/app.js` handles navigation, dialogs, rendering, accessibility, data-source switching, five-second updates, desktop permission requests and CSV downloads. `web/engine.js` owns demo generation, events, statistical scoring and alert transitions. The UI uses local browser time for display and UTC in exports. There are no third-party scripts, analytics calls or embedded API keys.

- **Demo** uses a time-relative synthetic sequence with two historical excursions. The initial inventory is an illustrative snapshot. The generated history is not a complete ledger from which the snapshot can be reconstructed. The simulator does not backfill closed-tab time. Background browser throttling may delay scans and alerts.
- **Replay** uses `web/replay.json`. Each action advances five seconds in a fixed synthetic sequence from 1 January 2026. The sequence restarts after its last record. The replay controls never send packets to the hardware server.
- **Hardware** is restricted in the UI to loopback hostnames. Only the Python gateway on port 8765 provides the required authenticated API. It starts empty, with no fallback fixtures. The browser uses receipt time for freshness, keeps the device RTC source for diagnostics and polls in ascending sequence order. A local import is only as trustworthy as the commissioned gateway and the physical device. The software cannot attest to the origin of packets sent with a valid key.
- **Retention** is browser-local by default. Optional signed-in backups are detailed in [Warehouse and cloud](WAREHOUSE.md). The event view retains up to 3,000 event rows and 300 alerts. The browser compacts older chart points after 4,000 samples and caps the change log at 1,000 entries. Reports use retained data, not the complete SQLite archive. The private API database retains all accepted packets until managed locally. Current inventory aliases, states, limits and change log are local to the browser, even for gateway mode. Acknowledgements in hardware mode are session-only and can reappear after history is read again. Avoid concurrent editors. No multi-user transaction guarantees are implied.
- **Notifications** appear in-app immediately on a new alert. Optional desktop notifications require explicit permission and a browser that supports Notification. Keep the dashboard open. Configured hosted sessions can opt into email. See [Warehouse and cloud](WAREHOUSE.md). Background push and SMS are unavailable.

## Hardware path

The ESP32 code checks for new cards approximately every 85 ms, halts a successfully selected card and stops crypto. A halted card normally needs to leave the RF field and re-enter to be rediscovered. The presence of a card is unknown after 1,500 ms without another accepted scan. Unsigned elapsed intervals handle counter rollover. Identical aliases within 1,500 ms are suppressed. The indicator changes every 300 ms with a 2 kHz tone when lit. OLED updates run separately at up to 10 Hz. Missing display hardware skips rendering. RTC and optional DHT reads use a three-second schedule, with a fresh clock read at scan time. Individual peripheral calls remain synchronous. Ambient readings can therefore predate the scan by up to one sampling interval under normal operation.

The reader holds a device-local NVS key and emits the first eight bytes of an HMAC-SHA256 digest as a tag alias. These aliases are device-specific and linkable over time. Erasing NVS changes the mapping. This is pseudonymization, not authentication. The USB sketch sends a heartbeat every five seconds. Radio networking and cloud credentials stay outside the sketch. The optional Blynk mirror runs on the laptop.

## Protocol 1

One newline-terminated JSON object per serial event. The bridge parses the object, checks the schema and transmits JSON over loopback to the same validator. The example below is synthetic.

```json
{"v":1,"device":"ESP32-R01","event_id":"abcdef01-2","type":"scan","alias":"TAG-0000000000000ABC","clock":"gateway","at":null,"valid":true,"c":24.5,"rh":53.2}
```

| Field | Contract |
|---|---|
| v, device | Integer 1 and exactly ESP32-R01 |
| event_id | Eight hexadecimal boot characters, hyphen, positive sequence up to ten decimal digits |
| type, alias | scan with TAG- and 16 uppercase hexadecimal characters, or heartbeat with an empty alias |
| clock, at | RTC with a valid UTC timestamp at second precision within ±120 seconds, or gateway with null |
| valid, c, rh | True with temperature −40 to 80 °C and humidity 0 to 100%, or false with both null |

Unknown keys, repeated keys, nonfinite values and mismatched types are rejected. The [heartbeat sample](../sample_data/heartbeat.json) contains no real tag or credential. Use only an isolated test database for synthetic API inputs.

## Private API

The Waitress server binds to 127.0.0.1 and accepts only loopback hosts. Supply two distinct random alphanumeric secrets of at least 32 characters. Each request uses `Authorization: Bearer <key>` with the appropriate scope. They are compared using a constant-time library function. No CORS or write route is provided on the public site.

| Request | Scope | Successful response |
|---|---|---|
| POST /api/v1/events with application/json | Device | 201 with seq and received in Unix milliseconds |
| GET /api/v1/events?after=0 | Viewer | 200 with an events array, at most 250 increasing rows after the cursor |

Error codes include 400 malformed or wrong time, 401 invalid scope, 409 repeated ID or same tag within 1.5 seconds, 413 over 1,024 bytes, 415 wrong media type, 429 over 120 authorized submissions per minute and 503 unavailable storage. The single-process rate window resets on restart. The SQLite events table uses seq as integer primary key, a unique device/event_id pair, receipt time, alias, JSON payload and a recent-alias index. An immediate transaction protects the duplicate check and insert. Persistent event IDs reject repeated packets. The gateway fallback cannot establish the age of an unseen packet. Do not expose the loopback HTTP service over a LAN. Remote service needs TLS, device provisioning, authorization, database lifecycle controls and monitoring.

The bridge retries timeouts, throttling and server errors after 1, 2 and 4 seconds. Serial reconnects use exponential backoff up to 30 seconds. A 128-slot memory queue drops excess packets and skips queued samples older than 15 seconds. A successful local write precedes optional Blynk mirroring. This is a bounded best-effort link. Power loss, an unplugged laptop or a prolonged network fault can lose events.

## Environmental analysis

Default examples are above 30 °C or above 70% relative humidity continuously for ten seconds. Equality does not trigger. Invalid pairs are excluded and reset the duration. A sample that returns inside limits closes the excursion. Alert acknowledgement and recovery are independent, so an open alert can describe a recovered condition. The offline timer is 20 seconds. Missed scans in this prototype are deliberate demo scenarios.

The short-window robust temperature score is the signed difference from the prior median divided by the larger of 0.5 °C and 1.4826 times its median absolute deviation. It uses at most 30 prior observations and needs at least 12 valid pairs. A score magnitude above four can flag a deviation below the absolute limit.

A separate **unsupervised five-nearest-neighbor model** runs in the browser. Its training window contains the last 20–60 valid pairs, excluding the query. Distance uses Euclidean coordinates of °C and humidity divided by five. The score averages the five smallest distances. The cutoff is the larger of 0.5 and the empirical 95th percentile of leave-one-out training scores. The dashboard reports the nearest example, timestamp, distance and cutoff. The reference set adapts to sustained shifts, so absolute thresholds remain independent. The model is advisory and does not issue safety decisions or damage predictions.

For field evaluation, capture consented runs with a reference instrument and time-synchronized annotations. Export the ambient CSV and keep it private. Split by day and device before tuning the cutoff. Assess false warnings per hour and detection delay per excursion on unseen days. No field accuracy is claimed.

## Interactive facility models

The browser builds each scene from deterministic geometry in [geometry.js](../web/geometry.js). [render.js](../web/render.js) projects the mesh, resolves surface visibility using a depth buffer and shades visible surfaces using cached light maps. [floor.js](../web/floor.js) uses the same projection for zone labels, the planned route and the animated load. During dragging, lower resolution limits CPU use. The static floor and its depth buffer are cached until the camera, facility or dimensions change. Performance depends on the browser and processor.

[facilities.js](../web/facilities.js) defines ten independent demo inventories. The original Bengaluru storage key is used until the first consolidated network save. The other sites use suffixed keys. The third zone keeps its original internal name for snapshot compatibility. Screens and movement exports show the local zone name. A successful transfer is a discrete event. The 1.9-second forklift animation conveys its direction, without claiming an actual speed or a collision-free path.

Pune offsets the demo temperature waveform by −21 °C and relative humidity by +12 percentage points. The initial upper limits are 7 °C and 82% with a 10-second delay. The high temperature preset injects 11.8 °C. These are synthetic examples for exercising notification logic. The offsets never apply to serial packets, and this demo cannot establish cold-chain compliance.

See [Network operations](NETWORK.md) for the transfer state machine, persistence, role checks and forecasting assumptions. Rebuild the optional facility thumbnails with Node 24 and ImageMagick using `node tools/previews.js`. The browser and standard build use the included images directly.


## Crew rendering

[crew.js](../web/crew.js) generates 148 simulated operators across the ten floor layouts. Only the current crew is drawn. Six actors per floor travel on staggered walking cycles. Other operators use hand scanners, tablets, desks or conveyors. A two-segment leg calculation connects the hip, knee and foot. The model projects each animated mesh against the saved depth buffer, allowing equipment to hide a person from the current viewpoint. A lower-cost static layout is used temporarily during camera drags. Crew animation targets approximately 20 frames per second, subject to browser speed.

These illustrations do not track badge holders or measure staffing. Movement paths are predefined and have no collision avoidance. The camera panel displays video from an authorized device independently of animation and inventory. No person detection, face identification or camera-to-floor mapping is performed.

## Assignment transactions

[roster.js](../web/roster.js) provides site-specific synthetic badge records, validated against the actor order in crew.js. The picker freezes the animation and projects numbered controls with the floor camera. [custody.js](../web/custody.js) validates configuration, checkout, handover, extension and return. The UI applies each change to a cloned site list, validates cross-site identity and checks the previous storage stamp before committing the combined network. A failed commit leaves the previous stored inventory intact. The site snapshot preserves optional equipment fields and up to 20 custody events per item. The inventory CSV exports current state. The audit log stores recent changes.

[Assignment guide](ASSIGNMENTS.md) · [Automated checks](../tests/custody.test.js)

## Stocktakes and maintenance

[review.js](../web/review.js) compares a normalized multiset of tag aliases with a zone inventory. A map across facilities separates unknown aliases from misplaced known stock. Matching is case-insensitive and repeated observations contribute to the read count only. Reconciliation takes linear time in observations plus registered assets before the UI sorts exceptions. The application recomputes results during save and uses the network revision check. Stocktake corrections are deliberately separate inventory actions.

Inspection writes validate staff, deadlines, condition, loan state, pending transfers and flex alerts. The snapshot validator permits only enumerated check types, outcomes, inspector badges and valid times. The UI uses fictional badge selection. These controls demonstrate policy and cannot authenticate a person. See [operator guide](OPERATIONS.md) for retention and deployment limits.
