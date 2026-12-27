import { createStore } from "./engine.js";
export const facilities = [
  {
    code: "BLR",
    city: "Bengaluru",
    title: "Electronics hub",
    area: "Electronics",
    parts: ["pallets", "racks", "esd", "repair", "conveyor", "gate"],
    prompt:
      "Pass a laptop through Dispatch. Check its assignment at the exit gate.",
    color: "#266dc6",
  },
  {
    code: "MAA",
    city: "Chennai",
    title: "Automotive depot",
    area: "Parts bay",
    parts: ["flatbed", "tyres", "motor", "lift", "pallets", "gate"],
    prompt:
      "Send a traction motor to Service. Test an overload before approving release.",
    color: "#cc5822",
    list: [
      "Gearbox",
      "Traction motor",
      "Hydraulic jack",
      "Brake caliper",
      "Alloy wheel",
      "Axle assembly",
      "Control unit",
      "Steering rack",
      "Diagnostic tool",
      "Torque driver",
      "Battery module",
      "Oil pump",
    ],
  },
  {
    code: "PNQ",
    city: "Pune",
    title: "Cold storage",
    area: "Chilled bay",
    parts: ["reefer", "coolers", "chiller", "plant", "bluebins", "gate"],
    prompt:
      "Move a sealed crate into the chilled bay. Choose Controls → High temperature to simulate cooling failure.",
    color: "#1c96ba",
    list: [
      "Insulated tote",
      "Sealed crate",
      "Temperature logger",
      "Dairy pallet",
      "Produce bin",
      "Coolant pack",
      "Reefer probe",
      "Cold box",
      "Thermal liner",
      "Chiller motor",
      "Pump unit",
      "Seal kit",
    ],
    temp: 7,
    humidity: 82,
  },
  {
    code: "BOM",
    city: "Mumbai",
    title: "Air cargo terminal",
    area: "Screening",
    parts: ["dollies", "uld", "scanner", "hangar", "jet", "gate"],
    prompt:
      "Send an airfreight unit to Screening and test an unrecognized exit badge.",
    color: "#6b5eb5",
    list: [
      "Cargo net",
      "Airfreight unit",
      "Dolly train",
      "Secure case",
      "Aircraft pallet",
      "Wheel chock",
      "Avionics crate",
      "ULD container",
      "Ramp radio",
      "Load restraint",
      "Tow bar",
      "Ground power unit",
    ],
  },
  {
    code: "HYD",
    city: "Hyderabad",
    title: "Fulfilment centre",
    area: "Sorting",
    parts: ["conveyor", "highbay", "sort", "pack", "van", "gate"],
    prompt:
      "Route a parcel tote from Sorting to Dispatch, then assign it for collection.",
    color: "#bf8020",
    list: [
      "Mobile scanner",
      "Parcel tote",
      "Parcel cage",
      "Roller cart",
      "Label printer",
      "Picker tablet",
      "Bin trolley",
      "Pallet scale",
      "Shipping carton",
      "Tape dispenser",
      "Packing bench",
      "Barcode tunnel",
    ],
  },
  {
    code: "COK",
    city: "Kochi",
    title: "Container yard",
    area: "Crane lane",
    parts: ["flatbed", "containers", "gantry", "crane", "ship", "gate"],
    prompt:
      "Move a shipping container to the crane lane and inspect the transfer record.",
    color: "#128074",
    list: [
      "Twist lock kit",
      "Shipping container",
      "Flat rack",
      "Lift spreader",
      "Dock pallet",
      "Seal reader",
      "Reefer unit",
      "Cargo sling",
      "Terminal tractor",
      "Fork extension",
      "Straddle carrier",
      "Dock radio",
    ],
  },
  {
    code: "BDQ",
    city: "Vadodara",
    title: "Chemical plant",
    area: "Process bay",
    parts: ["drums", "drums", "vessels", "plant", "drums", "gate"],
    prompt:
      "Review the transfer pump in the process bay and send it for service.",
    color: "#008577",
    list: [
      "Valve assembly",
      "Transfer pump",
      "Sealed drum",
      "Inspection tablet",
      "Flow meter",
      "Filter cart",
      "Steel tote",
      "Spill kit",
      "Sample case",
      "Drum truck",
      "Gasket kit",
      "Level gauge",
    ],
  },
  {
    code: "CJB",
    city: "Coimbatore",
    title: "Auto assembly",
    area: "Assembly line",
    parts: ["flatbed", "tyres", "assembly", "lift", "vehicles", "gate"],
    prompt:
      "Inspect a tagged chassis at the assembly line, then move it to Dispatch.",
    color: "#d75123",
    list: [
      "Drivetrain",
      "Vehicle chassis",
      "Seat frame",
      "Door module",
      "Inspection jig",
      "Powertrain",
      "Bearing kit",
      "Wheel set",
      "Weld fixture",
      "Battery case",
      "Paint panel",
      "Brake kit",
    ],
  },
  {
    code: "STV",
    city: "Surat",
    title: "Textile mill",
    area: "Weaving",
    parts: ["pallets", "rolls", "looms", "rolls", "conveyor", "gate"],
    prompt:
      "Select a fabric roll, inspect its tag at the weaving station and release it to Dispatch.",
    color: "#984d96",
    list: [
      "Thread spool",
      "Fabric roll",
      "Loom motor",
      "Shuttle",
      "Warp beam",
      "Dye lot tote",
      "Cotton bale",
      "Pattern tablet",
      "Weft feeder",
      "Tension gauge",
      "Bobbin case",
      "Packing roll",
    ],
  },
  {
    code: "NDA",
    city: "Noida",
    title: "IT office",
    area: "IT desk",
    parts: ["office", "cabinets", "office", "meeting", "office", "gate"],
    prompt:
      "Take a developer laptop to the IT desk. Assign its custodian before checkout.",
    color: "#356baf",
    list: [
      "Docking station",
      "Developer laptop",
      "Desk monitor",
      "Conference camera",
      "Badge reader",
      "Test phone",
      "Access point",
      "Headset",
      "Display adapter",
      "Tablet",
      "Server blade",
      "Desktop PC",
    ],
  },
];
export function demoKey(n) {
  return n ? "demo-" + facilities[n].code : "demo";
}
export function displayZone(n, z) {
  return z === "Electronics" ? facilities[n].area : z;
}
export function createFacility(n, t = Date.now()) {
  const f = facilities[n],
    db = createStore(t);
  if (f.list) {
    const ids = new Map();
    db.assets.forEach((a, j) => {
      const id = f.code + "-" + String(j + 1).padStart(4, "0");
      ids.set(a.id, id);
      a.id = id;
      a.name =
        f.list[j % 12] + " " + String(1 + Math.floor(j / 12)).padStart(2, "0");
      a.category = f.area;
      a.icon = ["box", "package", "gauge", "tags", "layers", "wrench"][j % 6];
    });
    db.events.forEach((e) => {
      e.id = ids.get(e.id);
      if (e.reader === "Assembly") e.reader = f.area;
    });
  }
  calibrateDemo(db, n);
  if (f.temp) {
    for (const a of db.readings) {
      a.c = +(a.c + db.tempOffset).toFixed(1);
      a.rh = +(a.rh + db.humidityOffset).toFixed(1);
      delete a.score;
    }
    db.alerts = db.alerts.filter((a) => ["temp", "rh"].includes(a.key));
    for (const a of db.alerts)
      a.reason =
        a.key === "temp" ? "10.4 °C exceeded 7 °C" : "85.2% exceeded 82%";
  }
  return db;
}
export function calibrateDemo(db, n) {
  const f = facilities[n];
  db.facility = f.code;
  db.readerNames = ["Receiving", n ? f.area : "Assembly", "Dispatch"];
  if (f.temp) {
    db.tempOffset = -21;
    db.humidityOffset = 12;
    db.limits.temp = f.temp;
    db.limits.rh = f.humidity;
  }
}
