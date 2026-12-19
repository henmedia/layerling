import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { pulleyShellPlanOf } from "@/lib/cadShell";
import { SKADIS_RAIL_PEG_DIAMETER, SKADIS_RAIL_PEG_HEIGHT, SKADIS_RAIL_PEG_NECK, SKADIS_SCREW_HEAD, SKADIS_SCREW_HOLE } from "@/lib/skadisGeometry";

/*
 * The slot peg as an exact CAD body (asked for in #2853, after the slot back): one valid solid with the volume and the
 * size of the mesh the editor draws, its neck, head and screw hole true cylinders and its step and countersink true
 * cones. It goes into a STEP file, cuts as a hole and takes the edge tools; Hollow refuses it at once, as it has no
 * room for a cavity.
 */

function peg(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisRailPeg")!;
  return { ...makeShapeFromAsset(asset), hole: false, ...overrides };
}

function surfaceTypes(solid: ShapeHandle) {
  const counts: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) {
    const type = cad.surfaceType(face);
    counts[type] = (counts[type] ?? 0) + 1;
  }
  return counts;
}

describe("Slot peg as a CAD body", () => {
  it("has a cylinder for the neck, the head and the screw hole, a cone for the step and the countersink, and two flat ends", () => {
    expect(surfaceTypes(exact(peg()))).toEqual({ plane: 2, cylinder: 3, cone: 2 });
  });

  it("stands on its neck with the head on top, the screw hole open at both ends", () => {
    const solid = exact(peg({ x: 0, z: 0, elevation: 0 }));
    const box = cad.getBoundingBox(solid, { precise: true });
    expect(box.ymax - box.ymin).toBeCloseTo(SKADIS_RAIL_PEG_HEIGHT, 4);
    expect(box.xmax - box.xmin).toBeCloseTo(SKADIS_RAIL_PEG_DIAMETER, 4);
    // The flat ends: a ring round the hole at the neck below, and a ring round the countersink at the head above.
    const ends = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "plane").map((face) => {
      const at = cad.getBoundingBox(face, { precise: true });
      return { y: at.ymin - box.ymin, width: at.xmax - at.xmin, area: cad.getSurfaceArea(face) };
    }).sort((a, b) => a.y - b.y);
    expect(ends[0].y).toBeCloseTo(0, 6);
    expect(ends[0].width).toBeCloseTo(SKADIS_RAIL_PEG_NECK, 4);
    expect(ends[0].area).toBeCloseTo((Math.PI / 4) * (SKADIS_RAIL_PEG_NECK ** 2 - SKADIS_SCREW_HOLE ** 2), 3);
    expect(ends[1].y).toBeCloseTo(SKADIS_RAIL_PEG_HEIGHT, 6);
    expect(ends[1].area).toBeCloseTo((Math.PI / 4) * (SKADIS_RAIL_PEG_DIAMETER ** 2 - SKADIS_SCREW_HEAD ** 2), 3);
  });

  it("places a turned, mirrored and raised peg", () => {
    exact(peg({ rotation: 30, rotationX: 90, mirrorX: true, elevation: 3, x: 12, z: -7 }));
  });

  it("goes through STEP and cuts as a STEP hole", async () => {
    const shape = peg();
    expect(stepSourceForShape(shape)).toBe("enclosure");
    metricsMatch(await stepBody([shape]), shape, true);
    await verifyCut(shape);
  });

  it("can fillet, chamfer and grow an outward edge", () => checkEdges(exact(peg())));

  it("is refused by Hollow at once: there is no room for a cavity round the screw hole", () => {
    const part = cadModifierEnclosureForShape(peg())!;
    expect(pulleyShellPlanOf([{ enclosure: part }])).toEqual({ kind: "refuse" });
  });
});
