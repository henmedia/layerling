import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { loftFrameSize, loftProfileLoops, loftStoredMeasures, type LoftShapeFields } from "@/lib/loftGeometry";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";

/**
 * Antigravity round 40: a loft with straight lips lets go of the pieces it fuses and of the compound round its one
 * solid, also when the kernel refuses half-way. The lofted middle itself leaves its wires and faces to the caller's
 * mark (the worker and the STEP export let go of everything since their checkpoint), so this checks that the body is
 * still built whole and that the mark takes everything else. Against the real kernel.
 */
let cad: Awaited<ReturnType<typeof OcctKernel.init>>;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
}, 120_000);

function loftProfile(fields: Partial<LoftShapeFields>): CadModifierProfilePart {
  const base: LoftShapeFields = {
    size: 100, height: 60, loftBottomOutline: "rectangle", loftTopOutline: "round",
    loftBottomWidth: 100, loftBottomDepth: 60, loftTopWidth: 50, loftTopDepth: 50,
    loftBottomCorner: 0, loftTopCorner: 0, loftOffsetX: 0, loftOffsetZ: 0, loftWall: 0, ...fields,
  };
  const { width, depth } = loftFrameSize(loftStoredMeasures(base), base.height);
  const loops = loftProfileLoops({ width, depth, ...base });
  return { kind: "loft", ...loops, height: loops.height ?? base.height } as CadModifierProfilePart;
}

describe("loft with straight lips in the kernel", () => {
  for (const [name, fields] of [
    ["solid", { loftBottomLip: 10, loftTopLip: 15 }],
    ["with a wall", { loftBottomLip: 10, loftTopLip: 15, loftWall: 2 }],
  ] as const) {
    it(`builds one solid and leaves nothing past the mark (${name})`, () => {
      const before = cad.shapeCount;
      const mark = cad.checkpoint();
      const solid = profileExtrusionSolid(cad, loftProfile(fields));
      expect(cad.isSolid(solid)).toBe(true);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeGreaterThan(0);
      cad.releaseSince(mark);
      expect(cad.shapeCount).toBe(before);
    }, 120_000);
  }
});
