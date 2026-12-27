# Warehouse operations

The public site opens on a six-zone training floor. All crew avatars and badges are fictional. The floor shows the last **approved demo movement** for each item. A background RFID observation on the Reader page changes scan history only. It cannot authorize an exit or prove physical possession.

[Network search, transfers, analytics and team review](NETWORK.md)

## Explore ten facilities

Each city represents a fictional operation. The models illustrate equipment and zone placement. They are schematic and do not reproduce actual buildings, equipment dimensions or real inventory.

| Facility | Start with Load example | What to check |
|---|---|---|
| Bengaluru electronics hub | Laptop to Dispatch | Assign an employee and compare badge decisions |
| Chennai automotive depot | Traction motor to Service | Apply a simulated flex overload and check the hold |
| Pune cold storage | Sealed crate to Chilled bay | Trigger High temperature in Controls and inspect recovery |
| Mumbai air cargo | Airfreight unit to Screening | Compare the approved move with Test denied exit |
| Hyderabad fulfilment centre | Parcel tote to Dispatch | Assign the tote and review Employees |
| Kochi container yard | Shipping container to Crane lane | Open the latest movement and export it |
| Vadodara chemical plant | Transfer pump to Service | Review the process bay and drum stores |
| Coimbatore auto assembly | Vehicle chassis to Dispatch | Inspect the assembly line in Crew close-up |
| Surat textile mill | Fabric roll to Dispatch | Locate the looms and compare the movement log |
| Noida IT office | Developer laptop to Service | Confirm the assignment before releasing the device |

Switch sites with the city buttons or the phone location menu. **Crew close-up** frames the central work area. **Pause crew** freezes the simulated people independently from the RFID simulator. **Full floor** restores the camera. **Device camera** opens a local preview panel. Select Start camera with permission to see a real scene. Close the panel to return to transfers. Digital crew gestures do not change the inventory.

**Load example** selects a task. **Move asset** records it. To repeat a completed handoff, first move the asset back to its starting zone. A reset in Settings affects only the selected demo. Each facility starts with 48 synthetic items. Browser storage preserves edits on that device when enabled.

Drag the floor to orbit or tilt. Use Pan mode or Shift-drag to reposition. Zoom with the plus and minus controls. Focus the canvas and use the arrow keys to orbit or Home to reset. **Views** includes overhead, low aisle, reverse, selected asset and destination views. Switch labels off to see the equipment. **Zone stock** lists each zone's assets even while labels are hidden.

## Demonstration in Bengaluru

1. Select a laptop. Click **Test denied exit**. The simulator tries an unknown badge, records a denial and leaves the current zone unchanged. Inspect the reason and select **Done**.
2. Choose **Assign asset** and confirm a logistics employee and return date. The inventory becomes checked out. A maintenance badge works only inside the building.
3. Click **Dispatch** on the floor and **Move asset**. Watch the route marker and check the log. Try **Exit gate** with a different badge to see the mismatch.
4. Choose **Flex sensor**, **Overload preset**, then **Apply reading**. Return to **Transfer** and try the exit with the correct badge. A hold prevents release.
5. Apply **Normal preset** in the sensor tab. Select the assigned badge and check the exit again. **Return asset** checks the item in at Receiving. Click a log row to see its decision report or open **Full report** to print or export.
6. Open **Inventory** and edit an asset to set a service date. Overdue inspection and return deadlines block an exit. To review current loans choose **Employees**.

### Rules and analytics

- The floor combines web/geometry.js, web/render.js and web/floor.js. The rotation button turns the camera 45 degrees. An approved transfer animates a loaded forklift along a schematic aisle route unless reduced motion is enabled. Each item has a zone only. The animation does not measure coordinates.
- web/operations.js stores up to 500 decisions. A successful internal transfer requires a recognized badge. Exits also require an active assignment, matching badge, exit permission, current return and maintenance dates and no active flex hold. These rules are client-side simulation logic. Never use them to unlock a physical gate.
- The flex controls simulate relative pressure from 0 to 100 percent and bend from 0 to 90 degrees. A reading at or above 70 percent or 35 degrees opens an alert. Both values must be below their thresholds for recovery. These illustrative thresholds have no calibrated connection to physical damage.
- The route estimator is a first-order transition model. Each origin starts with a row of fictional frequencies and one smoothing count per zone. The model adds the latest 200 retained successful non-self transitions for that origin. The proposed destination count divided by the row total gives the pre-move estimate. Approved moves below 5 percent generate a review alert. Denials are excluded from training. No field accuracy or theft prediction is claimed.
- Environmental k-nearest neighbors, movement probabilities and badge policy are separate. A rare transfer can still be authorized.

## Private cloud backup

On the hosted site, **Cloud** uses optional platform sign-in. The local demo works without a network after assets load. On localhost the cloud UI is intentionally unavailable. Do not enter real employee names, raw RFID identifiers or confidential asset records.

The Worker in cloud/api.js relies on Sites to authenticate requests and supply the verified user ID and email. Only run this code behind that trusted identity boundary. Never expose the Worker directly with client-controlled identity headers. Account keys scope all SQL operations. Writes require same-origin JSON and a client header.

| Endpoint | Function |
|---|---|
| GET /ops/account | Guest status or current account backup revision and email availability |
| POST /ops/save | Explicitly replace the private snapshot if the revision matches |
| GET /ops/restore | Retrieve the signed-in user's inventory and movement snapshot |
| POST /ops/preference | Opt in to email, or disable it, when a sender is configured |
| POST /ops/notify | Request a fixed message for an allowed demo event |

The D1 migration in drizzle/0000_workspace.sql supports one backup row per user and facility. The facility query parameter accepts BLR, MAA, PNQ, BOM, HYD, COK, BDQ, CJB, STV or NDA. Omitting it selects Bengaluru and preserves the original account backup. Email preference and cooldown are shared across facilities. A backup contains up to 500 assets and 500 movements, within a 350,000-byte request limit. Only approved fields survive validation. A stale write returns HTTP 409. Reopen Cloud and review the backup timestamp before replacing it. Restoring replaces the active browser's demo inventory and clears local scan and alert history. Hardware records, keys, live packets, chart history and audit logs are excluded. Local demo data remains after sign-out. This is a personal backup, without shared editing or continuous cross-device sync.

## Email setup and limits

The site operator must set RESEND_API_KEY and RFID_FROM as private Worker environment values using a verified sender. Never paste credentials into source, browser settings or GitHub. Sign in and opt in under **Cloud**. The destination comes from the signed-in account. A request cannot specify arbitrary recipients or message content. Check the last request in Cloud. Acceptance by the provider does not establish delivery.

Only an open demo tab generates email requests. The server permits one attempt per account every five minutes. Concurrent alerts may be grouped into a single on-screen notice with only the newest eligible alert submitted. Attempts within the cooldown are skipped. No background email scheduler is included. For a public service, add global quotas, operational monitoring and a production access policy before enabling billable sending.

## Build targets

Use Node 24. Run npm test for the domain and SQL checks, then npm run build for the static demo. To deploy the cloud service, use a separate clean staging directory containing web, cloud, drizzle and package.json. Bind D1 as DB. The Sites source manifest uses the existing project's own project_id and d1 set to DB. Run node cloud/build.js from that directory to create dist/server/index.js and copy the Sites manifest when present. Apply the schema migration before serving requests. Do not serve the Worker bundle as a static website. Publish only through the authenticated Sites runtime. Run the separate Python gateway locally for ESP32 events.
