# Manage equipment and assignments

[Open Inventory](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#inventory) · [Open Warehouse](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#warehouse)

Use Demo mode. Choose a facility in Inventory before adding equipment. Your demo changes stay in this browser unless you explicitly save a private backup. Keep one editing tab open. If another tab saves first, reload before continuing. Use fictional aliases and sample items only.

## Configure a tablet and assign it

1. Choose **Vadodara · Chemical plant**. Open **Add asset**.
2. Name it **Pump inspection tablet**. Keep the suggested unique RFID alias. Set category to **Tools**, starting zone to **Receiving** and model to **Rugged 8**. A unique serial alias and inspection date are optional.
3. Choose **Save and assign**. This first registers the asset. Closing the employee form leaves the registered item available.
4. Choose **BDQ-W01**, check the displayed role and return date, and select **Confirm assignment**. Deadlines use local time at the end of the chosen day.
5. Find the item by badge or alias. Open the item name, then **Open in warehouse**. Choose **Select worker in 3D** to freeze the view and display badge numbers. Choose **02** and verify both employees before confirming handover. The item's physical zone stays the same.
6. To change a deadline, open the asset name and select **Extend date**. The new date must be later. The asset detail shows the last 20 assignment changes separately from RFID observations.
7. Choose **Return**, select **Needs inspection** and confirm. The item moves to Receiving and its employee clears. **Review hold** explains what is blocking checkout. Use **Record inspection** to select an inspector, check, outcome and next date. See [the operator guide](OPERATIONS.md). Separate flex warnings require their own follow-up.
8. Use **Export CSV** for the filtered inventory. **Employees** lists holdings by simulated employee. Use **Network → Transfers** to move eligible assets between facilities with a second receiving badge.

## What the simulation enforces

- Ten sites have 148 internal crew badges in total. Each site also offers the four original shared employees. Role labels and names are fictional. Crew numbers identify a site-specific actor. Existing assignments in saved demos are retained.
- The alias stays fixed once registered. Equipment cannot be assigned twice. Only people at the current site or shared staff can receive its assets. The dispatch and exit rules still apply. A floor badge grants internal access only.
- Handover changes the holder without relocating the asset. A return sends it to Receiving. Pending transfers block configuration and assignment. A condition hold, an overdue inspection or a flex warning prevents a new loan or handover. An item already at the exit must be returned first.
- **Assigned**, **Overdue** and **On hold** can overlap. The **Ready to assign** count excludes held items. A scan alone never changes ownership.
- The demo uses browser storage and simulated badge selection. It does not authenticate a real employee or write to a physical tag. Device video is independent. Use the separate private reader gateway for hardware observations.

If an older interface remains installed, use [Mobile app](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/#install) → **Check for updates** → **Update and reopen** when offered.
