// The tests of shellInwardSmoothLoft3296Guards.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2, 3]);
import type { OcctKernel } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { kernelGaveUpHollowing } from "@/lib/meshHollow";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";
import { distanceToSkin, loadSmoothLoft3296, makeSteppedFreeWallBody, meshPoints, meshYRange } from "./helpers/smoothLoft3296Harness";

describe("hollowing a smooth loft inward — closed cavity, refusals and stepped guard (Issue #3296)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("hollows the loft closed on all sides with a real enclosed cavity (2 shells, floor at 3 mm, ceiling at 182 mm)", () => {
    const body = loadSmoothLoft3296(cad);
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 3, "none", "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(2);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    // Identify the inner cavity shell (its Y span is strictly inside [0, 185]).
    const shells = cad.getSubShapes(hollow, "shell").map((sh) => ({ sh, ...meshYRange(cad, sh) }));
    const inner = shells.find((s) => s.ymin > 1 && s.ymax < 184);
    expect(inner).toBeDefined();
    expect(inner!.ymin).toBeCloseTo(3, 2);
    expect(inner!.ymax).toBeCloseTo(182, 2);
    const innerMiddle = meshPoints(cad, inner!.sh, 40).filter(({ y }) => y > 20 && y < 165);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const point of innerMiddle) {
      expect(Math.abs(distanceToSkin(cad, outerShell, point) - 3)).toBeLessThan(0.05);
    }
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(hollow, { x: 0, y: 4, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 181, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 183.5, z: 3 }, 1e-4)).toBe(true);
  }, 180_000);

  it("refuses sharp edges cleanly so the editor can fall back to the mesh instead of hanging", () => {
    const body = loadSmoothLoft3296(cad);
    let caught: unknown = null;
    try {
      shellSolid(cad, body, 3, ["bottom"], "sharp");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(kernelGaveUpHollowing(caught, false)).toBe(true);
  }, 180_000);

  it("refuses an over-thick round wall (60 mm) cleanly instead of hanging in coarse or probe shell passes", () => {
    const body = loadSmoothLoft3296(cad);
    let caught: unknown = null;
    try {
      shellSolid(cad, body, 60, ["bottom"], "round");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(kernelGaveUpHollowing(caught, false)).toBe(true);
  }, 120_000);

  it("keeps a full wall under the interior step of a stepped body with free walls", () => {
    const stepped = makeSteppedFreeWallBody(cad);
    const steppedVol = cad.getVolume(stepped);
    const open = shellSolid(cad, stepped, 2, ["bottom"], "round");
    expect(cad.isValid(open)).toBe(true);
    expect(cad.subShapeCount(open, "solid")).toBe(1);
    expect(cad.subShapeCount(open, "shell")).toBe(1);
    expect(cad.getVolume(open)).toBeLessThan(steppedVol);
    // Point 1 mm below the y = 20 step ledge must remain solid material (not hollowed away).
    expect(cad.containsPoint(open, { x: 0, y: 19, z: 17 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(open, { x: 0, y: 19, z: -17 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(open, { x: 0, y: 15, z: 0 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(open, { x: 0, y: 44, z: 0 }, 1e-4)).toBe(true);

    const closed = shellSolid(cad, stepped, 2, "none", "round");
    expect(cad.isValid(closed)).toBe(true);
    expect(cad.subShapeCount(closed, "solid")).toBe(1);
    expect(cad.subShapeCount(closed, "shell")).toBe(2);
    expect(cad.getVolume(closed)).toBeLessThan(steppedVol);
    expect(cad.containsPoint(closed, { x: 0, y: 19, z: -17 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(closed, { x: 0, y: 15, z: 0 }, 1e-4)).toBe(false);
  }, 120_000);
});
