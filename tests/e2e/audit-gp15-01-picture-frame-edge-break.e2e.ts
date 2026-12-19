import { describe, expect, it } from "vitest";
import { cad, exact } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import type { PictureFrameOutline, PictureFrameProfile, PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

function frame(pictureFrame: PictureFrameSettings = {}, changes: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((a) => a.kind === "pictureFrame")!;
  return { ...makeShapeFromAsset(asset), ...pictureFrameNaturalSize(pictureFrame), pictureFrame, hole: false, ...changes };
}

describe("Audit gp15-01: pictureFrame exact solid with edgeBreak = 0", () => {
  it.each<{ outline: PictureFrameOutline; profile: PictureFrameProfile; edgeBreak: number }>([
    { outline: "rect", profile: "ogee", edgeBreak: 0 },
    { outline: "rect", profile: "astragal", edgeBreak: 0 },
    { outline: "arch", profile: "ogee", edgeBreak: 0 },
    { outline: "arch", profile: "astragal", edgeBreak: 0 },
    { outline: "rect", profile: "ogee", edgeBreak: 0.01 },
    { outline: "rect", profile: "astragal", edgeBreak: 0.01 },
  ])("builds a valid exact solid matching the mesh for %j", ({ outline, profile, edgeBreak }) => {
    const mark = cad.checkpoint();
    try {
      exact(frame({ outline, profile, edgeBreak }));
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("keeps default edgeBreak > 0 ogee and astragal bodies valid and unchanged", () => {
    for (const profile of ["ogee", "astragal"] as const) {
      const mark = cad.checkpoint();
      try {
        const solid = exact(frame({ outline: "rect", profile }));
        expect(cad.getSubShapes(solid, "edge").length).toBeGreaterThan(0);
      } finally {
        cad.releaseSince(mark);
      }
    }
  });
});
