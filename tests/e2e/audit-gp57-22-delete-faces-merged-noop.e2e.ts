import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { DELETE_FACES_UNCHANGED_MESSAGE, deleteFacesSolid } from "@/lib/cadDeleteFaces";

/*
 * Audit gp57-22: OCCT's defeature merges coplanar or co-cylindrical faces that
 * share an internal seam even when it cannot close the gap for the picked face.
 * The merged face has a different area and bounding box than the picked sub-face,
 * so sameFaceShape alone missed it and deleteFacesSolid returned an unchanged
 * body (or silently ignored the unclosable face in a mixed selection) without
 * refusing.
 */
const ROTATE_Z_TO_Y: number[] = [
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
];

let cad: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

function yUp(shape: ShapeHandle): ShapeHandle {
  const turned = cad.transform(shape, ROTATE_Z_TO_Y);
  cad.release(shape);
  return turned;
}

function oneSolid(shape: ShapeHandle): ShapeHandle {
  if (cad.isSolid(shape)) return shape;
  const solids = cad.getSubShapes(shape, "solid");
  const first = solids[0];
  for (let i = 1; i < solids.length; i += 1) cad.release(solids[i]);
  cad.release(shape);
  return first;
}

describe("audit gp57-22: deleteFacesSolid refuses when OCCT merges an undeleted face", () => {
  it("refuses deleting one coplanar sub-face of a stepped box wall", () => {
    const b1 = yUp(cad.makeBox(40, 30, 12));
    const b2 = yUp(cad.makeBox(20, 30, 24));
    const stepped = oneSolid(cad.fuse(b1, b2));
    cad.release(b1);
    cad.release(b2);
    const faces = cad.getSubShapes(stepped, "face");
    const frontFaces = faces.filter((face) => {
      const bb = cad.getBoundingBox(face, false);
      return Math.abs(bb.zmin) < 1e-3 && Math.abs(bb.zmax) < 1e-3;
    });
    expect(frontFaces.length).toBeGreaterThanOrEqual(2);
    try {
      expect(() => deleteFacesSolid(cad, stepped, [frontFaces[0]])).toThrow(DELETE_FACES_UNCHANGED_MESSAGE);
    } finally {
      faces.forEach((f) => cad.release(f));
      cad.release(stepped);
    }
  });

  it("refuses a mixed selection of a deletable through-hole and an undeletable coplanar wall sub-face", () => {
    const b1 = yUp(cad.makeBox(40, 30, 12));
    const b2 = yUp(cad.makeBox(20, 30, 24));
    const stepped = oneSolid(cad.fuse(b1, b2));
    const hole = cad.translate(yUp(cad.makeCylinder(4, 40)), 30, -5, -15);
    const body = oneSolid(cad.cut(stepped, hole));
    cad.release(b1);
    cad.release(b2);
    cad.release(stepped);
    cad.release(hole);
    const faces = cad.getSubShapes(body, "face");
    const holeWall = faces.find((face) => cad.surfaceType(face) === "cylinder")!;
    const frontFace = faces.find((face) => {
      const bb = cad.getBoundingBox(face, false);
      return Math.abs(bb.zmin) < 1e-3 && Math.abs(bb.zmax) < 1e-3;
    })!;
    expect(holeWall).toBeDefined();
    expect(frontFace).toBeDefined();
    try {
      // Deleting the hole alone succeeds, while picking it together with the split front wall must refuse.
      const filled = deleteFacesSolid(cad, body, [holeWall]);
      expect(cad.getVolume(filled)).toBeGreaterThan(cad.getVolume(body) + 500);
      cad.release(filled);

      expect(() => deleteFacesSolid(cad, body, [holeWall, frontFace])).toThrow(DELETE_FACES_UNCHANGED_MESSAGE);
    } finally {
      faces.forEach((f) => cad.release(f));
      cad.release(body);
    }
  });

  it("refuses deleting one half of a seam-split cylindrical hole when the other half is not picked", () => {
    const b1 = yUp(cad.makeBox(41.2, 44.4 * 0.65, 22.4));
    const b2 = cad.translate(yUp(cad.makeBox(41.2 * 0.6, 44.4, 22.4 * 0.75)), 41.2 * 0.2, 0, 0);
    const fused = oneSolid(cad.fuse(b1, b2));
    const h1 = cad.translate(yUp(cad.makeCylinder(4.9, 30)), 41.2 * 0.5, -3, -44.4 * 0.35);
    const base = oneSolid(cad.cut(fused, h1));
    const bb = cad.getBoundingBox(base, false);
    const h2 = cad.translate(yUp(cad.makeCylinder(2.8, 34)), (bb.xmin + bb.xmax) / 2, bb.ymin - 5, (bb.zmin + bb.zmax) / 2);
    const body = oneSolid(cad.cut(base, h2));
    [b1, b2, fused, h1, base, h2].forEach((h) => cad.release(h));

    const faces = cad.getSubShapes(body, "face");
    const cx = (bb.xmin + bb.xmax) / 2;
    const cz = (bb.zmin + bb.zmax) / 2;
    const splitHalf = faces.filter((face) => {
      if (cad.surfaceType(face) !== "cylinder") return false;
      const fb = cad.getBoundingBox(face, false);
      const fcx = (fb.xmin + fb.xmax) / 2;
      const fcz = (fb.zmin + fb.zmax) / 2;
      return Math.hypot(fcx - cx, fcz - cz) < 0.5 && (fb.xmax - fb.xmin) < 2.8 * 2.2;
    });
    expect(splitHalf).toHaveLength(1);
    try {
      expect(() => deleteFacesSolid(cad, body, splitHalf)).toThrow(DELETE_FACES_UNCHANGED_MESSAGE);
    } finally {
      faces.forEach((f) => cad.release(f));
      cad.release(body);
    }
  });
});
