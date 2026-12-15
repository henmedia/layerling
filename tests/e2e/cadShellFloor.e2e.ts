import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { shellFloorSolid } from "@/lib/cadShellFloor";
import { shellDividersSolid } from "@/lib/cadShellGrid";
import { shellShelfSolid } from "@/lib/cadShellShelf";
import { FLOOR_NEEDS_BOTTOM_MESSAGE, FLOOR_TOO_THICK_MESSAGE, normalizeShellFloor, shellMaxFloor } from "@/lib/shellFloor";

const ROTATE_Z_TO_Y: number[] = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

describe("a floor of its own in a hollowed body with the real OCCT kernel (Discussion #2466)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function yUp(shape: ShapeHandle) {
    const turned = kernel.transform(shape, ROTATE_Z_TO_Y);
    kernel.release(shape);
    return turned;
  }

  /** A slab across the whole body from `low` to `high`, to see what lies at those heights. */
  function band(low: number, high: number) {
    return kernel.makeBoxFromCorners({ x: -100, y: low, z: -100 }, { x: 100, y: high, z: 100 });
  }

  /** The material at a height, in mm² (a slab 0.01 mm high). */
  function materialAt(body: ShapeHandle, y: number) {
    return kernel.getVolume(kernel.common(body, band(y - 0.005, y + 0.005))) / 0.01;
  }

  it("makes the floor of a box thicker, the walls as they were", () => {
    const solid = yUp(kernel.makeBox(40, 30, 40));
    const hollow = shellSolid(kernel, solid, 2, "top");
    const floored = shellFloorSolid(kernel, solid, hollow, 2, 5, "top");
    expect(kernel.isValid(floored)).toBe(true);
    expect(kernel.getSubShapes(floored, "solid")).toHaveLength(1);
    // The inside is 36 x 26: 3 mm more floor over all of it.
    expect(kernel.getVolume(floored) - kernel.getVolume(hollow)).toBeCloseTo(36 * 26 * 3, 1);
    // Solid all across just under 5 mm, only the walls just over it.
    expect(materialAt(floored, 4.9)).toBeCloseTo(40 * 30, 0);
    expect(materialAt(floored, 5.1)).toBeCloseTo(40 * 30 - 36 * 26, 0);
    const bounds = kernel.getBoundingBox(floored, false);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(40, 3);
  });

  it("makes the floor thinner by moving the inside down, the walls as they were", () => {
    const solid = yUp(kernel.makeBox(40, 30, 40));
    const hollow = shellSolid(kernel, solid, 3, "top");
    const floored = shellFloorSolid(kernel, solid, hollow, 3, 1, "top");
    expect(kernel.isValid(floored)).toBe(true);
    expect(kernel.getSubShapes(floored, "solid")).toHaveLength(1);
    // The inside is 34 x 24: 2 mm of floor taken away under all of it, nothing from the walls.
    expect(kernel.getVolume(hollow) - kernel.getVolume(floored)).toBeCloseTo(34 * 24 * 2, 1);
    expect(materialAt(floored, 0.9)).toBeCloseTo(40 * 30, 0);
    expect(materialAt(floored, 1.1)).toBeCloseTo(40 * 30 - 34 * 24, 0);
    expect(materialAt(floored, 20)).toBeCloseTo(40 * 30 - 34 * 24, 0);
  });

  it("follows a round box", () => {
    const solid = yUp(kernel.makeCylinder(20, 30));
    const hollow = shellSolid(kernel, solid, 1.5, "top");
    const thick = shellFloorSolid(kernel, solid, hollow, 1.5, 4, "top");
    expect(kernel.isValid(thick)).toBe(true);
    expect(kernel.getVolume(thick) - kernel.getVolume(hollow)).toBeCloseTo(Math.PI * 18.5 * 18.5 * 2.5, -1);
    const thin = shellFloorSolid(kernel, solid, hollow, 1.5, 0.8, "top");
    expect(kernel.isValid(thin)).toBe(true);
    expect(kernel.getVolume(hollow) - kernel.getVolume(thin)).toBeCloseTo(Math.PI * 18.5 * 18.5 * 0.7, -1);
  });

  it("works in a box closed all round, the lid as thick as the wall", () => {
    const solid = yUp(kernel.makeBox(40, 30, 40));
    const hollow = shellSolid(kernel, solid, 2, "none");
    const floored = shellFloorSolid(kernel, solid, hollow, 2, 6, "none");
    expect(kernel.isValid(floored)).toBe(true);
    expect(kernel.getVolume(floored) - kernel.getVolume(hollow)).toBeCloseTo(36 * 26 * 4, 1);
    // The top: solid from 38 up.
    expect(materialAt(floored, 38.1)).toBeCloseTo(40 * 30, 0);
    expect(materialAt(floored, 37.9)).toBeCloseTo(40 * 30 - 36 * 26, 0);
  });

  it("lets the dividers and a shelf ledge stand on the new floor", () => {
    const solid = yUp(kernel.makeBox(60, 40, 40));
    const hollow = shellSolid(kernel, solid, 2, "top");
    const floored = shellFloorSolid(kernel, solid, hollow, 2, 6, "top");
    const divided = shellDividersSolid(kernel, solid, floored, { x: 1, z: 0 }, null);
    expect(kernel.isValid(divided)).toBe(true);
    expect(kernel.getSubShapes(divided, "solid")).toHaveLength(1);
    // One divider 1.2 mm thick across the 36 mm, from the floor at 6 to the rim at 40.
    expect(kernel.getVolume(divided) - kernel.getVolume(floored)).toBeCloseTo(1.2 * 36 * 34, 0);
    const shelf = shellShelfSolid(kernel, floored, 1.5, 10, 2, false, 6);
    // The ledge's top at 10 mm above the inside of the floor: 16.
    expect(materialAt(shelf, 15.9)).toBeGreaterThan(materialAt(floored, 15.9) + 10);
    expect(materialAt(shelf, 16.1)).toBeCloseTo(materialAt(floored, 16.1), 0);
  });

  it("leaves the body as it is with the wall's thickness, and refuses a floor too thick or an open bottom", () => {
    const solid = yUp(kernel.makeBox(40, 30, 20));
    const hollow = shellSolid(kernel, solid, 2, "top");
    expect(shellFloorSolid(kernel, solid, hollow, 2, 2, "top")).toBe(hollow);
    expect(() => shellFloorSolid(kernel, solid, hollow, 2, 19.5, "top")).toThrow(FLOOR_TOO_THICK_MESSAGE);
    expect(() => shellFloorSolid(kernel, solid, hollow, 2, 4, "top-bottom")).toThrow(FLOOR_NEEDS_BOTTOM_MESSAGE);
  });

  it("floors a box rounded outside by exactly the wall, with dividers and a shelf, without hanging", () => {
    // Hollowed, such a box has inner edges of no length. Up to occt-wasm 5.27.0 no boolean took them; 5.27.1 does.
    const box = kernel.makeBox(40, 30, 40);
    const solid = yUp(kernel.fillet(box, kernel.getSubShapes(box, "edge"), 2));
    const hollow = shellSolid(kernel, solid, 2, "top");
    const started = Date.now();
    const floored = shellFloorSolid(kernel, solid, hollow, 2, 5, "top");
    expect(kernel.isValid(floored)).toBe(true);
    expect(kernel.getSubShapes(floored, "solid")).toHaveLength(1);
    // The floor is 3 mm thicker over the inside: about 36 x 26 mm, less its rounded corners.
    const grew = kernel.getVolume(floored) - kernel.getVolume(hollow);
    expect(grew).toBeGreaterThan(2700);
    expect(grew).toBeLessThan(2900);
    const divided = shellDividersSolid(kernel, solid, floored, { x: 1, z: 0 }, null);
    expect(kernel.isValid(divided)).toBe(true);
    expect(kernel.getVolume(divided)).toBeGreaterThan(kernel.getVolume(floored));
    const shelf = shellShelfSolid(kernel, floored, 1.5, 10, 2, false, 5);
    expect(kernel.isValid(shelf)).toBe(true);
    expect(kernel.getVolume(shelf)).toBeGreaterThan(kernel.getVolume(floored));
    expect(Date.now() - started).toBeLessThan(10000);
  });

  it("refuses a floor that would fill the whole inside of a closed cone", () => {
    const solid = yUp(kernel.makeCone(20, 0, 30));
    const hollow = shellSolid(kernel, solid, 2, "none");
    expect(() => shellFloorSolid(kernel, solid, hollow, 2, shellMaxFloor(30, 2, "none"), "none")).toThrow(FLOOR_TOO_THICK_MESSAGE);
    expect(kernel.isValid(shellFloorSolid(kernel, solid, hollow, 2, 10, "none"))).toBe(true);
  });

  it("normalizes the setting", () => {
    expect(normalizeShellFloor(undefined, 2)).toBeNull();
    expect(normalizeShellFloor(2, 2)).toBeNull();
    expect(normalizeShellFloor(0.05, 2)).toBe(0.2);
    expect(normalizeShellFloor(4, 2, "top")).toBe(4);
    expect(normalizeShellFloor(4, 2, "bottom")).toBeNull();
    expect(shellMaxFloor(20, 2, "top")).toBe(19);
    expect(shellMaxFloor(20, 2, "none")).toBe(17);
    // Rounded down, so the slider's end can be built (20.125 high: 19.12, not 19.13).
    expect(shellMaxFloor(20.125, 2, "top")).toBe(19.12);
  });
});
