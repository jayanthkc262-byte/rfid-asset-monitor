# RFID Asset Monitor | Operator guide and readiness review

[Inventory](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#inventory) · [Network](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#network) · [Warehouse](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#warehouse) · [Reports](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#reports)

Use Demo mode and one editing tab. A clean browser starts with 480 assets in ten fictional facilities, 148 animated workers and four shared staff badges. Saved changes can alter these totals. Use fictional aliases only.

## A five-minute demonstration

| Task | Action | Expected result |
|---|---|---|
| Register | In Inventory choose Vadodara and Add asset. Enter Pump inspection tablet and leave the suggested alias. Choose Save and assign. | The new tablet has a unique tag and appears in Receiving. |
| Allocate | Select BDQ-W01 and a future return date. Confirm. | Search by badge to see the holder and deadline. |
| Hand over | Open the tablet in Warehouse, select a worker in 3D and choose 02. Confirm handover. | The badge changes to BDQ-W02. The zone stays the same. |
| Check in | Return the tablet with Needs inspection. | It goes to Receiving. New assignments are blocked. |
| Release | In Inventory choose Inspections, find the tablet and click Inspect. Select an inspector, Function test, Passed and the next inspection date. Save inspection. | The asset shows its inspection history and can be assigned again. |
| Reconcile | Open Stocktake at Receiving. Select the counter and Simulate scan. Review the differences and save. | A typical test includes a duplicate read, one unexpected item, one unknown tag and one unseen item. Saving discrepancies adds an alert. |
| Recheck | Use All counts, Simulate full match and Save stocktake. | A second count with zero discrepancies is saved alongside the first. Earlier alerts can be acknowledged separately. |
| Export | Open Reports in Inventory. Download the assignment, inspection, stocktake and change records. | Data includes the synthetic source and site code. Times of events are UTC. Calendar dates use the browser timezone. |

## What the controls enforce

- **Stocktake** accepts up to 1,000 observations pasted as aliases with spaces, commas, semicolons or line breaks. The separate empty-zone checkbox confirms an intentional zero-read count. Alerts indicate a need to investigate. An unseen item may have been missed by the reader. A count never marks an item stolen, moves stock or changes its holder.
- **Inspection** lists holds and inspections coming up within seven days. A checked-out asset must come back before inspection. Only simulated quality or maintenance staff can record a result. Failed checks remain on hold. A flex warning also needs a repeat test in Warehouse. Editing a profile or rescheduling an overdue date cannot stand in for a passed check.
- **Transfer** requires eligible equipment, a dispatch badge and a different receiving employee from the destination or shared staff. Pending transfers reserve the item. Complete or cancel in Network before editing, assigning, moving or inspecting it.
- **Persistence** retains the last ten counts per site and twenty inspection and twenty custody events per item. Count reports include one row per unique observed or unseen alias in each retained count. Asset histories follow the item across transfers. Each count stays at its original site. Local changes are limited by browser storage. Export before clearing site data, resetting, or replacing a device. Private snapshots can include inspections and custody. They exclude stocktake sessions, the network ledger and raw hardware records.
- **Alerts** are visible in the app. The stocktake alert is a local record. Acknowledgement does not correct inventory. Email is optional for supported alerts with configured sending and opt-in. No background delivery guarantee is offered.

## Readiness for a real deployment

| Area | Included in this project | What remains before production |
|---|---|---|
| Reader | Preserved firmware, upgraded ESP32 sketch and private USB gateway | Check actual pins, RFID range, card aliases, RTC accuracy, OLED and indicators on the bench. Test power loss and reconnection. |
| Sensors | Simulated temperature, humidity, pressure and bend. Optional DHT22 firmware target | Compare real DHT readings with a reference. Select and implement the flex sensor circuit and firmware, calibrate readings and define operating limits for each asset class. |
| Staff | Site badge and permission rules for the demonstration | Connect an approved employee directory, authenticate users, enforce authorization on the server and review access periodically. |
| Records | Browser demo, optional personal snapshots, separate private SQLite reader events | Implement a shared transactional inventory, reader-to-zone mapping, authenticated device ingestion, concurrent editing rules, retention and restore tests. |
| Cameras | Generated workplace illustrations, simulated scenes, user-selected local video or a device camera with permission | Connect only authorized feeds through a private service. Define access, disclosure and retention before collecting any identifiable footage. |
| Alerts | In-app alerts, optional desktop notifications and configurable hosted mail | Configure verified sending and opt-in, test delivery and retries, set up unattended monitoring for closed-tab operation and renew any previously exposed Blynk credentials privately. |
| Analytics | Statistical anomaly detection, movement scores and hourly scan estimates | Collect labelled operational data, quantify false alarms and calibrate thresholds per environment. A reading cannot establish damage. |
| Release | Browser app, offline shell, source, local tests and CI workflow | Validate Windows and mobile installation, actual offline recovery, private integration and GitHub Actions after repository upload. |

For Windows, open the extracted folder containing **README.md** in VS Code. With Python 3.12 installed, double-click **demo.bat** or use the commands in [the README](../README.md). If an installed copy shows old controls, open [Mobile app](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#install), check for updates and reopen when offered.

See [hardware setup](HARDWARE.md), [engineering notes](TECHNICAL.md), [test evidence](TESTING.md), [cloud setup](WAREHOUSE.md) and [publishing](PUBLISHING.md).
