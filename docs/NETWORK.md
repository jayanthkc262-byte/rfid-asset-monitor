# Warehouse network

[Open the network dashboard](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#network) in Demo mode. No connected hardware is needed. Existing browser edits are retained, so totals may differ from the starting 480 assets.

## Follow a crate

1. Open **Asset search** and enter `PNQ-0002`. This is the first sealed crate in Pune. Search also accepts employee names, cities, categories and multiple words. The summary counts are shortcuts to specific filters.
2. Select **Review**. Inspect recent scans, set the next inspection date if needed and open **Locate in 3D**. The selected tag is amber. Coordinates inside a zone are illustrative.
3. Choose **Network → New transfer**. Select Pune as the source, Mumbai as the destination and the sealed crate. Choose a dispatch employee and submit the request.
4. In **Transfers**, open **Review request**. Choose a different receiving employee. Confirm receipt and search for the original tag. The asset should be in Mumbai's Receiving zone. Inventory totals across sites should remain unchanged. You can return it by repeating the workflow in reverse.
5. Open **Insights**. Select a cell to see the assets in that zone. Use **Print / PDF** for a browser printout, **Export** for the inventory CSV or **Export log** for transfer history. The inventory export respects the current asset search.

## Movement and consistency

A pending request leaves custody with the source. Receipt checks the dispatcher's simulated permission, different receiving badge, item identity, location, duplicate tags, active loans, service deadline, flex hold, reader availability and receiving capacity. A changed asset may require cancellation and a new request. Each site retains at least one training asset. Prior local movement decisions travel with the closed request. Scan and audit history stay with the originating site. The receiving site records an inbound observation.

On the first network transaction, the application saves the ten demo stores and ledger in a single localStorage entry. Transfers use cloned records so a rejected write does not partially update inventory. The last 200 entries plus any older open requests are retained, with at most 50 open requests. Use one active tab. A revision check catches stale tabs but localStorage does not support multi-user transactions. Browser storage quotas and clearing site data can affect persistence. Export before resetting. Personal cloud backups cover one site's inventory and local moves only. They do not include the network ledger.

## Monitoring and analysis

- **3D floor** has day and night lighting, switchable tag markers, zone load shading, camera presets and an animated forklift for approved local moves. Reduced motion skips the animation. Tag positions show membership of an operational zone. A scanner alone does not give continuous indoor coordinates.
- **Occupancy** compares asset counts with example capacities of 14, 20, 16, 12, 14 and 8 for Receiving, Storage, the specialist bay, Service, Dispatch and Exit gate. Amber begins at 75% and red at 100%. A full Receiving zone prevents another inter-site receipt. Local training moves can deliberately exceed the threshold.
- **Environmental review** compares each valid temperature and humidity pair with five neighbours in that site's recent baseline. The displayed model score is followed by its threshold. Absolute limits are checked separately. All ten simulators advance on a five-second foreground timer in Demo mode. Paused sites skip updates. A disconnected reader does not provide fresh readings.
- **Scan volume** forecasts the next hour with weights 1, 2 and 3 on the three most recent completed hourly counts. Mean absolute error uses the nine earlier one-step predictions in the twelve-hour window. The estimate includes synthetic scans and gaps. It measures simulated reader activity and cannot estimate product demand or equipment failure.
- **Scan code** uses the browser's BarcodeDetector with camera permission where supported. Labels should contain the asset ID as plain text. Manual entry and keyboard-style barcode readers work without camera access. Scanning here searches the catalog and never authorizes a movement.

## Optional team review

The public demo uses fictional badge names. A separate Worker endpoint enforces roles for shared facility summaries only. Personal backups remain private. Set the private Worker environment value `RFID_TEAM_ROLES` to a JSON object mapping approved lowercase account emails to roles. Never commit the real mapping. By default nobody has access. On the authenticated deployment, configured users can select **Cloud → Team review**.

| Role | Rights |
|---|---|
| security | Read asset and flex hold counts and review state |
| operator | View and submit the four aggregate counts |
| manager | Operator rights and approval |
| admin | Manager rights and clearing a summary |

GET /ops/team?facility=BLR returns the latest permitted counts and revision. POST accepts a matching revision and submit, approve or clear action. Submit allows integers for assets, loan, service and holds. New submissions reset approval. The role comes from the server mapping and trusted sign-in headers. The deployment must strip spoofed identity headers. Only enabled users can access these shared counts. Real names, employee records, individual tags and telemetry are excluded. Counts are manually submitted demo values and are not certified physical stock.

[Warehouse controls and personal cloud setup](WAREHOUSE.md) · [Engineering notes](TECHNICAL.md)
