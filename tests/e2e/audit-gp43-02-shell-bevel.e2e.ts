import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { chamfilletSolid } from "@/lib/cadChamfillet";
import { orientedFaceNormal, shellSolid } from "@/lib/cadShell";
import { findVanishingOutsideBevels } from "@/lib/cadShellBevel";

/**
 * Audit gp43-02 regression tests for `cadShellBevel.ts`:
 * 1. A chamfillet bordering an open face (tangent blend sweeping into the open face) must never be
 *    classified as a vanishing bevel or defeatured, which would widen the opening through the blend
 *    and thin the wall near the rim while still passing `isValid`.
 * 2. Defeaturing a vanishing plain bevel on a non-convex body (e.g. L-shaped prism with a 2 mm bottom
 *    chamfer hollowed at 3.6 mm or 4.0 mm with round inner edges) must never return a cavity whose
 *    curved inner faces/edges dip closer than `wall` to the outer skin (previously missed by
 *    vertex-only wall-thickness checks in `closedCavityMeetsWall` and `openCavityMeetsWall`).
 */
describe("audit gp43-02: cadShellBevel wall-thickness and open-rim guards", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  afterAll(() => {
    cad?.[Symbol.dispose]?.();
  });

  function releaseAll(handles: ShapeHandle[]) {
    for (const h of handles) cad.release(h);
  }

  function edgesAtY(solid: ShapeHandle, y: number): ShapeHandle[] {
    const all = cad.getSubShapes(solid, "edge");
    const kept: ShapeHandle[] = [];
    const drop: ShapeHandle[] = [];
    for (const e of all) {
      const b = cad.getBoundingBox(e, false);
      if (Math.abs(b.ymin - y) < 1e-3 && Math.abs(b.ymax - y) < 1e-3) kept.push(e);
      else drop.push(e);
    }
    releaseAll(drop);
    return kept;
  }

  function makeRoundedBox(w: number, d: number, h: number, r: number): ShapeHandle {
    const raw = cad.makeBoxFromCorners({ x: -w / 2, y: 0, z: -d / 2 }, { x: w / 2, y: h, z: d / 2 });
    const allEdges = cad.getSubShapes(raw, "edge");
    const vertical = allEdges.filter((e) => {
      const b = cad.getBoundingBox(e, false);
      return b.ymax - b.ymin > h - 0.1;
    });
    const filleted = cad.fillet(raw, vertical, r);
    releaseAll([...allEdges, raw]);
    return filleted;
  }

  function makeLShapePrism(height: number): ShapeHandle {
    const pts: Vec3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 40, y: 0, z: 0 },
      { x: 40, y: 0, z: 18 },
      { x: 18, y: 0, z: 18 },
      { x: 18, y: 0, z: 40 },
      { x: 0, y: 0, z: 40 },
    ];
    const segs: ShapeHandle[] = [];
    for (let i = 0; i < pts.length; i += 1) {
      segs.push(cad.makeLineEdge(pts[i], pts[(i + 1) % pts.length]));
    }
    const wire = cad.makeWire(segs);
    const face = cad.makeFace(wire);
    const solid = cad.extrude(face, 0, height, 0);
    releaseAll([...segs, wire, face]);
    return solid;
  }

  function minWallThickness(
    outer: ShapeHandle,
    hollowed: ShapeHandle,
    openPlanes: ReadonlyArray<{ point: Vec3; normal: Vec3 }> = [],
  ): number {
    const cavity = cad.cut(outer, hollowed);
    const outerFaces = cad.getSubShapes(outer, "face");
    const cavFaces = cad.getSubShapes(cavity, "face");
    const isOnOpenPlane = (face: ShapeHandle) => {
      if (cad.surfaceType(face) !== "plane") return false;
      const c = cad.getSurfaceCenterOfMass(face);
      const n = orientedFaceNormal(cad, face, c);
      return openPlanes.some(
        (op) =>
          Math.abs(n.x * op.normal.x + n.y * op.normal.y + n.z * op.normal.z) > 0.999
          && Math.abs((c.x - op.point.x) * op.normal.x + (c.y - op.point.y) * op.normal.y + (c.z - op.point.z) * op.normal.z) < 1e-2,
      );
    };
    const closedOuterFaces = outerFaces.filter((f) => !isOnOpenPlane(f));
    const interiorCavFaces = cavFaces.filter((f) => !isOnOpenPlane(f));
    const closedSkin = cad.makeCompound(closedOuterFaces);
    const cavSkin = cad.makeCompound(interiorCavFaces);
    try {
      return cad.distanceBetween(closedSkin, cavSkin);
    } finally {
      releaseAll([cavSkin, closedSkin, ...cavFaces, ...outerFaces, cavity]);
    }
  }

  it("does not classify or defeature an open-rim chamfillet when hollowing from the open side", () => {
    const startHandles = cad.shapeCount;
    const base = makeRoundedBox(50, 50, 30, 5);
    const botEdges = edgesAtY(base, 0);
    const withBot = chamfilletSolid(cad, base, botEdges, 3, 45);
    const topEdges = edgesAtY(withBot, 30);
    const withBoth = chamfilletSolid(cad, withBot, topEdges, 3, 45);
    releaseAll([...topEdges, withBot, ...botEdges, base]);

    const faces = cad.getSubShapes(withBoth, "face");
    const topIdx = new Set<number>();
    for (let i = 0; i < faces.length; i += 1) {
      const b = cad.getBoundingBox(faces[i], false);
      if (Math.abs(b.ymin - 30) < 1e-3 && Math.abs(b.ymax - 30) < 1e-3) topIdx.add(i);
    }

    try {
      // Only the 8 closed bottom chamfillet strips vanish; the 8 top-rim chamfillets border the open top.
      const bevels = findVanishingOutsideBevels(cad, withBoth, faces, topIdx, 4.5);
      expect(bevels.length).toBe(8);
      for (const b of bevels) {
        const bb = cad.getBoundingBox(faces[b.faceIndex], false);
        expect(bb.ymax).toBeLessThan(10);
      }
    } finally {
      releaseAll([...faces, withBoth]);
    }

    // End-to-end check on a sharp box with top + bottom 3 mm chamfillets hollowed at wall = 4.5 mm
    // (greater than the 3.58 mm open-rim blend radius): must either refuse cleanly or keep wall >= 4.4 mm
    // everywhere — never defeature the open-rim chamfillet into a thin-walled valid solid.
    const box = cad.makeBoxFromCorners({ x: -25, y: 0, z: -25 }, { x: 25, y: 30, z: 25 });
    const sBot = edgesAtY(box, 0);
    const sWithBot = chamfilletSolid(cad, box, sBot, 3, 45);
    const sTop = edgesAtY(sWithBot, 30);
    const sWithBoth = chamfilletSolid(cad, sWithBot, sTop, 3, 45);
    releaseAll([...sTop, sWithBot, ...sBot, box]);
    try {
      let result: ShapeHandle | null = null;
      try {
        result = shellSolid(cad, sWithBoth, 4.5, "top", "round");
      } catch {
        result = null;
      }
      if (result !== null) {
        try {
          const minWall = minWallThickness(sWithBoth, result, [{ point: { x: 0, y: 30, z: 0 }, normal: { x: 0, y: 1, z: 0 } }]);
          expect(minWall).toBeGreaterThanOrEqual(4.4);
        } finally {
          cad.release(result);
        }
      }
    } finally {
      cad.release(sWithBoth);
    }
    expect(cad.shapeCount).toBe(startHandles);
  });

  it("never thins the wall at a concave inner corner on a chamfered L-shaped prism", () => {
    const startHandles = cad.shapeCount;
    const raw = makeLShapePrism(25);
    const botEdges = edgesAtY(raw, 0);
    const chamfered = cad.chamfer(raw, botEdges, 2);
    releaseAll([...botEdges, raw]);

    try {
      for (const openings of ["top", "none"] as const) {
        for (const wall of [3.6, 4.0]) {
          let result: ShapeHandle | null = null;
          try {
            result = shellSolid(cad, chamfered, wall, openings, "round");
          } catch {
            result = null;
          }
          if (result !== null) {
            try {
              expect(cad.isValid(result)).toBe(true);
              const openPlanes = openings === "top" ? [{ point: { x: 10, y: 25, z: 10 }, normal: { x: 0, y: 1, z: 0 } }] : [];
              const minWall = minWallThickness(chamfered, result, openPlanes);
              expect(minWall).toBeGreaterThanOrEqual(wall - Math.max(0.02, wall * 0.02));
            } finally {
              cad.release(result);
            }
          }
        }
      }
    } finally {
      cad.release(chamfered);
    }
    expect(cad.shapeCount).toBe(startHandles);
  });

  it("still hollows a vertical-edge chamfillet with open top and a rounded box with side opening", () => {
    const startHandles = cad.shapeCount;

    // 1. Box with vertical corner chamfillets, open top (blend meets open top perpendicularly, NOT tangently).
    const box = cad.makeBoxFromCorners({ x: -20, y: 0, z: -20 }, { x: 20, y: 25, z: 20 });
    const allEdges = cad.getSubShapes(box, "edge");
    const vertEdges = allEdges.filter((e) => {
      const b = cad.getBoundingBox(e, false);
      return b.ymax - b.ymin > 24;
    });
    const vertCf = chamfilletSolid(cad, box, vertEdges, 2, 45);
    releaseAll([...allEdges, box]);
    try {
      const hollowed = shellSolid(cad, vertCf, 3.5, "top", "round");
      try {
        expect(cad.isValid(hollowed)).toBe(true);
        const minWall = minWallThickness(vertCf, hollowed, [{ point: { x: 0, y: 25, z: 0 }, normal: { x: 0, y: 1, z: 0 } }]);
        expect(minWall).toBeGreaterThanOrEqual(3.43);
      } finally {
        cad.release(hollowed);
      }
    } finally {
      cad.release(vertCf);
    }

    // 2. Rounded box with bottom chamfer, opened at the front (front meets vertical R5 corners tangently).
    const rbox = makeRoundedBox(50, 50, 30, 5);
    const rBot = edgesAtY(rbox, 0);
    const rCham = cad.chamfer(rbox, rBot, 1.5);
    releaseAll([...rBot, rbox]);
    try {
      const hollowed = shellSolid(cad, rCham, 3, "front", "round");
      try {
        expect(cad.isValid(hollowed)).toBe(true);
      } finally {
        cad.release(hollowed);
      }
    } finally {
      cad.release(rCham);
    }

    expect(cad.shapeCount).toBe(startHandles);
  });
});
