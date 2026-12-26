import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { madeToKeep } from "@/lib/manifoldHandle";
import { applyMateFaceMotion, faceCentre, mateTurnsOver } from "@/lib/mateFaces";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#2563eb",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 14,
    height: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...extra,
  });
}

function pickFaceAlong(mesh: MeshData, id: string, dir: THREE.Vector3) {
  let bestScore = -Infinity;
  let bn = new THREE.Vector3();
  let bp = new THREE.Vector3();
  for (const [ia, ib, ic] of mesh.faces) {
    const a = mesh.vertices[ia];
    const b = mesh.vertices[ib];
    const c = mesh.vertices[ic];
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
    if (n.lengthSq() < 1e-12) continue;
    n.normalize();
    const score = n.dot(dir);
    if (score > bestScore) {
      bestScore = score;
      bn = n;
      bp = new THREE.Vector3((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
    }
  }
  return { shapeId: id, normal: { x: bn.x, y: bn.y, z: bn.z }, point: { x: bp.x, y: bp.y, z: bp.z } };
}

describe("Audit gp35-73: mate face and arranging sub-micron precision", () => {
  it("does not snap a mated coordinate at 0.003 mm to 0", () => {
    const src = makeBox("src", { x: 20, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const tgt = makeBox("tgt", { x: 10.003, z: 0, elevation: 0, width: 10, depth: 10, height: 10 });
    const sp = pickFaceAlong(madeToKeep(() => meshForShape(src)), src.id, new THREE.Vector3(1, 0, 0));
    const tp = pickFaceAlong(madeToKeep(() => meshForShape(tgt)), tgt.id, new THREE.Vector3(-1, 0, 0));
    const after = applyMateFaceMotion(src, sp, tp, "against", 0, null, null);
    const maxSrcX = Math.max(...madeToKeep(() => meshForShape(after)).vertices.map((v) => v[0]));
    const minTgtX = Math.min(...madeToKeep(() => meshForShape(tgt)).vertices.map((v) => v[0]));
    expect(Math.abs(minTgtX - maxSrcX)).toBeLessThanOrEqual(0.0001);
  });

  it("lands the mated face centre on the target centre within 0.001 mm after a 3-axis turn", () => {
    const src = makeBox("bigSrc", { x: -40, z: 30, elevation: 10, width: 100, depth: 80, height: 20 });
    const tgt = makeBox("rotTgt", {
      x: 20,
      z: -15,
      elevation: 15,
      width: 60,
      depth: 50,
      height: 25,
      rotationX: 23.5,
      rotation: 41.2,
      rotationZ: -17.8,
    });
    const sm = madeToKeep(() => meshForShape(src));
    const tm = madeToKeep(() => meshForShape(tgt));
    const sp = pickFaceAlong(sm, src.id, new THREE.Vector3(0, 1, 0));
    const tp = pickFaceAlong(tm, tgt.id, new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(tgt)));
    const srcC = faceCentre(sm.vertices, sm.faces, sp.point, sp.normal)!;
    const tgtC = faceCentre(tm.vertices, tm.faces, tp.point, tp.normal)!;
    const after = applyMateFaceMotion(src, sp, tp, "against", 0, { source: srcC, target: tgtC }, mateTurnsOver(sp, tp, "against") ? srcC : null);
    const am = madeToKeep(() => meshForShape(after));
    const tn = new THREE.Vector3(tp.normal.x, tp.normal.y, tp.normal.z).normalize();
    const afterPick = pickFaceAlong(am, after.id, tn.clone().negate());
    const afterC = faceCentre(am.vertices, am.faces, afterPick.point, afterPick.normal)!;
    expect(afterC.distanceTo(tgtC)).toBeLessThanOrEqual(0.001);
  });

  it("uses sub-micron cleanNearZero in laidFlatShapes, pointMatedShapes, dropSelectedToWorkplane, and centerSelectionOnWorkplane", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const slice = (start: string, len: number) => {
      const at = editor.indexOf(start);
      expect(at).toBeGreaterThan(-1);
      return editor.slice(at, at + len);
    };
    expect(slice("function laidFlatShapes(", 1200)).toContain("cleanNearZero(next.x + translation.x, 1e-6)");
    expect(slice("function matedShapes(", 600)).toContain("applyMateFaceMotion(");
    expect(slice("function pointMatedShapes(", 500)).toContain("cleanNearZero(shape.x + motion.x, 1e-6)");
    expect(slice("const dropSelectedToWorkplane = useCallback(", 1400)).toContain("cleanNearZero(shape.x + translation.x, 1e-6)");
    expect(slice("const centerSelectionOnWorkplane = useCallback(", 2600)).toContain("cleanNearZero(offset.x, 1e-6)");
  });
});
