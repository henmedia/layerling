import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { chamfilletSolid } from "@/lib/cadChamfillet";
import { orientedFaceNormal, shellSolid } from "@/lib/cadShell";
import { findVanishingOutsideBevels } from "@/lib/cadShellBevel";

/**
 * Audit gp43-02 regression tests for `cadShellBevel.ts` and `cadShell.ts`:
 * 1. Concave-corner outside bevel cones (L and T prisms with 4 mm vertical fillets and 1 mm bottom
 *    chamfer or top+bottom chamfillet) are included in `findVanishingOutsideBevels`, so `defeature`
 *    restores the clean upright prism and hollows cleanly instead of mangling the body and hanging
 *    for 50–60+ s. Countersunk hole cones remain excluded.
 * 2. L-prism with 2 mm bottom chamfer at walls 3.6 and 4.0 mm (`top` and `none`, `edges = "round"`):
 *    the thin rounded inner corner is rejected by edge/face wall sampling and automatically falls
 *    back to sharp inner corners, hollowing cleanly with full wall thickness (>= wall - 0.02).
 * 3. Top+bottom chamfillet (`size = 1 mm`, `wall = 3.6`, `open = "top"`, `"round"`) on sharp and
 *    rounded prisms, plus 3 mm top chamfillet on R5 box (`wall = 4.5`), vertical chamfillets, and
 *    a closed rounded box all hollow cleanly without stalling or handle leaks.
 */
describe("audit gp43-02: cadShellBevel concave cones, sharp wall fallback, and deadlines", () => {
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

  function makePrism(outline: ReadonlyArray<readonly [number, number]>, height: number, filletR = 0): ShapeHandle {
    const segs: ShapeHandle[] = [];
    for (let i = 0; i < outline.length; i += 1) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      segs.push(cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }));
    }
    const wire = cad.makeWire(segs);
    const face = cad.makeFace(wire);
    const prism = cad.extrude(face, 0, height, 0);
    releaseAll([...segs, wire, face]);
    if (!(filletR > 0)) return prism;
    const allEdges = cad.getSubShapes(prism, "edge");
    const vertical = allEdges.filter((e) => {
      const b = cad.getBoundingBox(e, false);
      return b.ymax - b.ymin > height - 0.1;
    });
    const filleted = cad.fillet(prism, vertical, filletR);
    releaseAll([...allEdges, prism]);
    return filleted;
  }

  const BOX_OUTLINE: ReadonlyArray<readonly [number, number]> = [[0, 0], [50, 0], [50, 40], [0, 40]];
  const L_OUTLINE: ReadonlyArray<readonly [number, number]> = [[0, 0], [40, 0], [40, 18], [18, 18], [18, 40], [0, 40]];
  const T_OUTLINE: ReadonlyArray<readonly [number, number]> = [[0, 0], [60, 0], [60, 20], [40, 20], [40, 50], [20, 50], [20, 20], [0, 20]];
  const HEX_OUTLINE: ReadonlyArray<readonly [number, number]> = [0, 1, 2, 3, 4, 5].map(
    (i) => [25 * Math.cos((i * Math.PI) / 3), 25 * Math.sin((i * Math.PI) / 3)] as const,
  );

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

  it("hollows filleted L and T prisms with bottom chamfer or chamfillet cleanly and still excludes countersunk holes", () => {
    const startHandles = cad.shapeCount;

    // L R4 and T R4 prisms with 1 mm bottom chamfer (previously hung >58 s in 1.218.0).
    const lRaw = makePrism(L_OUTLINE, 28, 4);
    const lBot = edgesAtY(lRaw, 0);
    const lCham = cad.chamfer(lRaw, lBot, 1);
    releaseAll([...lBot, lRaw]);

    const tRaw = makePrism(T_OUTLINE, 28, 4);
    const tBot = edgesAtY(tRaw, 0);
    const tCham = cad.chamfer(tRaw, tBot, 1);
    releaseAll([...tBot, tRaw]);

    try {
      for (const [label, solid, wall, openings, edges, expectWall] of [
        ["L R4 w=2.5 none round", lCham, 2.5, "none", "round", true],
        ["L R4 w=2.5 none sharp", lCham, 2.5, "none", "sharp", true],
        ["T R4 w=2.5 none round", tCham, 2.5, "none", "round", true],
        ["T R4 w=2.5 none sharp", tCham, 2.5, "none", "sharp", true],
        ["T R4 w=3.6 none round", tCham, 3.6, "none", "round", false],
      ] as const) {
        const result = shellSolid(cad, solid, wall, openings, edges);
        try {
          expect(cad.isValid(result), label).toBe(true);
          if (expectWall) {
            const mw = minWallThickness(solid, result);
            expect(mw, label).toBeGreaterThanOrEqual(wall - 0.02);
          }
        } finally {
          cad.release(result);
        }
      }
    } finally {
      releaseAll([lCham, tCham]);
    }

    // L R4 with 1 mm top+bottom chamfillet (concave chamfillet cone at both ends, previously hung >12 s).
    const lCfRaw = makePrism(L_OUTLINE, 28, 4);
    const lCfBot = edgesAtY(lCfRaw, 0);
    const lCf1 = chamfilletSolid(cad, lCfRaw, lCfBot, 1, 45);
    const lCfTop = edgesAtY(lCf1, 28);
    const lCf2 = chamfilletSolid(cad, lCf1, lCfTop, 1, 45);
    releaseAll([...lCfTop, lCf1, ...lCfBot, lCfRaw]);
    try {
      const hollowed = shellSolid(cad, lCf2, 3.6, "top", "round");
      try {
        expect(cad.isValid(hollowed)).toBe(true);
      } finally {
        cad.release(hollowed);
      }
    } finally {
      cad.release(lCf2);
    }

    // Countersunk hole cone on a box top face must STILL be excluded (0 vanishing bevels).
    const block = cad.makeBoxFromCorners({ x: -20, y: 0, z: -20 }, { x: 20, y: 20, z: 20 });
    const boreRaw = cad.makeCylinder(5, 25);
    const boreUp = cad.transform(boreRaw, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
    const bore = cad.translate(boreUp, 0, -2, 0);
    const drilledRaw = cad.cut(block, bore);
    const drilledSolids = cad.isSolid(drilledRaw) ? [drilledRaw] : cad.getSubShapes(drilledRaw, "solid");
    const drilled = drilledSolids[0];
    const allDrilledEdges = cad.getSubShapes(drilled, "edge");
    const holeTopEdges = allDrilledEdges.filter((e) => {
      const b = cad.getBoundingBox(e, false);
      return Math.abs(b.ymin - 20) < 1e-3 && Math.abs(b.ymax - 20) < 1e-3 && b.xmax - b.xmin < 12 && b.zmax - b.zmin < 12;
    });
    const countersunk = cad.chamfer(drilled, holeTopEdges, 1);
    releaseAll([block, boreRaw, boreUp, bore, ...(drilledRaw === drilled ? [] : [drilledRaw]), ...drilledSolids, ...allDrilledEdges]);
    const csFaces = cad.getSubShapes(countersunk, "face");
    try {
      const bevels = findVanishingOutsideBevels(cad, countersunk, csFaces, new Set(), 3.0);
      expect(bevels.length).toBe(0);
    } finally {
      releaseAll([...csFaces, countersunk]);
    }

    expect(cad.shapeCount).toBe(startHandles);
  });

  it("hollows L-prism with 2 mm bottom chamfer at walls 3.6 and 4.0 via sharp inner-corner fallback without thinning", () => {
    const startHandles = cad.shapeCount;
    const raw = makePrism(L_OUTLINE, 25);
    const botEdges = edgesAtY(raw, 0);
    const chamfered = cad.chamfer(raw, botEdges, 2);
    releaseAll([...botEdges, raw]);

    try {
      for (const openings of ["top", "none"] as const) {
        for (const wall of [3.6, 4.0]) {
          const result = shellSolid(cad, chamfered, wall, openings, "round");
          try {
            expect(cad.isValid(result)).toBe(true);
            const openPlanes = openings === "top" ? [{ point: { x: 10, y: 25, z: 10 }, normal: { x: 0, y: 1, z: 0 } }] : [];
            const minWall = minWallThickness(chamfered, result, openPlanes);
            expect(minWall).toBeGreaterThanOrEqual(wall - 0.02);
          } finally {
            cad.release(result);
          }
        }
      }
    } finally {
      cad.release(chamfered);
    }
    expect(cad.shapeCount).toBe(startHandles);
  });

  it("hollows top+bottom chamfillets, R5 top chamfillet, vertical chamfillets, and a closed rounded box cleanly", () => {
    const startHandles = cad.shapeCount;

    // 1. Top+bottom 1 mm chamfillets at wall 3.6 open top (must match #1521 straight cavity quickly).
    for (const [outline, filletR, expectedVol] of [
      [BOX_OUTLINE, 0, 21690.73],
      [L_OUTLINE, 0, 16689.89],
      [HEX_OUTLINE, 0, 17879.94],
      [BOX_OUTLINE, 4, 21311.55],
    ] as const) {
      const base = makePrism(outline, 28, filletR);
      const botE = edgesAtY(base, 0);
      const s1 = chamfilletSolid(cad, base, botE, 1, 45);
      const topE = edgesAtY(s1, 28);
      const s2 = chamfilletSolid(cad, s1, topE, 1, 45);
      releaseAll([...topE, s1, ...botE, base]);
      try {
        const hollowed = shellSolid(cad, s2, 3.6, "top", "round");
        try {
          expect(cad.isValid(hollowed)).toBe(true);
          expect(Math.abs(cad.getVolume(hollowed) - expectedVol)).toBeLessThan(1.0);
        } finally {
          cad.release(hollowed);
        }
      } finally {
        cad.release(s2);
      }
    }

    // 2. R5 rounded box with 3 mm top chamfillet, open top, wall 4.5 (toroidal top blend).
    const r5 = makePrism([[-25, -25], [25, -25], [25, 25], [-25, 25]], 30, 5);
    const r5Top = edgesAtY(r5, 30);
    const r5Cf = chamfilletSolid(cad, r5, r5Top, 3, 45);
    releaseAll([...r5Top, r5]);
    try {
      const hollowed = shellSolid(cad, r5Cf, 4.5, "top", "round");
      try {
        expect(cad.isValid(hollowed)).toBe(true);
      } finally {
        cad.release(hollowed);
      }
    } finally {
      cad.release(r5Cf);
    }

    // 3. Box with vertical corner chamfillets, open top.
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

    // 4. Rounded box with bottom chamfer, closed on all sides.
    const rbox = makePrism([[-25, -25], [25, -25], [25, 25], [-25, 25]], 30, 5);
    const rBot = edgesAtY(rbox, 0);
    const rCham = cad.chamfer(rbox, rBot, 1.5);
    releaseAll([...rBot, rbox]);
    try {
      const hollowed = shellSolid(cad, rCham, 3, "none", "round");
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

  it("hollows a closed body whose small chamfer and small rounding both vanish in the wall, as 1.218.0 did", () => {
    const startHandles = cad.shapeCount;
    for (const [label, outline, wall] of [
      ["box 2.5", BOX_OUTLINE, 2.5],
      ["box 3.6", BOX_OUTLINE, 3.6],
      ["L 2.5", L_OUTLINE, 2.5],
      ["L 3.6", L_OUTLINE, 3.6],
    ] as const) {
      const raw = makePrism(outline, 28);
      const bottom = edgesAtY(raw, 0);
      const chamfered = cad.chamfer(raw, bottom, 1);
      const top = edgesAtY(chamfered, 28);
      const body = cad.fillet(chamfered, top, 1);
      releaseAll([...top, chamfered, ...bottom, raw]);
      try {
        for (const edges of ["round", "sharp"] as const) {
          const hollowed = shellSolid(cad, body, wall, "none", edges);
          try {
            expect(cad.isValid(hollowed), `${label} ${edges}`).toBe(true);
            expect(cad.getVolume(hollowed), `${label} ${edges}`).toBeLessThan(cad.getVolume(body) * 0.95);
            expect(minWallThickness(body, hollowed), `${label} ${edges}`).toBeGreaterThanOrEqual(wall - 0.02);
            if (label === "box 2.5") expect(cad.getVolume(hollowed)).toBeCloseTo(19648.09, 0);
          } finally {
            cad.release(hollowed);
          }
        }
      } finally {
        cad.release(body);
      }
    }
    expect(cad.shapeCount).toBe(startHandles);
  });
});
