import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { bentTubeParameterPatch, createBentTubeGeometry, normalizedBentTubeFields } from "@/lib/bentTubeGeometry";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { splitBoreTube } from "@/lib/editorBooleans";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeBellPlan, tubeBellTogglePatch, tubeBellValuePatch } from "@/lib/tubeBell";
import { createTubeBellGeometry } from "@/lib/tubeBellMesh";
import type { WorkplaneShape } from "@/types/layerling";

const TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "tube")!;
const BENT_TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "bentTube")!;

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
}, 120_000);

function meshVolume(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let sum = 0;
  const tris = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < tris; t += 1) {
    a.fromBufferAttribute(pos, idx ? idx.getX(t * 3) : t * 3);
    b.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    c.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    cross.crossVectors(b, c);
    sum += a.dot(cross);
  }
  return sum / 6;
}

describe("CAD exact B-Rep solids for Bell end on Tube and Bent Tube (Discussion #3229)", () => {
  it("builds valid analytic OCCT solids for Tube with bell (Bottom, Top, Both), rim fillet, STEP export, and real clearance", () => {
    const cases: Array<[string, "start" | "end" | "both", number, number, number, number, number]> = [
      ["default tube bottom bell", "start", 20, 4, 20, 10, 0.2],
      ["default tube top bell", "end", 20, 4, 20, 10, 0.2],
      ["default tube both bells", "both", 20, 4, 20, 3.5, 0.2],
      ["50mm pipe thin wall bottom bell", "start", 50, 2, 80, 25, 0.25],
      ["40mm pipe zero clearance top bell", "end", 40, 3, 60, 15, 0],
    ];

    for (const [label, mode, pipeOD, wall, height, depth, clearance] of cases) {
      const base = makeShapeFromAsset(TUBE_ASSET, undefined, { width: pipeOD, depth: pipeOD, height, bevel: wall });
      const toggled: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, mode, clearance) };
      const shape: WorkplaneShape = { ...toggled, ...tubeBellValuePatch(toggled, { bellDepth: depth }) };
      const plan = tubeBellPlan(shape);
      expect(plan.active, label).toBe(true);

      const part = cadModifierProfileForShape(shape);
      expect(part, `${label} should produce an exact CAD profile part`).not.toBeNull();

      const solid = profileExtrusionSolid(cad, part!);
      try {
        expect(cad.isSolid(solid), label).toBe(true);
        expect(cad.isValid(solid), label).toBe(true);
        const vol = cad.getVolume(solid);
        expect(vol, label).toBeGreaterThan(0);

        // Compare CAD volume against display mesh volume (within 1%)
        const mesh = createTubeBellGeometry(shape.height, plan, 64);
        const mVol = meshVolume(mesh);
        mesh.dispose();
        expect(Math.abs(vol - mVol) / vol, `${label} volume mismatch`).toBeLessThan(0.01);

        // Analytic faces only: plane, cylinder, cone
        const faces = cad.getSubShapes(solid, "face");
        for (const f of faces) {
          const st = cad.surfaceType(f);
          expect(["plane", "cylinder", "cone"], `${label} face type ${st}`).toContain(st);
          cad.release(f);
        }

        // STEP export produces valid non-empty STEP text
        const step = cad.exportStep(solid);
        expect(step.length).toBeGreaterThan(500);
        expect(step).toContain("ISO-10303-21;");
      } finally {
        cad.release(solid);
      }
    }

    // Rim fillet & real pipe-into-bell clearance check on 50mm pipe
    const base = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 50, depth: 50, height: 80, bevel: 2.5 });
    const bellShape: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, "start", 0.3) };
    const part = cadModifierProfileForShape(bellShape)!;
    const solid = profileExtrusionSolid(cad, part);
    try {
      // Find circular edge at bell rim (revolution stands along Z, so bottom rim is at z = 0, outer radius = 27.8)
      const edges = cad.getSubShapes(solid, "edge");
      const rimEdge = edges.find((e) => {
        const box = cad.getBoundingBox(e);
        return Math.abs(box.zmin) < 1e-3 && Math.abs(box.zmax) < 1e-3 && (box.xmax - box.xmin) > 54;
      });
      expect(rimEdge).toBeDefined();
      const filleted = cad.fillet(solid, [rimEdge!], 0.5);
      expect(cad.isValid(filleted)).toBe(true);
      cad.release(filleted);
      for (const e of edges) cad.release(e);

      // Distance from a point on an inserted 50mm pipe outer wall (r = 25) at z = 5 to the bell solid == 0.3 clearance!
      const v = cad.makeVertex(25, 0, 5);
      const dist = cad.distanceBetween(solid, v);
      cad.release(v);
      expect(dist).toBeCloseTo(0.3, 3);

      // At z = depth + clearance (stop cone contact for r = 25), the pipe rim meets the 45-deg cone (distance == 0)
      const plan50 = tubeBellPlan(bellShape);
      const vStop = cad.makeVertex(25, 0, plan50.depth + plan50.clearance);
      const distStop = cad.distanceBetween(solid, vStop);
      cad.release(vStop);
      expect(distStop).toBeLessThan(1e-3);
    } finally {
      cad.release(solid);
    }
  }, 60_000);

  it("builds valid analytic OCCT solids for Bent Tube with bell (Start, End, Both, 3D rolled) and bore-cut parts", () => {
    const fresh = makeShapeFromAsset(BENT_TUBE_ASSET);
    const configs: Array<[string, Partial<WorkplaneShape>]> = [
      ["default bent tube start bell", { bellEnd: "start", bellDepth: 10, bellClearance: 0.2 }],
      ["default bent tube end bell", { bellEnd: "end", bellDepth: 10, bellClearance: 0.2 }],
      ["default bent tube both bells", { bellEnd: "both", bellDepth: 10, bellClearance: 0.2 }],
      ["single straight bent tube both bells", {
        bentTubeSize: 20,
        bentTubeWall: 2,
        bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 20, roll: 0 }],
        bellEnd: "both",
        bellDepth: 15,
        bellClearance: 0.25,
      }],
      ["3D rolled multi-bend with both bells", {
        bentTubeSize: 16,
        bentTubeWall: 2,
        bentTubeSegments: [
          { length: 25, bendAngle: 90, bendRadius: 20, roll: 0 },
          { length: 20, bendAngle: 60, bendRadius: 20, roll: 90 },
          { length: 25, bendAngle: 0, bendRadius: 20, roll: 0 },
        ],
        bellEnd: "both",
        bellDepth: 10,
        bellClearance: 0.2,
      }],
    ];

    for (const [label, changes] of configs) {
      const shape: WorkplaneShape = { ...fresh, ...bentTubeParameterPatch(fresh, changes) };
      const part = cadModifierProfileForShape(shape);
      expect(part, `${label} should produce an exact CAD sweep part`).not.toBeNull();

      const t0 = performance.now();
      const solid = profileExtrusionSolid(cad, part!);
      const elapsedMs = performance.now() - t0;
      try {
        expect(cad.isSolid(solid), label).toBe(true);
        expect(cad.isValid(solid), label).toBe(true);
        expect(elapsedMs, `${label} took ${elapsedMs.toFixed(1)} ms`).toBeLessThan(10_000);

        const vol = cad.getVolume(solid);
        expect(vol, label).toBeGreaterThan(0);

        // Compare against display mesh volume (within 1.5% at quality 32)
        const mesh = createBentTubeGeometry({
          width: shape.width,
          depth: shape.depth,
          height: shape.height,
          ...normalizedBentTubeFields(shape),
          bentTubeQuality: 64,
        });
        const mVol = meshVolume(mesh);
        mesh.dispose();
        expect(Math.abs(vol - mVol) / vol, `${label} volume mismatch (cad=${vol}, mesh=${mVol})`).toBeLessThan(0.01);

        // Analytic faces only: plane, cylinder, cone, torus
        const faces = cad.getSubShapes(solid, "face");
        for (const f of faces) {
          const st = cad.surfaceType(f);
          expect(["plane", "cylinder", "cone", "torus"], `${label} face type ${st}`).toContain(st);
          cad.release(f);
        }

        // STEP export works
        const step = cad.exportStep(solid);
        expect(step).toContain("ISO-10303-21;");
      } finally {
        cad.release(solid);
      }
    }

    // Also verify CAD solids for splitBoreTube parts (solid outer + bore hole) on Tube and Bent Tube!
    const bellTubeBase = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 30, depth: 30, height: 50, bevel: 3 });
    const bellTube: WorkplaneShape = { ...bellTubeBase, ...tubeBellTogglePatch(bellTubeBase, "both", 0.2), tubeBoreHole: true };
    for (const partShape of splitBoreTube(bellTube)) {
      const p = cadModifierProfileForShape(partShape);
      expect(p).not.toBeNull();
      const s = profileExtrusionSolid(cad, p!);
      expect(cad.isValid(s)).toBe(true);
      expect(cad.getVolume(s)).toBeGreaterThan(0);
      cad.release(s);
    }

    const bellBent: WorkplaneShape = {
      ...fresh,
      ...bentTubeParameterPatch(fresh, { bellEnd: "both", bellDepth: 10, bellClearance: 0.2 }),
      tubeBoreHole: true,
    };
    for (const partShape of splitBoreTube(bellBent)) {
      const p = cadModifierProfileForShape(partShape);
      expect(p).not.toBeNull();
      const s = profileExtrusionSolid(cad, p!);
      expect(cad.isValid(s)).toBe(true);
      expect(cad.getVolume(s)).toBeGreaterThan(0);
      cad.release(s);
    }

    // Real OCCT boolean check: cutting a plug spanning both the bell and plain section of Tube with splitBoreTube bore
    // proves the bore hole radius is rBellIn inside the bell and rPipeIn in the plain section.
    const [tubeOuter, tubeBore] = splitBoreTube(bellTube);
    const outerPart = cadModifierProfileForShape(tubeOuter)!;
    const borePart = cadModifierProfileForShape(tubeBore)!;
    const outerS = profileExtrusionSolid(cad, outerPart);
    const boreS = profileExtrusionSolid(cad, borePart);
    const plug = cad.makeBox(40, 40, 50);
    const plugCentered = cad.translate(plug, -20, -20, 0);
    const fused = cad.fuse(outerS, plugCentered);
    const cut = cad.cut(fused, boreS);
    try {
      expect(cad.isValid(cut)).toBe(true);
      // Inside bell (z = 5): rBellIn = 15 + 0.2 = 15.2 -> hole boundary sits at r = 15.2, 0.7 mm from r = 14.5
      const vInBell = cad.makeVertex(14.5, 0, 5);
      expect(cad.distanceBetween(cut, vInBell)).toBeCloseTo(0.7, 2);
      cad.release(vInBell);
      const vBellWall = cad.makeVertex(15.2, 0, 5);
      expect(cad.distanceBetween(cut, vBellWall)).toBeLessThan(1e-3);
      cad.release(vBellWall);
      // Inside plain part (z = 25): rPipeIn = 15 - 3 = 12 -> hole boundary sits at r = 12, 1.0 mm from r = 11
      const vInPlain = cad.makeVertex(11, 0, 25);
      expect(cad.distanceBetween(cut, vInPlain)).toBeCloseTo(1.0, 2);
      cad.release(vInPlain);
      const vPlainWall = cad.makeVertex(12, 0, 25);
      expect(cad.distanceBetween(cut, vPlainWall)).toBeLessThan(1e-3);
      cad.release(vPlainWall);
      // Exact volume check: cut removed the entire bore (including widened bells at both ends)
      expect(cad.getVolume(cut)).toBeCloseTo(cad.getVolume(fused) - cad.getVolume(boreS), 1);
    } finally {
      cad.release(cut);
      cad.release(fused);
      cad.release(plugCentered);
      cad.release(plug);
      cad.release(boreS);
      cad.release(outerS);
    }
  }, 60_000);
});
