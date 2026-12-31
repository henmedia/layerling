import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import { buildSketchLoftSolid, SKETCH_LOFT_FAILED, SKETCH_LOFT_HOLES, SKETCH_LOFT_OUTLINES, type SketchLoftPlace, type SketchLoftSection } from "@/lib/cadSketchLoft";
import { brailleSolid } from "@/lib/brailleSolid";
import { brailleLayout } from "@/lib/braille";
import { latticeTowerSolid } from "@/lib/latticeTowerSolid";
import { latticeTowerLayout } from "@/lib/latticeTower";
import { panelScaleSolid } from "@/lib/panelScaleSolid";
import { panelScaleLayout } from "@/lib/panelScale";
import { pictureFrameSolid } from "@/lib/pictureFrame/frameSolid";
import { pictureFrameDims } from "@/lib/pictureFrame/frameSettings";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

type XZ = [number, number];
function outline(corners: XZ[], ring = "p"): SketchProfile {
  return {
    points: corners.map(([x, z], i): SketchPoint => ({ id: `${ring}${i}`, x, z, mode: "corner" })),
    segments: corners.map((_, i): SketchSegment => ({ id: `${ring}s${i}`, kind: "line", startId: `${ring}${i}`, endId: `${ring}${(i + 1) % corners.length}` })),
  };
}
function poly(n: number, rx: number, rz: number, ring = "p", reverse = false): SketchProfile {
  const pts: XZ[] = Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return [Math.cos(a) * rx, Math.sin(a) * rz];
  });
  if (reverse) pts.reverse();
  return outline(pts, ring);
}
function joined(...profiles: SketchProfile[]): SketchProfile {
  return { points: profiles.flatMap((p) => p.points), segments: profiles.flatMap((p) => p.segments) };
}
const at = (y: number, extra: Partial<SketchLoftPlace> = {}): SketchLoftPlace => ({ centerX: 0, centerZ: 0, x: 0, z: 0, y, rotation: 0, ...extra });
const sec = (profile: SketchProfile, y: number, extra: Partial<SketchLoftPlace> = {}): SketchLoftSection => ({ profile, place: at(y, extra) });

function meshVolume(positions: Float32Array, indices: Uint32Array): number {
  let vol6 = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    vol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(vol6) / 6;
}

describe("GP51-11: multi-sketch lofts and exact solids", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function expectSolidMatchesMesh(solid: number) {
    try {
      expect(cad.isValid(solid)).toBe(true);
      const vol = cad.getVolume(solid);
      expect(vol).toBeGreaterThan(0);
      const mesh = cad.tessellate(solid, { linearDeflection: 0.05, angularDeflection: 0.15 });
      const mVol = meshVolume(mesh.positions, mesh.indices);
      expect(Math.abs(mVol - vol) / vol).toBeLessThan(0.01);
    } finally {
      cad.release(solid);
    }
  }

  it("handles equal heights, hole mismatches, and crossing outlines with clean loft errors", () => {
    const eqHeights = [sec(poly(4, 12, 12), 0), sec(poly(4, 15, 15), 10), sec(poly(4, 10, 10), 10), sec(poly(4, 12, 12), 20)];
    expect(() => buildSketchLoftSolid(cad, eqHeights, false)).toThrow(SKETCH_LOFT_FAILED);
    expect(() => buildSketchLoftSolid(cad, eqHeights, true)).toThrow(SKETCH_LOFT_FAILED);

    const holeMismatch = [sec(joined(poly(4, 15, 15, "o"), poly(4, 5, 5, "h")), 0), sec(poly(4, 15, 15, "o"), 10), sec(joined(poly(4, 15, 15, "o"), poly(4, 5, 5, "h")), 20)];
    expect(() => buildSketchLoftSolid(cad, holeMismatch, false)).toThrow(SKETCH_LOFT_HOLES);
    expect(() => buildSketchLoftSolid(cad, holeMismatch, true)).toThrow(SKETCH_LOFT_HOLES);

    const bowtie = outline([[-10, -10], [10, 10], [10, -10], [-10, 10]]);
    expect(() => buildSketchLoftSolid(cad, [sec(poly(4, 12, 12), 0), sec(bowtie, 10), sec(poly(4, 12, 12), 20)], true)).toThrow(SKETCH_LOFT_OUTLINES);
  });

  it("lofts through different corner counts, turned/mirrored, very close levels, and 12 levels", () => {
    const turnedMirrored = [
      sec(poly(3, 14, 9), 0),
      sec(poly(5, 14, 9), 12, { rotation: 73, mirrorX: true }),
      sec(poly(4, 14, 9, "p", true), 24, { rotation: 185, mirrorZ: true }),
    ];
    expectSolidMatchesMesh(buildSketchLoftSolid(cad, turnedMirrored, true));

    const closeLevels = [sec(poly(4, 12, 12), 0), sec(poly(5, 14, 14), 0.01), sec(poly(4, 10, 10), 20)];
    expectSolidMatchesMesh(buildSketchLoftSolid(cad, closeLevels, true));

    const twelveLevels = Array.from({ length: 12 }, (_, i) => sec(poly(3 + (i % 5), 10 + 3 * Math.sin(i * 0.7), 9), i * 5, { rotation: i * 15 }));
    expectSolidMatchesMesh(buildSketchLoftSolid(cad, twelveLevels, true));
  });

  it("builds valid exact solids matching layout size and mesh volume for braille, latticeTower, panelScale, and pictureFrame", () => {
    const bFields = { brailleText: "Hi", braillePlate: true };
    const bLay = brailleLayout(bFields);
    const bSolid = brailleSolid(cad, bFields);
    const bBox = cad.getBoundingBox(bSolid, true);
    expect(bBox.xmax - bBox.xmin).toBeCloseTo(bLay.width, 1);
    expect(bBox.zmax - bBox.zmin).toBeCloseTo(bLay.depth, 1);
    expectSolidMatchesMesh(bSolid);

    const tFields = { towerPart: "basePlate" as const, towerPlan: "triangle" as const };
    const tLay = latticeTowerLayout(tFields);
    const tSolid = latticeTowerSolid(cad, tFields);
    const tBox = cad.getBoundingBox(tSolid, true);
    expect(tBox.xmax - tBox.xmin).toBeCloseTo(tLay.width, 1);
    expectSolidMatchesMesh(tSolid);

    const pFields = { panelScaleType: "dial" as const, panelScaleArc: true, panelScaleNumbers: "none" as const };
    const pLay = panelScaleLayout(pFields);
    expectSolidMatchesMesh(panelScaleSolid(cad, { height: 2, ticks: pLay.ticks, arc: pLay.arc, glyphs: [] }));

    const fSettings = { outline: "rounded" as const, profile: "ogee" as const, photoWidth: 50, photoHeight: 70, faceWidth: 12, depth: 12, edgeBreak: 1 };
    const fDims = pictureFrameDims(fSettings as any);
    expectSolidMatchesMesh(pictureFrameSolid(cad, { settings: fSettings as any, width: fDims.outerWidth, height: fDims.height, depth: fDims.outerHeight }));
  });
});
