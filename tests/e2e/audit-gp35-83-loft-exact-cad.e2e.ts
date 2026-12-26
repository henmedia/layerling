import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { loftFrameSize, loftMeasures } from "@/lib/loftGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

function buildLoft(patch: Partial<WorkplaneShape>): WorkplaneShape {
  const base = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.id === "loft")!);
  const raw = { ...base, ...patch } as WorkplaneShape;
  const frame = loftFrameSize(loftMeasures(raw), raw.height);
  return { ...raw, width: frame.width, depth: frame.depth, size: Math.max(frame.width, frame.depth) } as WorkplaneShape;
}

describe("Audit gp35-83: exact OCCT solid for repaired opposing-offset tilted transitions", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  it("builds valid positive-volume exact OCCT solids for solid, hollow, twisted, smooth, and polygon repaired lofts", () => {
    const cases: Array<Partial<WorkplaneShape>> = [
      {
        loftBottomOutline: "rect", loftTopOutline: "rect", loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 20, loftTopDepth: 20,
        height: 10, loftWall: 0, loftTwist: 0, loftOffsetX: -30, loftOffsetZ: 0, loftTiltX: 0, loftTiltZ: -30,
      },
      {
        loftBottomOutline: "rect", loftTopOutline: "rect", loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 20, loftTopDepth: 20,
        height: 10, loftWall: 2, loftTwist: 0, loftOffsetX: -30, loftOffsetZ: 0, loftTiltX: 0, loftTiltZ: -30,
      },
      {
        loftBottomOutline: "round", loftTopOutline: "round", loftBottomWidth: 4, loftBottomDepth: 4, loftTopWidth: 4, loftTopDepth: 4,
        height: 2, loftWall: 0, loftTwist: -180, loftOffsetX: -30, loftOffsetZ: -30, loftTiltX: -30, loftTiltZ: -30,
      },
      {
        loftBottomOutline: "polygon", loftTopOutline: "polygon", loftBottomSides: 6, loftTopSides: 5,
        loftBottomWidth: 32.7, loftBottomDepth: 37.1, loftTopWidth: 27.2, loftTopDepth: 27.2,
        height: 11.1, loftWall: 1.8, loftTwist: 0, loftOffsetX: 23.6, loftOffsetZ: -32.3, loftTiltX: -39, loftTiltZ: 17.7,
      },
      {
        loftBottomOutline: "rect", loftTopOutline: "rect", loftBottomWidth: 5.7, loftBottomDepth: 5.7, loftTopWidth: 9.2, loftTopDepth: 9.2,
        height: 11.5, loftWall: 0, loftTwist: 0, loftSmooth: 100, loftOffsetX: 17.4, loftOffsetZ: 6.2, loftTiltX: 2.9, loftTiltZ: 45,
      },
    ];
    for (const patch of cases) {
      const shape = buildLoft(patch);
      const profile = cadModifierProfileForShape(shape, { designedRound: true });
      expect(profile).not.toBeNull();
      const handle = profileExtrusionSolid(cad, profile!);
      try {
        expect(cad.isSolid(handle)).toBe(true);
        expect(cad.isValid(handle)).toBe(true);
        expect(cad.getVolume(handle)).toBeGreaterThan(0);
      } finally {
        cad.release(handle);
      }
    }
  });
});
