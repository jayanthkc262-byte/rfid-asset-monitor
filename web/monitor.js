// Receipts of new frames, not the presence of a video element, determine live status.
export function frameState({
  kind,
  active,
  muted,
  ready,
  paused,
  ended,
  last,
  now,
}) {
  if (kind === "file")
    return ended
      ? "Playback ended"
      : paused
        ? "Playback paused"
        : "File playback";
  if (kind !== "camera" || !active || ended) return "Disconnected";
  if (muted || paused || !ready || last === null || now - last > 3000)
    return "No fresh frames";
  return "Live camera";
}
export const stations = [
  {
    name: "Warehouse receiving",
    city: "Hyderabad",
    area: "Dock 04",
    site: 4,
    id: "HYD-0002",
    asset: "Parcel tote",
    steps: [
      "Unload at the receiving dock",
      "Read the RFID label",
      "Verify the parcel manifest",
      "Release to sorting",
    ],
  },
  {
    name: "Automotive factory",
    city: "Chennai",
    area: "Line 02",
    site: 1,
    id: "MAA-0002",
    asset: "Traction motor",
    steps: [
      "Receive a motor assembly",
      "Match the component tag",
      "Run a strain check",
      "Send the unit for inspection",
    ],
  },
  {
    name: "IT office",
    city: "Bengaluru",
    area: "Equipment desk",
    site: 0,
    id: "AST-1002",
    asset: "ThinkPad laptop",
    steps: [
      "Check the laptop tag",
      "Verify the employee badge",
      "Record custody and due date",
      "Confirm the handover",
    ],
  },
  {
    name: "Electronics factory",
    city: "Bengaluru",
    area: "Quality lab",
    site: 0,
    id: "AST-1004",
    asset: "USB oscilloscope",
    steps: [
      "Check in test equipment",
      "Verify the calibration date",
      "Review the board test",
      "Return the instrument to storage",
    ],
  },
];
export function cameraError(name) {
  return (
    {
      NotAllowedError:
        "Camera permission was denied or blocked. Allow access in your browser settings.",
      NotFoundError: "No camera found. Connect a webcam or try your phone.",
      NotReadableError: "Camera busy. Close other camera apps and retry.",
      OverconstrainedError: "This camera is unavailable. Select another input.",
    }[name] || "Unable to open video. Try another camera or a supported file."
  );
}
