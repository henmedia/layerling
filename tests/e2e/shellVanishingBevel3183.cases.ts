// The tests of shellVanishingBevel3183.part1.e2e.ts to part2.e2e.ts, which share them out via partOfTests.ts.
import { afterAll, beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2]);
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type BoundingBox, type ShapeHandle, type Vec3 } from "occt-wasm";
import { chamfilletSolid } from "@/lib/cadChamfillet";
import { chamferDistAngleFromSharedFaces } from "@/lib/cadChamferReference";
import { TOO_THICK_MESSAGE, orientedFaceNormal, shellSolid } from "@/lib/cadShell";
import { findVanishingOutsideBevels } from "@/lib/cadShellBevel";
import type { ShellEdges, ShellOpenings } from "@/types/layerling";

/**
 * End-to-end tests for hollowing bodies whose outside bevels (plain chamfers, angled/asymmetric
 * chamfers, and chamfillets) are swallowed by the requested wall thickness (#3183).
 */
describe("hollowing bodies with vanishing outside bevels (#3183)", () => {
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

  function makeRoundedBox(w: number, d: number, h: number, r: number): ShapeHandle {
    const raw = cad.makeBox(w, d, h);
    const allEdges = cad.getSubShapes(raw, "edge");
    const up = allEdges.filter((e) => {
      const b = cad.getBoundingBox(e, false);
      return b.zmax - b.zmin > h - 0.1;
    });
    const filleted = cad.fillet(raw, up, r);
    const upright = cad.transform(filleted, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
    releaseAll([...allEdges, raw, filleted]);
    return upright;
  }

  function horizontalEdgesAt(solid: ShapeHandle, yTarget: number): ShapeHandle[] {
    const all = cad.getSubShapes(solid, "edge");
    const kept: ShapeHandle[] = [];
    const drop: ShapeHandle[] = [];
    for (const e of all) {
      const b = cad.getBoundingBox(e, false);
      if (Math.abs(b.ymin - yTarget) < 1e-3 && Math.abs(b.ymax - yTarget) < 1e-3) kept.push(e);
      else drop.push(e);
    }
    releaseAll(drop);
    return kept;
  }

  function verticalEdges(solid: ShapeHandle, minHeight: number): ShapeHandle[] {
    const all = cad.getSubShapes(solid, "edge");
    const kept: ShapeHandle[] = [];
    const drop: ShapeHandle[] = [];
    for (const e of all) {
      const b = cad.getBoundingBox(e, false);
      if (b.ymax - b.ymin > minHeight) kept.push(e);
      else drop.push(e);
    }
    releaseAll(drop);
    return kept;
  }

  function applyBottomChamfillet(solid: ShapeHandle, amount: number, angleDeg = 45): ShapeHandle {
    const box = cad.getBoundingBox(solid, false);
    const edges = horizontalEdgesAt(solid, box.ymin);
    try {
      return chamfilletSolid(cad, solid, edges, amount, angleDeg);
    } finally {
      releaseAll(edges);
    }
  }

  function expectSameBounds(a: BoundingBox, b: BoundingBox, tol = 2e-3) {
    expect(Math.abs(a.xmin - b.xmin)).toBeLessThanOrEqual(tol);
    expect(Math.abs(a.xmax - b.xmax)).toBeLessThanOrEqual(tol);
    expect(Math.abs(a.ymin - b.ymin)).toBeLessThanOrEqual(tol);
    expect(Math.abs(a.ymax - b.ymax)).toBeLessThanOrEqual(tol);
    expect(Math.abs(a.zmin - b.zmin)).toBeLessThanOrEqual(tol);
    expect(Math.abs(a.zmax - b.zmax)).toBeLessThanOrEqual(tol);
  }

  function expectSingleValidSolid(shape: ShapeHandle) {
    expect(cad.isValid(shape)).toBe(true);
    if (!cad.isSolid(shape)) {
      const solids = cad.getSubShapes(shape, "solid");
      try {
        expect(solids.length).toBe(1);
      } finally {
        releaseAll(solids);
      }
    }
  }

  /**
   * Samples points across every face, edge, and vertex of the cavity (`outer \ hollowed`) that do not
   * lie on an open plane, and measures their exact 3D distance to `outer`'s closed skin.
   * Returns `{ minDist, minOnRemainingFaces, maxOnRemainingFaces, floorMinY, sampleCount }`.
   */
  function measureCavityWallThickness(
    outer: ShapeHandle,
    hollowed: ShapeHandle,
    openPlanes: ReadonlyArray<{ point: Vec3; normal: Vec3 }> = [],
  ) {
    const cavity = cad.cut(outer, hollowed);
    const outerFaces = cad.getSubShapes(outer, "face");
    const cavFaces = cad.getSubShapes(cavity, "face");
    const cavEdges = cad.getSubShapes(cavity, "edge");
    const cavVerts = cad.getSubShapes(cavity, "vertex");
    const closedOuterFaces = outerFaces.filter((f) => {
      if (cad.surfaceType(f) !== "plane") return true;
      const c = cad.getSurfaceCenterOfMass(f);
      const n = orientedFaceNormal(cad, f, c);
      return !openPlanes.some(
        (op) =>
          n.x * op.normal.x + n.y * op.normal.y + n.z * op.normal.z > 0.999
          && Math.abs((c.x - op.point.x) * op.normal.x + (c.y - op.point.y) * op.normal.y + (c.z - op.point.z) * op.normal.z) < 1e-2,
      );
    });
    const closedOuterSkin = cad.makeCompound(closedOuterFaces);
    const isNearOpenPlane = (p: Vec3) =>
      openPlanes.some(
        (op) => (p.x - op.point.x) * op.normal.x + (p.y - op.point.y) * op.normal.y + (p.z - op.point.z) * op.normal.z > -0.05,
      );

    let minDist = Infinity;
    let faceInteriorMaxDeviation = 0;
    let floorMinY = Infinity;
    let sampleCount = 0;
    const perFaceMin: number[] = [];

    const distToSkin = (p: Vec3) => {
      const v = cad.makeVertex(p.x, p.y, p.z);
      try {
        return cad.distanceBetween(v, closedOuterSkin);
      } finally {
        cad.release(v);
      }
    };

    try {
      // Sample all vertices (corners and blend-to-floor intersections).
      for (const v of cavVerts) {
        const p = cad.vertexPosition(v);
        if (p.y < floorMinY) floorMinY = p.y;
        if (isNearOpenPlane(p)) continue;
        const d = distToSkin(p);
        if (d < minDist) minDist = d;
        sampleCount += 1;
      }
      // Sample edge midpoints and quarters (including blend intersection arcs and corner edges).
      for (const e of cavEdges) {
        const { first, last } = cad.curveParameters(e);
        if (!Number.isFinite(first) || !Number.isFinite(last) || Math.abs(last - first) < 1e-9) continue;
        for (const t of [0.25, 0.5, 0.75]) {
          const p = cad.curvePointAtParam(e, first + (last - first) * t);
          if (p.y < floorMinY) floorMinY = p.y;
          if (isNearOpenPlane(p)) continue;
          const d = distToSkin(p);
          if (d < minDist) minDist = d;
          sampleCount += 1;
        }
      }
      // Sample interior points on every cavity face (flat walls, floor, cylindrical & corner bspline blends).
      for (const f of cavFaces) {
        const { uMin, uMax, vMin, vMax } = cad.uvBounds(f);
        let fMin = Infinity;
        for (const su of [0.2, 0.5, 0.8]) {
          for (const sv of [0.2, 0.5, 0.8]) {
            const u = uMin + (uMax - uMin) * su;
            const v = vMin + (vMax - vMin) * sv;
            if (cad.classifyPointOnFace(f, u, v) !== "in") continue;
            const p = cad.pointOnSurface(f, u, v);
            if (p.y < floorMinY) floorMinY = p.y;
            if (isNearOpenPlane(p)) continue;
            const d = distToSkin(p);
            if (d < minDist) minDist = d;
            if (d < fMin) fMin = d;
            sampleCount += 1;
          }
        }
        if (Number.isFinite(fMin)) perFaceMin.push(fMin);
      }
      faceInteriorMaxDeviation = perFaceMin.length > 0 ? Math.max(...perFaceMin) : 0;
      return { minDist, faceInteriorMaxDeviation, perFaceMin, floorMinY, sampleCount };
    } finally {
      releaseAll([cavity, closedOuterSkin, ...outerFaces, ...cavFaces, ...cavEdges, ...cavVerts]);
    }
  }

  it("hollows the reported 50x50x30 R5 box with 3mm 45° bottom chamfillet at 1.5, 1.6, 2 and 3mm (open top & closed, round & sharp)", () => {
    const base = makeRoundedBox(50, 50, 30, 5);
    const solid = applyBottomChamfillet(base, 3, 45);
    cad.release(base);
    const outerBounds = cad.getBoundingBox(solid, false);
    const refTopVolumes: Record<number, number> = { 1.6: 12214.5, 2: 15079.2, 3: 21912.5 };

    try {
      for (const openings of ["top", "none"] as ShellOpenings[]) {
        for (const edges of ["round", "sharp"] as ShellEdges[]) {
          let prevVolume = 0;
          for (const wall of [1.5, 1.6, 2, 3]) {
            const hollowed = shellSolid(cad, solid, wall, openings, edges);
            try {
              expectSingleValidSolid(hollowed);
              const vol = cad.getVolume(hollowed);
              expect(vol).toBeGreaterThan(prevVolume);
              prevVolume = vol;
              expectSameBounds(outerBounds, cad.getBoundingBox(hollowed, false));

              if (openings === "top" && refTopVolumes[wall] !== undefined) {
                // Within 0.2% of the hand-built exact reference volumes.
                expect(Math.abs(vol - refTopVolumes[wall])).toBeLessThan(refTopVolumes[wall] * 0.002);
              }

              // Floor thickness is exactly the wall (cavity bottom at ymin + wall).
              const cavity = cad.cut(solid, hollowed);
              try {
                const cavBounds = cad.getBoundingBox(cavity, false);
                expect(Math.abs((cavBounds.ymin - outerBounds.ymin) - wall)).toBeLessThan(0.01);
              } finally {
                cad.release(cavity);
              }
            } finally {
              cad.release(hollowed);
            }
          }
        }
      }
    } finally {
      cad.release(solid);
    }
  });

  it("measures exact wall thickness on the cavity skin of the chamfillet box, including corners and blend", () => {
    const base = makeRoundedBox(50, 50, 30, 5);
    const solid = applyBottomChamfillet(base, 3, 45);
    cad.release(base);
    const outerBounds = cad.getBoundingBox(solid, false);
    const topOpenPlane = [{ point: { x: 25, y: outerBounds.ymax, z: -25 }, normal: { x: 0, y: 1, z: 0 } }];

    try {
      for (const wall of [1.6, 2, 3]) {
        const openHollow = shellSolid(cad, solid, wall, "top", "round");
        try {
          const stats = measureCavityWallThickness(solid, openHollow, topOpenPlane);
          expect(stats.sampleCount).toBeGreaterThan(80);
          // Never thinner than wall anywhere (corners, blend, floor, walls).
          expect(stats.minDist).toBeGreaterThanOrEqual(wall - 0.01);
          // Every remaining cavity face lies at exact wall distance from the outside.
          for (const fMin of stats.perFaceMin) {
            expect(Math.abs(fMin - wall)).toBeLessThan(0.02);
          }
          expect(Math.abs((stats.floorMinY - outerBounds.ymin) - wall)).toBeLessThan(0.01);
        } finally {
          cad.release(openHollow);
        }

        const closedHollow = shellSolid(cad, solid, wall, "none", "round");
        try {
          const stats = measureCavityWallThickness(solid, closedHollow);
          expect(stats.sampleCount).toBeGreaterThan(80);
          expect(stats.minDist).toBeGreaterThanOrEqual(wall - 0.01);
          for (const fMin of stats.perFaceMin) {
            expect(Math.abs(fMin - wall)).toBeLessThan(0.02);
          }
        } finally {
          cad.release(closedHollow);
        }
      }

      // When wall exceeds blend radius (R ~ 3.58 mm), both strip and blend vanish and exact wall thickness still holds.
      const thickHollow = shellSolid(cad, solid, 4.5, "top", "round");
      try {
        expectSingleValidSolid(thickHollow);
        const stats = measureCavityWallThickness(solid, thickHollow, topOpenPlane);
        expect(stats.minDist).toBeGreaterThanOrEqual(4.5 - 0.01);
      } finally {
        cad.release(thickHollow);
      }
    } finally {
      cad.release(solid);
    }
  });

  it("hollows chamfillet with side openings (front, top+front) and on a tilted body", () => {
    // Side openings on reported chamfillet box
    const base = makeRoundedBox(50, 50, 30, 5);
    const cf = applyBottomChamfillet(base, 3, 45);
    cad.release(base);
    try {
      for (const openings of [["front"], ["top", "front"]] as ShellOpenings[]) {
        for (const edges of ["round", "sharp"] as ShellEdges[]) {
          const res = shellSolid(cad, cf, 2, openings, edges);
          try {
            expectSingleValidSolid(res);
            expectSameBounds(cad.getBoundingBox(cf, false), cad.getBoundingBox(res, false));
          } finally {
            cad.release(res);
          }
        }
      }

      // Tilted chamfillet box (rotated 25 deg around X and 20 deg around Z)
      const rot1 = cad.rotate(cf, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, (25 * Math.PI) / 180);
      const tilted = cad.rotate(rot1, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, (20 * Math.PI) / 180);
      cad.release(rot1);
      try {
        const tiltedClosed = shellSolid(cad, tilted, 2, "none", "round");
        try {
          expectSingleValidSolid(tiltedClosed);
          const stats = measureCavityWallThickness(tilted, tiltedClosed);
          expect(stats.minDist).toBeGreaterThanOrEqual(2 - 0.015);
        } finally {
          cad.release(tiltedClosed);
        }
        const tiltedTop = shellSolid(cad, tilted, 2, "top", "round");
        try {
          expectSingleValidSolid(tiltedTop);
        } finally {
          cad.release(tiltedTop);
        }
      } finally {
        cad.release(tilted);
      }
    } finally {
      cad.release(cf);
    }
  });

  it("hollows chamfillet at non-45° angles (30°, 60°), at both ends, on a tilted cylinder, and on an elliptical outline", () => {
    // Non-45° chamfillets (30° and 60°)
    for (const angle of [30, 60]) {
      const b = makeRoundedBox(50, 50, 30, 5);
      const s = applyBottomChamfillet(b, 3, angle);
      cad.release(b);
      try {
        const res = shellSolid(cad, s, 2.5, "top", "round");
        try {
          expectSingleValidSolid(res);
          const bb = cad.getBoundingBox(s, false);
          const stats = measureCavityWallThickness(s, res, [
            { point: { x: 25, y: bb.ymax, z: -25 }, normal: { x: 0, y: 1, z: 0 } },
          ]);
          expect(stats.minDist).toBeGreaterThanOrEqual(2.5 - 0.015);
        } finally {
          cad.release(res);
        }
      } finally {
        cad.release(s);
      }
    }

    // Chamfillet at both top and bottom (symmetrically applied so each end's bevel sits on its end face)
    {
      const b = makeRoundedBox(50, 50, 30, 5);
      const bot = applyBottomChamfillet(b, 3, 45);
      const flipped = cad.rotate(bot, { point: { x: 25, y: 15, z: -25 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI);
      const bothFlipped = applyBottomChamfillet(flipped, 3, 45);
      const both = cad.rotate(bothFlipped, { point: { x: 25, y: 15, z: -25 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI);
      releaseAll([b, bot, flipped, bothFlipped]);
      try {
        const res = shellSolid(cad, both, 2, "none", "round");
        try {
          expectSingleValidSolid(res);
          const stats = measureCavityWallThickness(both, res);
          expect(stats.minDist).toBeGreaterThanOrEqual(2 - 0.015);
        } finally {
          cad.release(res);
        }
      } finally {
        cad.release(both);
      }
    }

    // Chamfillet on a tilted cylinder (bypasses shellByRevolution)
    {
      const rawCyl = cad.makeCylinder(20, 30);
      const cyl = cad.transform(rawCyl, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
      const cylCf = applyBottomChamfillet(cyl, 3, 45);
      const tiltedCylCf = cad.rotate(cylCf, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, (25 * Math.PI) / 180);
      releaseAll([rawCyl, cyl, cylCf]);
      try {
        const res = shellSolid(cad, tiltedCylCf, 2, "none", "round");
        try {
          expectSingleValidSolid(res);
          const stats = measureCavityWallThickness(tiltedCylCf, res);
          expect(stats.minDist).toBeGreaterThanOrEqual(2 - 0.015);
        } finally {
          cad.release(res);
        }
      } finally {
        cad.release(tiltedCylCf);
      }
    }

    // Chamfillet on an elliptical outline (ruled B-spline bevel strip)
    {
      const edge = cad.makeEllipseEdge({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 28, 18);
      const wire = cad.makeWire([edge]);
      const face = cad.makeFace(wire);
      const ell = cad.extrude(face, 0, 30, 0);
      const ellCf = applyBottomChamfillet(ell, 3, 45);
      releaseAll([edge, wire, face, ell]);
      try {
        const res = shellSolid(cad, ellCf, 2, "top", "round");
        try {
          expectSingleValidSolid(res);
          const bb = cad.getBoundingBox(ellCf, false);
          const stats = measureCavityWallThickness(ellCf, res, [
            { point: { x: 0, y: bb.ymax, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
          ]);
          expect(stats.minDist).toBeGreaterThanOrEqual(2 - 0.015);
        } finally {
          cad.release(res);
        }
      } finally {
        cad.release(ellCf);
      }
    }
  });

  it("hollows plain chamfers: 1mm at 1.6/2/3mm, top+bottom, cylinder rim, upright edges, non-45° & two-distance, and tilted", () => {
    // 1. Plain 1 mm 45° bottom chamfer on 50x50x30 R5 box at 1.6 (survives, same as today), 2 and 3 mm (vanishes)
    {
      const b = makeRoundedBox(50, 50, 30, 5);
      const botEdges = horizontalEdgesAt(b, 0);
      const ch = cad.chamfer(b, botEdges, 1);
      releaseAll([...botEdges, b]);
      try {
        const h16 = shellSolid(cad, ch, 1.6, "top", "round");
        const h20 = shellSolid(cad, ch, 2, "top", "round");
        const h30 = shellSolid(cad, ch, 3, "top", "round");
        try {
          expectSingleValidSolid(h16);
          expectSingleValidSolid(h20);
          expectSingleValidSolid(h30);
          // 1.6 mm survives and matches today's volume (~12340.5)
          expect(Math.abs(cad.getVolume(h16) - 12340.5)).toBeLessThan(1);
          expect(cad.getVolume(h20)).toBeGreaterThan(cad.getVolume(h16));
          expect(cad.getVolume(h30)).toBeGreaterThan(cad.getVolume(h20));
          const stats = measureCavityWallThickness(ch, h20, [
            { point: { x: 25, y: 30, z: -25 }, normal: { x: 0, y: 1, z: 0 } },
          ]);
          expect(stats.minDist).toBeGreaterThanOrEqual(2 - 0.01);
        } finally {
          releaseAll([h16, h20, h30]);
        }
      } finally {
        cad.release(ch);
      }
    }

    // 2. Chamfer at both top and bottom (closed AND open top)
    {
      const b = makeRoundedBox(50, 50, 30, 5);
      const botEdges = horizontalEdgesAt(b, 0);
      const topEdges = horizontalEdgesAt(b, 30);
      const ch = cad.chamfer(b, [...botEdges, ...topEdges], 1);
      releaseAll([...botEdges, ...topEdges, b]);
      try {
        for (const openings of ["none", "top"] as ShellOpenings[]) {
          const res = shellSolid(cad, ch, 2.5, openings, "round");
          try {
            expectSingleValidSolid(res);
            const openPlanes = openings === "top"
              ? [{ point: { x: 25, y: 30, z: -25 }, normal: { x: 0, y: 1, z: 0 } }]
              : [];
            const stats = measureCavityWallThickness(ch, res, openPlanes);
            expect(stats.minDist).toBeGreaterThanOrEqual(2.5 - 0.015);
          } finally {
            cad.release(res);
          }
        }
      } finally {
        cad.release(ch);
      }
    }

    // 3. Chamfered cylinder (upright AND tilted so shellByRevolution does not intercept)
    {
      const rawCyl = cad.makeCylinder(20, 30);
      const cyl = cad.transform(rawCyl, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
      cad.release(rawCyl);
      const botEdges = horizontalEdgesAt(cyl, 0);
      const topEdges = horizontalEdgesAt(cyl, 30);
      const chCyl = cad.chamfer(cyl, [...botEdges, ...topEdges], 1);
      releaseAll([...botEdges, ...topEdges, cyl]);
      const tiltedCyl = cad.rotate(chCyl, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, (30 * Math.PI) / 180);
      try {
        const uprightRes = shellSolid(cad, chCyl, 2.5, "top", "round");
        const tiltedRes = shellSolid(cad, tiltedCyl, 2.5, "none", "round");
        try {
          expectSingleValidSolid(uprightRes);
          expectSingleValidSolid(tiltedRes);
          const stats = measureCavityWallThickness(tiltedCyl, tiltedRes);
          expect(stats.minDist).toBeGreaterThanOrEqual(2.5 - 0.015);
        } finally {
          releaseAll([uprightRes, tiltedRes]);
        }
      } finally {
        releaseAll([chCyl, tiltedCyl]);
      }
    }

    // 4. Upright edges chamfered (open at front side AND tilted, bypassing shellByOutline)
    {
      const box = cad.makeBox(40, 30, 40);
      const vEdges = verticalEdges(box, 29);
      const ch = cad.chamfer(box, vEdges, 1);
      releaseAll([...vEdges, box]);
      const tilted = cad.rotate(ch, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, (20 * Math.PI) / 180);
      try {
        const frontOpen = shellSolid(cad, ch, 2.5, ["front"], "round");
        const tiltedClosed = shellSolid(cad, tilted, 2.5, "none", "round");
        try {
          expectSingleValidSolid(frontOpen);
          expectSingleValidSolid(tiltedClosed);
          const stats = measureCavityWallThickness(tilted, tiltedClosed);
          expect(stats.minDist).toBeGreaterThanOrEqual(2.5 - 0.015);
        } finally {
          releaseAll([frontOpen, tiltedClosed]);
        }
      } finally {
        releaseAll([ch, tilted]);
      }
    }

    // 5. Non-45° angle chamfer (30°) and two-distance chamfer (0.8 x 1.6 mm)
    {
      const b1 = makeRoundedBox(50, 50, 30, 5);
      const e1 = horizontalEdgesAt(b1, 0);
      const angCh = chamferDistAngleFromSharedFaces(cad, b1, e1, 1, 30);
      releaseAll([...e1, b1]);
      try {
        const res = shellSolid(cad, angCh, 2.5, "top", "round");
        try {
          expectSingleValidSolid(res);
          const stats = measureCavityWallThickness(angCh, res, [
            { point: { x: 25, y: 30, z: -25 }, normal: { x: 0, y: 1, z: 0 } },
          ]);
          expect(stats.minDist).toBeGreaterThanOrEqual(2.5 - 0.015);
        } finally {
          cad.release(res);
        }
      } finally {
        cad.release(angCh);
      }

      const b2 = cad.makeBox(40, 30, 40);
      const e2 = horizontalEdgesAt(b2, 0);
      const asymCh = cad.chamfer(b2, e2, { distance1: 0.8, distance2: 1.6 });
      releaseAll([...e2, b2]);
      try {
        const res = shellSolid(cad, asymCh, 2.5, "top", "round");
        try {
          expectSingleValidSolid(res);
          const stats = measureCavityWallThickness(asymCh, res, [
            { point: { x: 20, y: 30, z: 20 }, normal: { x: 0, y: 1, z: 0 } },
          ]);
          expect(stats.minDist).toBeGreaterThanOrEqual(2.5 - 0.015);
        } finally {
          cad.release(res);
        }
      } finally {
        cad.release(asymCh);
      }
    }
  });

  it("does not misclassify a wedge, hexagonal prism, roof, inside-corner bevel, or countersunk hole as vanishing outside bevels", () => {
    const checkUntouched = (solid: ShapeHandle, wall: number) => {
      const faces = cad.getSubShapes(solid, "face");
      try {
        const found = findVanishingOutsideBevels(cad, solid, faces, new Set(), wall);
        expect(found).toEqual([]);
      } finally {
        releaseAll(faces);
      }
    };

    // 1. Wedge (right-triangular prism)
    {
      const p0 = { x: 0, y: 0, z: 0 };
      const p1 = { x: 30, y: 0, z: 0 };
      const p2 = { x: 0, y: 20, z: 0 };
      const e0 = cad.makeLineEdge(p0, p1);
      const e1 = cad.makeLineEdge(p1, p2);
      const e2 = cad.makeLineEdge(p2, p0);
      const wire = cad.makeWire([e0, e1, e2]);
      const face = cad.makeFace(wire);
      const wedge = cad.extrude(face, 0, 0, 40);
      releaseAll([e0, e1, e2, wire, face]);
      try {
        checkUntouched(wedge, 3);
        const hollowed = shellSolid(cad, wedge, 2, "none", "round");
        try {
          expectSingleValidSolid(hollowed);
        } finally {
          cad.release(hollowed);
        }
      } finally {
        cad.release(wedge);
      }
    }

    // 2. Hexagonal prism (upright AND tilted)
    {
      const pts: Vec3[] = Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3;
        return { x: 20 * Math.cos(a), y: 0, z: 20 * Math.sin(a) };
      });
      const edges = pts.map((p, i) => cad.makeLineEdge(p, pts[(i + 1) % 6]));
      const wire = cad.makeWire(edges);
      const face = cad.makeFace(wire);
      const hex = cad.extrude(face, 0, 30, 0);
      const tiltedHex = cad.rotate(hex, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, (25 * Math.PI) / 180);
      releaseAll([...edges, wire, face]);
      try {
        checkUntouched(hex, 3);
        checkUntouched(tiltedHex, 3);
        const hHex = shellSolid(cad, tiltedHex, 2, "none", "round");
        try {
          expectSingleValidSolid(hHex);
        } finally {
          cad.release(hHex);
        }
      } finally {
        releaseAll([hex, tiltedHex]);
      }
    }

    // 3. Gabled roof
    {
      const pts: Vec3[] = [
        { x: 0, y: 0, z: 0 },
        { x: 40, y: 0, z: 0 },
        { x: 20, y: 20, z: 0 },
      ];
      const edges = pts.map((p, i) => cad.makeLineEdge(p, pts[(i + 1) % 3]));
      const wire = cad.makeWire(edges);
      const face = cad.makeFace(wire);
      const roof = cad.extrude(face, 0, 0, 50);
      releaseAll([...edges, wire, face]);
      try {
        checkUntouched(roof, 3);
      } finally {
        cad.release(roof);
      }
    }

    // 4. Countersunk circular hole AND countersunk rectangular hole
    {
      const block = cad.makeBox(50, 30, 50);
      const rawHole = cad.makeCylinder(6, 40);
      const holeUp = cad.transform(rawHole, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
      const hole = cad.translate(holeUp, 25, -5, 25);
      const drilledCompound = cad.cut(block, hole);
      const drilledSolids = cad.getSubShapes(drilledCompound, "solid");
      const drilled = drilledSolids[0];
      const topEdges = horizontalEdgesAt(drilled, 30);
      const holeRim = topEdges.filter((e) => cad.curveType(e) === "circle");
      const countersunk = cad.chamfer(drilled, holeRim, 1);
      releaseAll([block, rawHole, holeUp, hole, drilledCompound, ...drilledSolids, ...topEdges]);
      try {
        checkUntouched(countersunk, 2.5);
      } finally {
        cad.release(countersunk);
      }

      // Rectangular countersunk hole
      const block2 = cad.makeBox(50, 30, 50);
      const rawRectHole = cad.makeBox(12, 40, 12);
      const rectHole = cad.translate(rawRectHole, 19, -5, 19);
      const drilled2Compound = cad.cut(block2, rectHole);
      const drilled2Solids = cad.getSubShapes(drilled2Compound, "solid");
      const drilled2 = drilled2Solids[0];
      const topEdges2 = horizontalEdgesAt(drilled2, 30);
      const innerRim = topEdges2.filter((e) => {
        const b = cad.getBoundingBox(e, false);
        return b.xmin > 10 && b.xmax < 40 && b.zmin > 10 && b.zmax < 40;
      });
      const rectCountersunk = cad.chamfer(drilled2, innerRim, 1);
      releaseAll([block2, rawRectHole, rectHole, drilled2Compound, ...drilled2Solids, ...topEdges2]);
      try {
        checkUntouched(rectCountersunk, 2.5);
      } finally {
        cad.release(rectCountersunk);
      }
    }

    // 5. Concave inside-corner bevel on an L-bracket
    {
      const pts: Vec3[] = [
        { x: 0, y: 0, z: 0 },
        { x: 40, y: 0, z: 0 },
        { x: 40, y: 15, z: 0 },
        { x: 15, y: 15, z: 0 },
        { x: 15, y: 40, z: 0 },
        { x: 0, y: 40, z: 0 },
      ];
      const edges = pts.map((p, i) => cad.makeLineEdge(p, pts[(i + 1) % pts.length]));
      const wire = cad.makeWire(edges);
      const face = cad.makeFace(wire);
      const bracket = cad.extrude(face, 0, 0, 30);
      const allEdges = cad.getSubShapes(bracket, "edge");
      const innerCorner = allEdges.filter((e) => {
        const b = cad.getBoundingBox(e, false);
        return Math.abs(b.xmin - 15) < 1e-3 && Math.abs(b.xmax - 15) < 1e-3 && Math.abs(b.ymin - 15) < 1e-3 && Math.abs(b.ymax - 15) < 1e-3;
      });
      const beveled = cad.chamfer(bracket, innerCorner, 1);
      releaseAll([...edges, wire, face, bracket, ...allEdges]);
      try {
        checkUntouched(beveled, 2.5);
      } finally {
        cad.release(beveled);
      }
    }
  });

  it("still refuses walls that really are too thick and leaves no handles behind", () => {
    const base = makeRoundedBox(50, 50, 30, 5);
    const cf = applyBottomChamfillet(base, 3, 45);
    cad.release(base);

    // Also build a box with a large central hole (radius 15 -> max corner thickness ~18.3 mm, so wall = 10 mm
    // fits the outer 50x50 box but leaves no room for any cavity).
    const rawCyl = cad.makeCylinder(15, 40);
    const cylUp = cad.transform(rawCyl, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
    const hole = cad.translate(cylUp, 25, -5, -25);
    const cfWithHole = cad.cut(cf, hole);
    const plainBase = makeRoundedBox(50, 50, 30, 5);
    const plainBotEdges = horizontalEdgesAt(plainBase, 0);
    const plainCh = cad.chamfer(plainBase, plainBotEdges, 1);
    releaseAll([rawCyl, cylUp, hole, plainBase, ...plainBotEdges]);

    try {
      // 1. Handle leak check on successful hollowing (chamfillet & plain chamfer)
      const countBeforeSuccess = cad.shapeCount;
      const ok = shellSolid(cad, cf, 2, "top", "round");
      expect(cad.shapeCount).toBe(countBeforeSuccess + 1);
      cad.release(ok);
      expect(cad.shapeCount).toBe(countBeforeSuccess);

      const okPlain = shellSolid(cad, plainCh, 2, "top", "round");
      expect(cad.shapeCount).toBe(countBeforeSuccess + 1);
      cad.release(okPlain);
      expect(cad.shapeCount).toBe(countBeforeSuccess);

      // 2. Refusal when wall exceeds outer dimensions
      const countBeforeRefuse1 = cad.shapeCount;
      expect(() => shellSolid(cad, cf, 26, "top", "round")).toThrow(TOO_THICK_MESSAGE);
      expect(cad.shapeCount).toBe(countBeforeRefuse1);

      // 3. Refusal when wall fits outer box but exceeds actual solid wall around a hole
      const countBeforeRefuse2 = cad.shapeCount;
      expect(() => shellSolid(cad, cfWithHole, 10, "top", "round")).toThrow(TOO_THICK_MESSAGE);
      expect(cad.shapeCount).toBe(countBeforeRefuse2);
    } finally {
      releaseAll([cf, cfWithHole, plainCh]);
    }
  });
});
