import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { MarbleTrackFields } from "@/lib/marbleTrack";
import { marbleTrackSolid } from "@/lib/marbleTrackSolid";
import { marbleTrackVolume } from "../unit/marbleTrackCases";

let cad: OcctKernel;

beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
});

describe("audit gp38-12: marble track pin cutter stays clear of the opposite end on tight curves", () => {
  it.each([
    ["tight 350° left curve on solid foot", { marbleTrackType: "curve", marbleTrackRadius: 15.6, marbleTrackAngle: 350, marbleTrackSlope: 6, marbleTrackSolid: true, marbleTrackPinHole: 2 }],
    ["tight 350° right curve on solid foot", { marbleTrackType: "curve", marbleTrackTurn: "right", marbleTrackRadius: 15.6, marbleTrackAngle: 350, marbleTrackSlope: 6, marbleTrackSolid: true, marbleTrackPinHole: 2 }],
    ["tight 350° level curve", { marbleTrackType: "curve", marbleTrackRadius: 15.6, marbleTrackAngle: 350, marbleTrackSlope: 0, marbleTrackSolid: true, marbleTrackPinHole: 2 }],
    ["tight 350° small-marble curve", { marbleTrackType: "curve", marbleTrackMarble: 3, marbleTrackPlay: 0, marbleTrackWall: 4, marbleTrackRadius: 8.1, marbleTrackAngle: 350, marbleTrackSlope: 10, marbleTrackSolid: true, marbleTrackPinHole: 2 }],
  ] as [string, MarbleTrackFields][])("%s does not gouge the opposite end", (_name, fields) => {
    const solid = marbleTrackSolid(cad, fields);
    try {
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.isSolid(solid)).toBe(true);
      const expected = marbleTrackVolume(fields);
      expect(Math.abs(cad.getVolume(solid) - expected)).toBeLessThan(0.02);
      if (fields.marbleTrackSlope === 0) {
        const cylFaces = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "cylinder");
        // 2 concentric side walls + 4 pin holes (not clipped into extra fragments by the opposite pin cutter).
        expect(cylFaces.length).toBe(6);
      }
    } finally {
      cad.release(solid);
    }
  });

  it("keeps ordinary wide 350° curves unchanged", () => {
    const fields: MarbleTrackFields = { marbleTrackType: "curve", marbleTrackRadius: 50, marbleTrackAngle: 350, marbleTrackSlope: 6, marbleTrackSolid: true, marbleTrackPinHole: 2 };
    const solid = marbleTrackSolid(cad, fields);
    try {
      expect(cad.isValid(solid)).toBe(true);
      expect(Math.abs(cad.getVolume(solid) / marbleTrackVolume(fields) - 1)).toBeLessThan(1e-4);
    } finally {
      cad.release(solid);
    }
  });
});
