import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { heldByMesh } from "@/lib/cadQuickVolume";
import { offsetSolidSideways } from "@/lib/cadShell";

/*
 * Audit gp57-04b: regression coverage for generalTransformPreservingHeavyWalls on real OCCT shapes:
 * single-solid boolean compounds (e.g. LI with a cut), multi-wire heavy walls (a hole punched straight
 * through a degree-14 wall, both stretched and mirrored), and multi-shell cavities (early fallback).
 */

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296.brep.gz");

let cad: OcctKernel;
let liBrep: string;

describe("audit gp57-04b: heavy-wall transform edge cases (boolean compound, holed heavy wall, cavity)", () => {
  beforeAll(async () => {
    const { OcctKernel } = await import("occt-wasm");
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
    const loft = cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));
    const shrunk = offsetSolidSideways(cad, loft, 3, true, "round");
    cad.release(loft);
    liBrep = cad.toBREP(shrunk);
    cad.release(shrunk);
  });

  it("preserves heavy walls on a single-solid boolean compound (LI cut by a through-hole)", () => {
    const li = cad.fromBREP(liBrep);
    const b = cad.getBoundingBox(li);
    const cx = (b.xmin + b.xmax) / 2;
    const cz = (b.zmin + b.zmax) / 2;
    const cylRaw = cad.makeCylinder(5, b.ymax - b.ymin + 10);
    const cyl = cad.translate(cad.transform(cylRaw, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), cx, b.ymin - 5, cz);
    const cutComp = cad.cut(li, cyl);
    const origGT = cad.generalTransform.bind(cad);
    let fellBackToWhole = false;
    const spy = vi.spyOn(cad, "generalTransform").mockImplementation((sh, m) => {
      if (sh === cutComp) fellBackToWhole = true;
      return origGT(sh, m);
    });
    const beforeHandles = cad.shapeCount;
    const stretched = applyCadTransform(cad, cutComp, [1, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0]);
    spy.mockRestore();
    try {
      expect(cad.isCompound(cutComp)).toBe(true);
      expect(fellBackToWhole).toBe(false);
      expect(cad.isCompound(stretched)).toBe(true);
      expect(cad.isValid(stretched)).toBe(true);
      expect(cad.subShapeCount(stretched, "solid")).toBe(1);
      const back = cad.importStep(cad.exportStep(stretched));
      try {
        expect(cad.isValid(back)).toBe(true);
        expect(cad.subShapeCount(back, "face")).toBe(cad.subShapeCount(cutComp, "face"));
      } finally {
        cad.release(back);
      }
    } finally {
      cad.release(stretched);
      expect(cad.shapeCount).toBe(beforeHandles);
      cad.release(cutComp);
      cad.release(cyl);
      cad.release(cylRaw);
      cad.release(li);
    }
  });

  it("preserves a hole punched directly through a heavy B-spline wall under stretch and mirroring", () => {
    const li = cad.fromBREP(liBrep);
    const faces = cad.getSubShapes(li, "face");
    const heavyFace = faces.find((f) => {
      if (cad.surfaceType(f) !== "bspline") return false;
      const d = cad.surfaceData(f);
      return d.kind === "bspline" && d.bspline.poles.length * (d.bspline.poles[0]?.length ?? 0) >= 2000;
    })!;
    const uv = cad.uvBounds(heavyFace);
    const pM = cad.pointOnSurface(heavyFace, (uv.uMin + uv.uMax) / 2, (uv.vMin + uv.vMax) / 2);
    const nM = cad.surfaceNormal(heavyFace, (uv.uMin + uv.uMax) / 2, (uv.vMin + uv.vMax) / 2);
    const up = Math.abs(nM.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const rx = { x: up.y * nM.z - up.z * nM.y, y: up.z * nM.x - up.x * nM.z, z: up.x * nM.y - up.y * nM.x };
    const rLen = Math.hypot(rx.x, rx.y, rx.z);
    rx.x /= rLen; rx.y /= rLen; rx.z /= rLen;
    const ry = { x: nM.y * rx.z - nM.z * rx.y, y: nM.z * rx.x - nM.x * rx.z, z: nM.x * rx.y - nM.y * rx.x };
    const rawCyl = cad.makeCylinder(4, 30);
    const drill = cad.transform(rawCyl, [
      rx.x, ry.x, nM.x, pM.x - nM.x * 15,
      rx.y, ry.y, nM.y, pM.y - nM.y * 15,
      rx.z, ry.z, nM.z, pM.z - nM.z * 15,
    ]);
    const cutLi = cad.cut(li, drill);
    const holed = cad.isSolid(cutLi) ? cutLi : cad.getSubShapes(cutLi, "solid")[0];
    const origVol = heldByMesh(cad, holed)!.volume;
    const addHolesSpy = vi.spyOn(cad, "addHolesInFace");

    for (const mat of [
      [1, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0],
      [-1, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0],
    ]) {
      const beforeHandles = cad.shapeCount;
      const moved = applyCadTransform(cad, holed, mat);
      try {
        expect(cad.isSolid(moved)).toBe(true);
        expect(cad.isValid(moved)).toBe(true);
        const movedVol = heldByMesh(cad, moved)!.volume;
        expect(Math.abs(movedVol - origVol * 0.85) / (origVol * 0.85)).toBeLessThan(0.005);
        const back = cad.importStep(cad.exportStep(moved));
        try {
          expect(cad.isValid(back)).toBe(true);
          expect(cad.subShapeCount(back, "face")).toBe(cad.subShapeCount(holed, "face"));
        } finally {
          cad.release(back);
        }
      } finally {
        cad.release(moved);
        expect(cad.shapeCount).toBe(beforeHandles);
      }
    }
    expect(addHolesSpy).toHaveBeenCalled();
    addHolesSpy.mockRestore();

    for (const f of faces) cad.release(f);
    if (holed !== cutLi) cad.release(holed);
    cad.release(cutLi);
    cad.release(drill);
    cad.release(rawCyl);
    cad.release(li);
  });

  it("bails out cleanly before sewing on a 2-shell cavity solid and keeps both shells intact", () => {
    const li = cad.fromBREP(liBrep);
    const b = cad.getBoundingBox(li);
    const cx = (b.xmin + b.xmax) / 2;
    const cy = (b.ymin + b.ymax) / 2;
    const cz = (b.zmin + b.zmax) / 2;
    const cavityBox = cad.translate(cad.makeBox(8, 8, 8), cx - 4, cy - 4, cz - 4);
    const cutLi = cad.cut(li, cavityBox);
    const cavitySolid = cad.isSolid(cutLi) ? cutLi : cad.getSubShapes(cutLi, "solid")[0];
    expect(cad.subShapeCount(cavitySolid, "shell")).toBe(2);

    const nurbsSpy = vi.spyOn(cad, "nurbsSurface");
    const sewSpy = vi.spyOn(cad, "sewAndSolidify");
    const beforeHandles = cad.shapeCount;
    const moved = applyCadTransform(cad, cavitySolid, [1, 0, 0, 0, 0, 0.85, 0, 0, 0, 0, 1, 0]);
    try {
      expect(nurbsSpy).not.toHaveBeenCalled();
      expect(sewSpy).not.toHaveBeenCalled();
      expect(cad.subShapeCount(moved, "shell")).toBe(2);
      expect(cad.classifyPoint(moved, { x: cx, y: cy * 0.85, z: cz }, 1e-4)).toBe("out");
    } finally {
      nurbsSpy.mockRestore();
      sewSpy.mockRestore();
      cad.release(moved);
      expect(cad.shapeCount).toBe(beforeHandles);
      if (cavitySolid !== cutLi) cad.release(cavitySolid);
      cad.release(cutLi);
      cad.release(cavityBox);
      cad.release(li);
    }
  });
});
