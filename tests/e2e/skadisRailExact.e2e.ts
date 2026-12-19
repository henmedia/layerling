import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { pulleyShellPlanOf } from "@/lib/cadShell";
import {
  SKADIS_RAIL_EXACT_MAX_SLOTS,
  SKADIS_RAIL_OCTAGON_DEPTH,
  SKADIS_RAIL_OCTAGON_HEAD,
  SKADIS_RAIL_OCTAGON_NECK,
  SKADIS_RAIL_PITCH,
  SKADIS_RAIL_SLOT_DEPTH,
  SKADIS_RAIL_SLOT_HEAD,
  SKADIS_RAIL_SLOT_NECK,
  SKADIS_RAIL_STOP,
  type SkadisRailSlot,
} from "@/lib/skadisGeometry";

/*
 * The slot back as an exact CAD body (asked for in #2853): with round and with eight-sided slots it is one valid solid
 * with the volume and the size of the mesh the editor draws, its slots open at the bottom edge and closed at the top,
 * and with the faces its cross-section predicts: true cylinders and a cone in the round stop, flat faces alone in the
 * eight-sided one. It goes into a STEP file, cuts as a hole and takes the edge tools; Hollow
 * refuses it at once, as it has no room for a cavity.
 */

function rail(slot: SkadisRailSlot = "round", overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisRail")!;
  return { ...makeShapeFromAsset(asset), hole: false, ...(slot === "octagon" ? { skadisRailSlot: "octagon" as const } : {}), ...overrides };
}

function surfaceTypes(solid: ShapeHandle) {
  const counts: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) {
    const type = cad.surfaceType(face);
    counts[type] = (counts[type] ?? 0) + 1;
  }
  return counts;
}

/** The area of the body's faces lying in the plane y = at: the bottom edge's face or the top edge's. */
function areaAtY(solid: ShapeHandle, at: number) {
  let area = 0;
  for (const face of cad.getSubShapes(solid, "face")) {
    const box = cad.getBoundingBox(face, { precise: true });
    if (Math.abs(box.ymin - at) < 1e-6 && Math.abs(box.ymax - at) < 1e-6) area += cad.getSurfaceArea(face);
  }
  return area;
}

describe("Slot back as a CAD body", () => {
  it("round slots: one slot has two half cylinders, a cone and flat faces", () => {
    const solid = exact(rail("round", { width: 30 }));
    // The plate's six faces, the run's two neck walls, two flanks, two head walls and the slot's floor.
    expect(surfaceTypes(solid)).toEqual({ plane: 13, cylinder: 2, cone: 1 });
  });

  it("eight-sided slots: one slot has flat faces alone", () => {
    const solid = exact(rail("octagon", { width: 30 }));
    // As the round slot's thirteen, and the stop's three upper flats on each of its three steps.
    expect(surfaceTypes(solid)).toEqual({ plane: 22 });
  });

  it.each(["round", "octagon"] as const)("%s slots: three slots, 25 mm apart, open at the bottom and closed at the top", (slot) => {
    const shape = rail(slot);
    const solid = exact(shape);
    const { width, height } = shape;
    const depth = shape.depth!;
    const [neck, head, deep] = slot === "octagon"
      ? [SKADIS_RAIL_OCTAGON_NECK, SKADIS_RAIL_OCTAGON_HEAD, SKADIS_RAIL_OCTAGON_DEPTH]
      : [SKADIS_RAIL_SLOT_NECK, SKADIS_RAIL_SLOT_HEAD, SKADIS_RAIL_SLOT_DEPTH];
    // The top edge is whole; the bottom edge has lost each slot's cross-section, which is at least its neck's width
    // over its whole depth and at most its head's.
    expect(areaAtY(solid, height)).toBeCloseTo(width * depth, 4);
    const lost = width * depth - areaAtY(solid, 0);
    expect(lost).toBeGreaterThan(3 * neck * deep);
    expect(lost).toBeLessThan(3 * head * deep);
    // The slots reach from the bottom edge to half the head above the stop's centre, 12.5 mm below the top edge.
    const slotFaces = cad.getSubShapes(solid, "face").map((face) => cad.getBoundingBox(face, { precise: true })).filter((box) => box.zmin > -depth / 2 + 1e-6 && box.zmax < depth / 2 - 1e-6);
    expect(Math.max(...slotFaces.map((box) => box.ymax))).toBeCloseTo(height - SKADIS_RAIL_STOP + head / 2, 4);
    expect(Math.min(...slotFaces.map((box) => box.ymin))).toBeCloseTo(0, 6);
    expect(Math.max(...slotFaces.map((box) => box.zmax))).toBeCloseTo(-depth / 2 + deep, 6);
    expect(Math.max(...slotFaces.map((box) => box.xmax))).toBeCloseTo(SKADIS_RAIL_PITCH + head / 2, 4);
  });

  it("places a wide, low, turned and mirrored back", () => {
    exact(rail("round", { width: 160, height: 25, depth: 12, rotation: 30, rotationX: 15, mirrorX: true, elevation: 3 }));
    exact(rail("octagon", { width: 160, height: 40, depth: 9, rotation: -45, x: 12, z: -7 }));
  });

  it("leaves a back with more slots than the kernel should cut to its mesh", () => {
    const widest = (SKADIS_RAIL_EXACT_MAX_SLOTS - 1) * SKADIS_RAIL_PITCH + 30;
    expect(cadModifierEnclosureForShape(rail("round", { width: widest }))).not.toBeNull();
    expect(cadModifierEnclosureForShape(rail("round", { width: widest + SKADIS_RAIL_PITCH }))).toBeNull();
  });

  it.each(["round", "octagon"] as const)("%s slots: goes through STEP and cuts as a STEP hole", async (slot) => {
    const shape = rail(slot);
    expect(stepSourceForShape(shape)).toBe("enclosure");
    metricsMatch(await stepBody([shape]), shape, true);
    await verifyCut(shape);
  });

  it.each(["round", "octagon"] as const)("%s slots: can fillet, chamfer and grow an outward edge", (slot) => checkEdges(exact(rail(slot))));

  it("is refused by Hollow at once: there is no room for a cavity behind the slots", () => {
    for (const slot of ["round", "octagon"] as const) {
      const part = cadModifierEnclosureForShape(rail(slot))!;
      expect(pulleyShellPlanOf([{ enclosure: part }])).toEqual({ kind: "refuse" });
    }
  });
});
