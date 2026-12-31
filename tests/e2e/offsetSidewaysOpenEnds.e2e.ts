import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { offsetPartsJoined, offsetSolid, offsetSolidSideways } from "@/lib/cadShell";
import {
  buildProfileShape,
  exactY,
  flatAreaAtY,
  initOffsetSidewaysKernel,
  makeDomeOnPlate,
  makeFacetedDome,
  yUp,
} from "./helpers/offsetSidewaysHarness";

/*
 * Issue #3195: Offset "Sides only" keeps flat tops, bottoms and steps at their height,
 * while curved, sloping or pointed ends (head crown, sphere, cone tip, wedge, dome on a plate,
 * lying cylinder) move with the sides instead of being cut off flat.
 * The three slow head cases live in sibling offsetSideways*Head.e2e.ts files so CI runs them in parallel.
 */

describe("offsetSolidSideways with curved, pointed, and flat ends (Issue #3195)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("matches plain offsetSolid on a sphere for grow and shrink, round and sharp", () => {
    const raw = cad.makeSphere(20);
    const sphere = cad.translate(raw, 0, 20, 0);
    cad.release(raw);
    try {
      for (const shrink of [false, true]) {
        const r = shrink ? 17 : 23;
        const expectedVol = (4 / 3) * Math.PI * r ** 3;
        for (const edges of ["round", "sharp"] as const) {
          const sideways = offsetSolidSideways(cad, sphere, 3, shrink, edges);
          const plain = offsetSolid(cad, sphere, 3, shrink, edges);
          expect(cad.isValid(sideways)).toBe(true);
          const sy = exactY(cad, sideways);
          expect(sy.ymin).toBeCloseTo(shrink ? 3 : -3, 3);
          expect(sy.ymax).toBeCloseTo(shrink ? 37 : 43, 3);
          expect(cad.getVolume(sideways)).toBeCloseTo(expectedVol, 0);
          expect(cad.getVolume(sideways)).toBeCloseTo(cad.getVolume(plain), 1);
          cad.release(sideways);
          cad.release(plain);
        }
      }
    } finally {
      cad.release(sphere);
    }
  });

  it("moves cone tips (tip up and tip down, including narrow sharp tips past margin) while keeping the flat base", () => {
    const coneUp = yUp(cad, cad.makeCone(20, 0, 40));
    const tmpDown = yUp(cad, cad.makeCone(20, 0, 40));
    const coneDown = cad.translate(cad.rotate(tmpDown, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI), 0, 40, 0);
    cad.release(tmpDown);
    const sharpShift = 3 * Math.sqrt(5); // d / sin(atan(20/40)) = 6.7082 mm
    const shrunkConeVol = (Math.PI / 3) * (20 - (3 * Math.sqrt(5)) / 2) ** 2 * (40 - sharpShift);
    try {
      // Tip up
      const upGrowRound = offsetSolidSideways(cad, coneUp, 3, false, "round");
      expect(cad.isValid(upGrowRound)).toBe(true);
      expect(exactY(cad, upGrowRound).ymin).toBeCloseTo(0, 3);
      expect(exactY(cad, upGrowRound).ymax).toBeCloseTo(43, 3);
      expect(flatAreaAtY(cad, upGrowRound, 43)).toBeLessThan(1e-3);
      cad.release(upGrowRound);

      const upGrowSharp = offsetSolidSideways(cad, coneUp, 3, false, "sharp");
      expect(cad.isValid(upGrowSharp)).toBe(true);
      expect(exactY(cad, upGrowSharp).ymin).toBeCloseTo(0, 3);
      expect(exactY(cad, upGrowSharp).ymax).toBeCloseTo(40 + sharpShift, 3);
      expect(cad.getVolume(upGrowSharp)).toBeGreaterThan(cad.getVolume(coneUp) * 1.5);
      cad.release(upGrowSharp);

      for (const edges of ["round", "sharp"] as const) {
        const upShrink = offsetSolidSideways(cad, coneUp, 3, true, edges);
        expect(cad.isValid(upShrink)).toBe(true);
        const sy = exactY(cad, upShrink);
        expect(sy.ymin).toBeCloseTo(0, 3);
        expect(sy.ymax).toBeCloseTo(40 - sharpShift, 3);
        expect(cad.getVolume(upShrink)).toBeCloseTo(shrunkConeVol, 0);
        cad.release(upShrink);
      }

      // Tip down
      const downGrowRound = offsetSolidSideways(cad, coneDown, 3, false, "round");
      expect(cad.isValid(downGrowRound)).toBe(true);
      expect(exactY(cad, downGrowRound).ymin).toBeCloseTo(-3, 3);
      expect(exactY(cad, downGrowRound).ymax).toBeCloseTo(40, 3);
      cad.release(downGrowRound);

      const downGrowSharp = offsetSolidSideways(cad, coneDown, 3, false, "sharp");
      expect(cad.isValid(downGrowSharp)).toBe(true);
      expect(exactY(cad, downGrowSharp).ymin).toBeCloseTo(-sharpShift, 3);
      expect(exactY(cad, downGrowSharp).ymax).toBeCloseTo(40, 3);
      cad.release(downGrowSharp);

      for (const edges of ["round", "sharp"] as const) {
        const downShrink = offsetSolidSideways(cad, coneDown, 3, true, edges);
        expect(cad.isValid(downShrink)).toBe(true);
        const sy = exactY(cad, downShrink);
        expect(sy.ymin).toBeCloseTo(sharpShift, 3);
        expect(sy.ymax).toBeCloseTo(40, 3);
        expect(cad.getVolume(downShrink)).toBeCloseTo(shrunkConeVol, 0);
        cad.release(downShrink);
      }

      // Narrow cone: sharp tip rises by 3 * sqrt(65) = 24.187 mm, far beyond margin (2*3+1 = 7 mm).
      const narrow = yUp(cad, cad.makeCone(5, 0, 40));
      const narrowSharp = offsetSolidSideways(cad, narrow, 3, false, "sharp");
      expect(cad.isValid(narrowSharp)).toBe(true);
      const ny = exactY(cad, narrowSharp);
      expect(ny.ymin).toBeCloseTo(0, 3);
      expect(ny.ymax).toBeCloseTo(40 + 3 * Math.sqrt(65), 2);
      cad.release(narrowSharp);
      cad.release(narrow);
    } finally {
      cad.release(coneUp);
      cad.release(coneDown);
    }
  });

  it("moves a wedge's sloping top while keeping its flat bottom for grow and shrink", () => {
    const wedge = buildProfileShape(cad, {
      id: "test-wedge",
      name: "Wedge",
      kind: "wedge",
      x: 0,
      z: 0,
      elevation: 0,
      size: 30,
      width: 30,
      depth: 20,
      height: 20,
      rotation: 0,
      color: "#d9a066",
    } as WorkplaneShape);
    const baseVol = cad.getVolume(wedge);
    // Sloping face from (-15, 20) to (15, 0): moving slope + vertical back wall by 2 shifts their sharp intersection vertically by (2*sqrt(30^2+20^2) + 2*20) / 30.
    const sharpShift = (2 * Math.hypot(30, 20) + 2 * 20) / 30;
    try {
      const growRound = offsetSolidSideways(cad, wedge, 2, false, "round");
      expect(cad.isValid(growRound)).toBe(true);
      expect(exactY(cad, growRound).ymin).toBeCloseTo(0, 3);
      expect(exactY(cad, growRound).ymax).toBeCloseTo(22, 3);
      expect(cad.getVolume(growRound)).toBeGreaterThan(baseVol * 1.4);
      expect(flatAreaAtY(cad, growRound, 22)).toBeLessThan(1e-3);
      cad.release(growRound);

      const growSharp = offsetSolidSideways(cad, wedge, 2, false, "sharp");
      expect(cad.isValid(growSharp)).toBe(true);
      expect(exactY(cad, growSharp).ymin).toBeCloseTo(0, 3);
      expect(exactY(cad, growSharp).ymax).toBeCloseTo(20 + sharpShift, 2);
      expect(cad.getVolume(growSharp)).toBeGreaterThan(baseVol * 1.5);
      cad.release(growSharp);

      for (const edges of ["round", "sharp"] as const) {
        const shrunk = offsetSolidSideways(cad, wedge, 2, true, edges);
        expect(cad.isValid(shrunk), `shrink ${edges}`).toBe(true);
        const sy = exactY(cad, shrunk);
        expect(sy.ymin, `shrink ${edges} ymin`).toBeCloseTo(0, 3);
        expect(sy.ymax, `shrink ${edges} ymax`).toBeCloseTo(20 - sharpShift, 2);
        expect(cad.getVolume(shrunk), `shrink ${edges} vol`).toBeLessThan(baseVol * 0.6);
        cad.release(shrunk);
      }
    } finally {
      cad.release(wedge);
    }
  });

  it("keeps the plate top at its height while growing and shrinking a dome on a plate with no seam gap", () => {
    const body = makeDomeOnPlate(cad);
    const domeGrowVol = (2 / 3) * Math.PI * 17 ** 3;
    const domeShrinkVol = (2 / 3) * Math.PI * 13 ** 3;
    const plateGrowSharpVol = 64 * 64 * 10;
    const plateGrowRoundVol = (64 * 64 - (16 - 4 * Math.PI)) * 10;
    const plateShrinkVol = 56 * 56 * 10;
    try {
      const growSharp = offsetSolidSideways(cad, body, 2, false, "sharp");
      expect(cad.isValid(growSharp)).toBe(true);
      expect(cad.subShapeCount(growSharp, "solid")).toBe(1);
      expect(exactY(cad, growSharp).ymin).toBeCloseTo(0, 3);
      expect(exactY(cad, growSharp).ymax).toBeCloseTo(27, 3);
      expect(cad.getVolume(growSharp)).toBeCloseTo(plateGrowSharpVol + domeGrowVol, 0);
      expect(flatAreaAtY(cad, growSharp, 10)).toBeCloseTo(64 * 64 - Math.PI * 17 ** 2, 0);
      cad.release(growSharp);

      const growRound = offsetSolidSideways(cad, body, 2, false, "round");
      expect(cad.isValid(growRound)).toBe(true);
      expect(cad.subShapeCount(growRound, "solid")).toBe(1);
      expect(exactY(cad, growRound).ymin).toBeCloseTo(0, 3);
      expect(exactY(cad, growRound).ymax).toBeCloseTo(27, 3);
      expect(cad.getVolume(growRound)).toBeCloseTo(plateGrowRoundVol + domeGrowVol, 0);
      cad.release(growRound);

      for (const edges of ["round", "sharp"] as const) {
        const shrunk = offsetSolidSideways(cad, body, 2, true, edges);
        expect(cad.isValid(shrunk)).toBe(true);
        expect(cad.subShapeCount(shrunk, "solid")).toBe(1);
        expect(exactY(cad, shrunk).ymin).toBeCloseTo(0, 3);
        expect(exactY(cad, shrunk).ymax).toBeCloseTo(23, 3);
        expect(cad.getVolume(shrunk)).toBeCloseTo(plateShrinkVol + domeShrinkVol, 0);
        expect(flatAreaAtY(cad, shrunk, 10)).toBeCloseTo(56 * 56 - Math.PI * 13 ** 2, 0);
        cad.release(shrunk);
      }
    } finally {
      cad.release(body);
    }
  });

  it("keeps the flat top and bottom of a box with rounded edges", () => {
    const raw = cad.makeBox(40, 20, 30);
    const allEdges = cad.getSubShapes(raw, "edge");
    const roundedAll = cad.fillet(raw, allEdges, 3);
    const sideEdges = allEdges.filter((e) => {
      const eb = cad.getBoundingBox(e, false);
      return eb.ymax - eb.ymin > 10;
    });
    const roundedSides = cad.fillet(raw, sideEdges, 3);
    allEdges.forEach((e) => cad.release(e));
    cad.release(raw);
    try {
      for (const edges of ["round", "sharp"] as const) {
        const grown = offsetSolidSideways(cad, roundedAll, 2, false, edges);
        expect(cad.isValid(grown)).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin).toBeCloseTo(0, 3);
        expect(gy.ymax).toBeCloseTo(20, 3);
        expect(cad.getVolume(grown)).toBeGreaterThan(cad.getVolume(roundedAll));
        expect(flatAreaAtY(cad, grown, 20)).toBeGreaterThan(1200);
        cad.release(grown);
      }
      // A box with rounded upright edges also shrinks sideways while keeping both flat ends.
      const shrunk = offsetSolidSideways(cad, roundedSides, 2, true, "round");
      expect(cad.isValid(shrunk)).toBe(true);
      const sy = exactY(cad, shrunk);
      expect(sy.ymin).toBeCloseTo(0, 3);
      expect(sy.ymax).toBeCloseTo(20, 3);
      expect(cad.getVolume(shrunk)).toBeLessThan(cad.getVolume(roundedSides));
      cad.release(shrunk);
    } finally {
      cad.release(roundedAll);
      cad.release(roundedSides);
    }
  });

  it("keeps the height of a box whose flat top and bottom are planar B-spline faces", () => {
    const raw = cad.makeBox(40, 20, 30);
    const bsplineBox = cad.generalTransform(raw, [1.2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.8, 0]);
    cad.release(raw);
    // Confirm the faces really are planar B-splines (not analytic planes).
    const faces = cad.getSubShapes(bsplineBox, "face");
    expect(faces.every((f) => cad.surfaceType(f) === "bspline")).toBe(true);
    faces.forEach((f) => cad.release(f));
    try {
      // Box is 48 x 20 x 24
      for (const edges of ["sharp", "round"] as const) {
        const grown = offsetSolidSideways(cad, bsplineBox, 2, false, edges);
        expect(cad.isValid(grown)).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin).toBeCloseTo(0, 3);
        expect(gy.ymax).toBeCloseTo(20, 3);
        if (edges === "sharp") expect(cad.getVolume(grown)).toBeCloseTo(52 * 20 * 28, 1);
        else expect(cad.getVolume(grown)).toBeCloseTo((52 * 28 - (16 - 4 * Math.PI)) * 20, 1);
        cad.release(grown);

        const shrunk = offsetSolidSideways(cad, bsplineBox, 2, true, edges);
        expect(cad.isValid(shrunk)).toBe(true);
        const sy = exactY(cad, shrunk);
        expect(sy.ymin).toBeCloseTo(0, 3);
        expect(sy.ymax).toBeCloseTo(20, 3);
        expect(cad.getVolume(shrunk)).toBeCloseTo(44 * 20 * 20, 1);
        cad.release(shrunk);
      }
    } finally {
      cad.release(bsplineBox);
    }
  });

  it("moves both curved top and bottom of a lying cylinder for grow and shrink", () => {
    const raw = cad.makeCylinder(15, 40);
    const lying = cad.translate(raw, 0, 15, 0);
    cad.release(raw);
    try {
      for (const edges of ["round", "sharp"] as const) {
        const grown = offsetSolidSideways(cad, lying, 2, false, edges);
        expect(cad.isValid(grown)).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin).toBeCloseTo(-2, 3);
        expect(gy.ymax).toBeCloseTo(32, 3);
        if (edges === "sharp") expect(cad.getVolume(grown)).toBeCloseTo(Math.PI * 17 ** 2 * 44, 0);
        else expect(cad.getVolume(grown)).toBeGreaterThan(cad.getVolume(lying) * 1.35);
        expect(flatAreaAtY(cad, grown, gy.ymax)).toBeLessThan(1e-3);
        cad.release(grown);

        const shrunk = offsetSolidSideways(cad, lying, 2, true, edges);
        expect(cad.isValid(shrunk)).toBe(true);
        const sy = exactY(cad, shrunk);
        expect(sy.ymin).toBeCloseTo(2, 3);
        expect(sy.ymax).toBeCloseTo(28, 3);
        expect(cad.getVolume(shrunk)).toBeCloseTo(Math.PI * 13 ** 2 * 36, 0);
        cad.release(shrunk);
      }
    } finally {
      cad.release(lying);
    }
  });

  it("does not treat low-tilt triangles on a faceted dome as a flat top", () => {
    const faceted = makeFacetedDome(cad);
    const baseY = exactY(cad, faceted);
    try {
      for (const edges of ["round", "sharp"] as const) {
        const grown = offsetSolidSideways(cad, faceted, 2, false, edges);
        expect(cad.isValid(grown), `grow ${edges}`).toBe(true);
        const gy = exactY(cad, grown);
        expect(gy.ymin, `grow ${edges} ymin`).toBeCloseTo(0, 3);
        expect(gy.ymax, `grow ${edges} ymax`).toBeCloseTo(baseY.ymax + 2 / Math.cos((2 * Math.PI) / 180), edges === "sharp" ? 2 : 1);
        expect(flatAreaAtY(cad, grown, gy.ymax), `grow ${edges} top flat`).toBeLessThan(1e-3);
        expect(cad.getVolume(grown)).toBeGreaterThan(cad.getVolume(faceted));
        cad.release(grown);
      }
      const shrunk = offsetSolidSideways(cad, faceted, 2, true, "sharp");
      expect(cad.isValid(shrunk)).toBe(true);
      const sy = exactY(cad, shrunk);
      expect(sy.ymin).toBeCloseTo(0, 3);
      expect(sy.ymax).toBeCloseTo(baseY.ymax - 2 / Math.cos((2 * Math.PI) / 180), 2);
      expect(cad.getVolume(shrunk)).toBeLessThan(cad.getVolume(faceted));
      cad.release(shrunk);
    } finally {
      cad.release(faceted);
    }
  });

  it("enforces curved-top vertical reach in offsetPartsJoined when sideways is true", () => {
    const plate = cad.makeBoxFromCorners({ x: -20, y: 0, z: -20 }, { x: 20, y: 10, z: 20 });
    const rawSphere = cad.makeSphere(10);
    const sphere = cad.translate(rawSphere, 0, 10, 0);
    const clip = cad.makeBoxFromCorners({ x: -15, y: 10, z: -15 }, { x: 15, y: 25, z: 15 });
    const dome = cad.common(sphere, clip);
    const whole = cad.fuse(plate, dome);
    [rawSphere, sphere, clip].forEach((h) => cad.release(h));
    try {
      const grown = offsetPartsJoined(
        cad,
        whole,
        [plate, dome],
        2,
        true,
        (part) => offsetSolidSideways(cad, part, 2, false, "round"),
        (a, b) => cad.fuse(a, b),
      );
      expect(grown).not.toBeNull();
      expect(cad.isValid(grown!)).toBe(true);
      const gy = exactY(cad, grown!);
      expect(gy.ymin).toBeCloseTo(0, 3);
      expect(gy.ymax).toBeCloseTo(22, 3);
      cad.release(grown!);

      // A grow callback that wrongly cuts the dome back to y = 20 must be rejected by offsetPartsJoined.
      const cutOff = offsetPartsJoined(
        cad,
        whole,
        [plate, dome],
        2,
        true,
        (part) => {
          const g = offsetSolidSideways(cad, part, 2, false, "round");
          const hs = cad.halfSpace({ x: 0, y: 20, z: 0 }, { x: 0, y: -1, z: 0 });
          const c = cad.common(g, hs);
          cad.release(g);
          cad.release(hs);
          return c;
        },
        (a, b) => cad.fuse(a, b),
      );
      expect(cutOff).toBeNull();
    } finally {
      [plate, dome, whole].forEach((h) => cad.release(h));
    }
  });

  it("releases all intermediate kernel handles on grow, shrink, and errors", () => {
    const released = new Set<number>();
    const proxy = new Proxy(cad, {
      get(target, prop, receiver) {
        if (prop === "release") {
          return (h: ShapeHandle) => {
            released.add(h as unknown as number);
            return target.release(h);
          };
        }
        const val = Reflect.get(target, prop, receiver);
        return typeof val === "function" ? val.bind(target) : val;
      },
    });
    const measure = <T,>(run: () => T) => {
      released.clear();
      const before = cad.checkpoint();
      let result: T | undefined;
      let err: unknown = null;
      try {
        result = run();
      } catch (e) {
        err = e;
      }
      const after = cad.checkpoint();
      let releasedInRun = 0;
      for (const h of released) if (h >= before && h < after) releasedInRun += 1;
      return { result, err, live: after - before - releasedInRun };
    };

    const domePlate = makeDomeOnPlate(cad);
    const cone = yUp(cad, cad.makeCone(20, 0, 40));
    try {
      const mGrow = measure(() => offsetSolidSideways(proxy, domePlate, 2, false, "sharp"));
      expect(mGrow.err).toBeNull();
      expect(mGrow.live).toBe(1);
      cad.release(mGrow.result!);

      const mShrink = measure(() => offsetSolidSideways(proxy, cone, 3, true, "round"));
      expect(mShrink.err).toBeNull();
      expect(mShrink.live).toBe(1);
      cad.release(mShrink.result!);

      const mErr = measure(() => offsetSolidSideways(proxy, cone, 50, true, "sharp"));
      expect(mErr.err).not.toBeNull();
      expect(mErr.live).toBe(0);
    } finally {
      cad.release(domePlate);
      cad.release(cone);
    }
  });
});
