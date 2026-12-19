import { describe, expect, it, vi } from "vitest";
import { cad } from "./exactBodyChecks";
import {
  cadModifierEnclosureForShape,
  cadModifierGridfinityForShape,
  cadModifierHelicalGearForShape,
  cadModifierHirthForShape,
  cadModifierSpringForShape,
  cadModifierThreadForShape,
} from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { helicalGearPartSolid } from "@/lib/gearSolid";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { hirthPartSolid } from "@/lib/hirthSolid";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import { springPartSolid } from "@/lib/springSolid";
import { threadPartSolid } from "@/lib/threadSolid";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import type { ShapeHandle } from "occt-wasm";

function asset(id: string, changes: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const found = toolbarShapeAssets.find((entry) => entry.id === id);
  if (!found) throw new Error("Missing asset " + id);
  return { ...makeShapeFromAsset(found), ...changes };
}

function assertSingleHandle(label: string, build: () => ShapeHandle) {
  const mark = cad.checkpoint();
  try {
    const earlier = cad.makeBox(1, 2, 3);
    const before = cad.shapeCount;
    const first = build();
    expect(cad.shapeCount - before, `${label} first`).toBe(1);
    const second = build();
    expect(cad.shapeCount - before, `${label} second`).toBe(2);
    cad.release(first);
    expect(cad.isValid(second), `${label} valid`).toBe(true);
    expect(cad.getVolume(second), `${label} volume`).toBeGreaterThan(0);
    cad.release(second);
    expect(cad.shapeCount, `${label} cleanup`).toBe(before);
    expect(cad.getVolume(earlier)).toBeCloseTo(6, 9);
  } finally {
    cad.releaseSince(mark);
  }
}

describe("Audit gp16-04: intermediate OCCT handles in remaining solid builders", () => {
  it.each([
    ["gridfinity bin", () => gridfinityPartSolid(cad, cadModifierGridfinityForShape(asset("gridfinity"))!)],
    ["gridfinity baseplate", () => gridfinityPartSolid(cad, cadModifierGridfinityForShape(asset("gridfinity", { gridfinityType: "baseplate", gridfinityUnitsX: 2, gridfinityUnitsZ: 2, gridfinityMagnetHoles: true }))!)],
    ["screwBoss", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("screwBoss", { screwBossGussets: 4 }))!)],
    ["snapFit", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("snapFit", { snapFitPart: "both" }))!)],
    ["latch", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("latch", { latchPart: "both" }))!)],
    ["rib oval", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("rib", { ribFoot: true, ribFootShape: "oval" }))!)],
    ["pipeClamp twoHalves", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("pipeClamp", { pipeClampParts: "twoHalves" }))!)],
    ["gratingPlatform", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("gratingPlatform"))!)],
    ["entryStairs", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("entryStairs"))!)],
    ["cagedLadder", () => enclosurePartSolid(cad, cadModifierEnclosureForShape(asset("cagedLadder"))!)],
    ["thread screw", () => threadPartSolid(cad, cadModifierThreadForShape(asset("thread", { threadRole: "screw" }))!)],
    ["thread nut", () => threadPartSolid(cad, cadModifierThreadForShape(asset("thread", { threadRole: "nut" }))!)],
    ["gear helical", () => helicalGearPartSolid(cad, cadModifierHelicalGearForShape(asset("gear", { gearType: "helical", gearHelixAngle: 20, gearTeeth: 16 }), { anySize: true })!)],
    ["gear rack", () => helicalGearPartSolid(cad, cadModifierHelicalGearForShape(asset("gear", { gearType: "rack", ringRackHelixAngle: 15, gearTeeth: 10 }), { anySize: true })!)],
    ["hirth joint", () => hirthPartSolid(cad, cadModifierHirthForShape(asset("hirth", { hirthTeeth: 24, hirthBoreDiameter: 6 }))!)],
    ["spring", () => springPartSolid(cad, cadModifierSpringForShape(asset("spring"))!)],
    ["shaftBoreCutter flat", () => shaftBoreCutter(cad, 4, { offset: 3, double: true }, 10)],
  ])("keeps only the returned handle for %s", (label, build) => {
    assertSingleHandle(label, build);
  });

  it("releases partially built handles on construction failure", () => {
    const hirth = cadModifierHirthForShape(asset("hirth"))!;
    const mark = cad.checkpoint();
    const before = cad.shapeCount;
    const spy = vi.spyOn(cad, "sew").mockImplementationOnce(() => {
      throw new Error("sew failed");
    });
    try {
      expect(() => hirthPartSolid(cad, hirth)).toThrow("sew failed");
      expect(cad.shapeCount).toBe(before);
    } finally {
      spy.mockRestore();
      cad.releaseSince(mark);
    }
  });

  it("releases intermediate handles on small-pitch thread sew retry and failure", () => {
    const part = cadModifierThreadForShape(
      asset("thread", { threadRole: "rod", threadDiameter: 2, threadPitch: 0.4, threadProfile: "v", height: 3 }),
    )!;
    expect(part).not.toBeNull();
    const mark = cad.checkpoint();
    try {
      const before = cad.shapeCount;
      expect(() => threadPartSolid(cad, part)).toThrow();
      expect(cad.shapeCount - before).toBe(0);

      const solid = threadPartSolid(cad, part, { retrySew: true });
      expect(cad.shapeCount - before).toBe(1);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeGreaterThan(0);
      cad.release(solid);
      expect(cad.shapeCount - before).toBe(0);
    } finally {
      cad.releaseSince(mark);
    }
  });
});
