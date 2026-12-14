import { describe, expect, it } from "vitest";
import { normalizeClearanceOptions, CLEARANCE_DEFAULT_THRESHOLD_MM } from "@/lib/clearanceCheck";
import { normalizeLayerCheckOptions } from "@/lib/layerCheck";
import { bedOverhangs } from "@/lib/printBed";
import { normalizePrintCheckOptions, PRINT_CHECK_DEFAULT_NOZZLE_MM } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp2-13: print, layer, clearance, and bed checks", () => {
  it("normalizeLayerCheckOptions rejects Infinity in buildVolume", () => {
    expect(normalizeLayerCheckOptions({ buildVolume: [Infinity, 200, 200] }).buildVolume).toBeNull();
    expect(normalizeLayerCheckOptions({ buildVolume: [200, Number.POSITIVE_INFINITY, 200] }).buildVolume).toBeNull();
    expect(normalizeLayerCheckOptions({ buildVolume: [220, 220, 250] }).buildVolume).toEqual([220, 220, 250]);
  });

  it("normalizePrintCheckOptions and normalizeClearanceOptions reject whitespace strings, booleans, and empty arrays", () => {
    for (const bad of ["   ", false, true, []] as unknown[]) {
      expect(normalizePrintCheckOptions({ nozzle: bad as number }).nozzle).toBe(PRINT_CHECK_DEFAULT_NOZZLE_MM);
      const cl = normalizeClearanceOptions({ threshold: bad as number, triangleLimit: bad as number });
      expect(cl.threshold).toBe(CLEARANCE_DEFAULT_THRESHOLD_MM);
      expect(cl.triangleLimit).toBe(250_000);
    }
    expect(normalizePrintCheckOptions({ nozzle: " 0.6 " as unknown as number }).nozzle).toBe(0.6);
    expect(normalizeClearanceOptions({ threshold: " 0.5 " as unknown as number }).threshold).toBe(0.5);
  });

  it("bedOverhangs refines twisted upright cylinder against its mesh on a square bed", () => {
    const twistedCylinder: WorkplaneShape = {
      id: "cyl-1",
      kind: "cylinder",
      name: "Cylinder",
      color: "#cccccc",
      x: 0,
      y: 0,
      z: 0,
      width: 200,
      depth: 200,
      height: 40,
      rotation: 0,
      extrudeTwist: 45,
    };
    // Without mesh refinement, the 200x200 box twisted by 45 deg reaches ~282.8 mm > 220 mm bed.
    expect(bedOverhangs([twistedCylinder], 220, 220, 250, false)).toEqual([]);
  });
});
