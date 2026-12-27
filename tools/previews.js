// Optional thumbnail regeneration. The ten published images are already included.
import { execFileSync } from "node:child_process";
import { renderModel, renderCrew } from "../web/render.js";
import { startView } from "../web/floor.js";
import { facilities } from "../web/facilities.js";
for (const [index, f] of facilities.entries()) {
  const frame = {},
    view = startView();
  const base = renderModel(index, view, 1100, 600, false, frame);
  const rgba = renderCrew(base, frame.depth, 1100, 600, view, index, 1.3);
  execFileSync(
    "convert",
    [
      "-size",
      "1100x600",
      "-depth",
      "8",
      "rgba:-",
      "-resize",
      "640x",
      "-quality",
      "83",
      "web/" + f.code + ".webp",
    ],
    { input: Buffer.from(rgba) },
  );
}
