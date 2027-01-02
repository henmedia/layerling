// The tests of shellInwardSmoothLoft3296.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2, 3]);
import type { OcctKernel } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";
import { distanceToSkin, interiorHorizontalPlaneYs, loadSmoothLoft3296, meshPoints } from "./helpers/smoothLoft3296Harness";

describe("hollowing a smooth loft inward — open ends (Issue #3296)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("hollows the loft with the bottom open (round, 3 mm wall and ceiling)", () => {
    const body = loadSmoothLoft3296(cad);
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 3, ["bottom"], "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(1);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    // Inner wall points in the middle band sit 3 mm from the original outer skin.
    const innerMiddle = meshPoints(cad, hollow, 80)
      .filter(({ y }) => y > 20 && y < 165)
      .map((point) => distanceToSkin(cad, outerShell, point))
      .filter((dist) => dist > 0.5);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const dist of innerMiddle) expect(Math.abs(dist - 3)).toBeLessThan(0.05);
    // Ceiling sits at y = 182 (3 mm below top at 185); bottom at y = 0 is open.
    const capYs = interiorHorizontalPlaneYs(cad, hollow, 1, 184);
    expect(capYs.some((y) => Math.abs(y - 182) < 0.05)).toBe(true);
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 181, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 183.5, z: 3 }, 1e-4)).toBe(true);
  }, 180_000);

  it("hollows the loft with both top and bottom open (round, 3 mm wall)", () => {
    const body = loadSmoothLoft3296(cad);
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 3, ["bottom", "top"], "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(1);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    const innerMiddle = meshPoints(cad, hollow, 80)
      .filter(({ y }) => y > 20 && y < 165)
      .map((point) => distanceToSkin(cad, outerShell, point))
      .filter((dist) => dist > 0.5);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const dist of innerMiddle) expect(Math.abs(dist - 3)).toBeLessThan(0.05);
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 183.5, z: 3 }, 1e-4)).toBe(false);
  }, 180_000);

  it("hollows the loft with the bottom open at 5 mm wall (round, 5 mm wall and ceiling)", () => {
    const body = loadSmoothLoft3296(cad);
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 5, ["bottom"], "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(1);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    const innerMiddle = meshPoints(cad, hollow, 80)
      .filter(({ y }) => y > 20 && y < 165)
      .map((point) => distanceToSkin(cad, outerShell, point))
      .filter((dist) => dist > 0.5);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const dist of innerMiddle) expect(Math.abs(dist - 5)).toBeLessThan(0.05);
    // Ceiling sits at y = 180 (5 mm below top at 185); bottom at y = 0 is open.
    const capYs = interiorHorizontalPlaneYs(cad, hollow, 1, 184);
    expect(capYs.some((y) => Math.abs(y - 180) < 0.05)).toBe(true);
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 179, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 182.5, z: 3 }, 1e-4)).toBe(true);
  }, 180_000);
});
