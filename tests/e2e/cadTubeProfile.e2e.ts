import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeProfileFootprint, tubeProfileWallForInnerSize } from "@/lib/tubeProfile";

describe("straight tube profiles: exact CAD body (Discussion #2556)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function makeTube(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "tube")!;
    return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  }

  it("builds a hexagonal tube with a round bore as a watertight exact CAD solid with exact volume and faces", () => {
    const af = 16;
    const bore = 6;
    const height = 25;
    const box = tubeProfileFootprint("hexagon", af);
    const wall = tubeProfileWallForInnerSize("hexagon", "round", af, bore, 64);
    const shape = makeTube({
      bentTubeProfile: "hexagon",
      bentTubeInnerProfile: "round",
      width: box.width,
      depth: box.depth,
      size: Math.max(box.width, box.depth),
      height,
      bevel: wall,
    });
    const part = cadModifierProfileForShape(shape) as CadModifierProfilePart;
    expect(part).not.toBeNull();
    expect(part.kind).toBe("extrusion");
    expect(part.loops).toHaveLength(2);

    const solid = profileExtrusionSolid(cad, part);
    try {
      expect(cad.isSolid(solid)).toBe(true);
      expect(cad.isValid(solid)).toBe(true);
      const hexArea = (Math.sqrt(3) / 2) * af * af;
      const boreArea = Math.PI * (bore / 2) * (bore / 2);
      const expectedVolume = (hexArea - boreArea) * height;
      expect(cad.getVolume(solid)).toBeCloseTo(expectedVolume, 1);
      // 6 flat hex sides + 1 cylindrical bore + top cap + bottom cap = 9 faces.
      const faces = cad.getSubShapes(solid, "face");
      expect(faces.length).toBe(9);
      const surfaceTypes = faces.map((f) => cad.surfaceType(f));
      expect(surfaceTypes.filter((s) => s === "plane")).toHaveLength(8);
      expect(surfaceTypes.filter((s) => s === "cylinder")).toHaveLength(1);
    } finally {
      cad.release(solid);
    }
  });

  it("builds a solid hexagon and a square/square tube as exact CAD solids", () => {
    const solidHexBox = tubeProfileFootprint("hexagon", 12);
    const solidHexPart = cadModifierProfileForShape(makeTube({
      bentTubeProfile: "hexagon",
      bentTubeInnerProfile: "none",
      width: solidHexBox.width,
      depth: solidHexBox.depth,
      size: solidHexBox.width,
      height: 15,
    })) as CadModifierProfilePart;
    expect(solidHexPart.loops).toHaveLength(1);
    const hexSolid = profileExtrusionSolid(cad, solidHexPart);
    try {
      expect(cad.isSolid(hexSolid)).toBe(true);
      expect(cad.isValid(hexSolid)).toBe(true);
      expect(cad.getVolume(hexSolid)).toBeCloseTo((Math.sqrt(3) / 2) * 12 * 12 * 15, 1);
      expect(cad.getSubShapes(hexSolid, "face").length).toBe(8);
    } finally {
      cad.release(hexSolid);
    }

    const sqPart = cadModifierProfileForShape(makeTube({
      bentTubeProfile: "square",
      bentTubeInnerProfile: "square",
      width: 20,
      depth: 20,
      size: 20,
      height: 10,
      bevel: 3,
    })) as CadModifierProfilePart;
    expect(sqPart.loops).toHaveLength(2);
    const sqSolid = profileExtrusionSolid(cad, sqPart);
    try {
      expect(cad.isSolid(sqSolid)).toBe(true);
      expect(cad.isValid(sqSolid)).toBe(true);
      expect(cad.getVolume(sqSolid)).toBeCloseTo((20 * 20 - 14 * 14) * 10, 1);
      expect(cad.getSubShapes(sqSolid, "face").length).toBe(10);
    } finally {
      cad.release(sqSolid);
    }
  });
});
