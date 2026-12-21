import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { shellDividersSolid } from "@/lib/cadShellGrid";
import { shellStackRoom } from "@/lib/shellStackLimits";
import { STACK_NEEDS_TOP_MESSAGE, STACK_NOT_STRAIGHT_MESSAGE, STACK_TOO_LOW_MESSAGE, STACK_WALL_THIN_MESSAGE, shellStackSolid } from "@/lib/cadShellStack";

const ROTATE_Z_TO_Y: number[] = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

describe("stacking a hollowed box with the real OCCT kernel", () => {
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

  /** The box as made from a 40 x 30 x `height` block, centred on x and z, and its hollowed body. */
  function made(wall = 2, height = 20) {
    const solid = yUp(kernel.makeBox(40, 30, height));
    const original = kernel.translate(solid, -20, 0, 15);
    return { original, hollow: shellSolid(kernel, original, wall, "top") };
  }
  const at = (shape: ShapeHandle, x: number, y: number, z: number) => kernel.containsPoint(shape, { x, y, z });

  it("stands on a foot set in by the wall and the play, widening at 45 degrees, with the floor raised over it", () => {
    const { original, hollow } = made();
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original);
    expect(kernel.isValid(stacked)).toBe(true);
    expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
    const bounds = kernel.getBoundingBox(stacked, false);
    // The top is as it was: every lid fits.
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(20, 3);
    expect(bounds.xmax - bounds.xmin).toBeCloseTo(40, 3);
    // The foot: 2.25 mm in from the outside up to 3 mm, then widening to the full size by 5.25 mm.
    expect(at(stacked, -19, 1.5, 0)).toBe(false);
    expect(at(stacked, -17.5, 1.5, 0)).toBe(true);
    expect(at(stacked, -19.6, 4.5, 0)).toBe(false);
    expect(at(stacked, -19.6, 6, 0)).toBe(true);
    // The floor is raised to 7.25 mm, solid under it; the cavity begins above.
    expect(at(stacked, 0, 7, 0)).toBe(true);
    expect(at(stacked, 0, 7.6, 0)).toBe(false);
  });

  it("makes a box whose foot goes into the opening of the one below without the two meeting", () => {
    const { original, hollow } = made();
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original);
    // The box above stands on the rim of the one below: its foot reaches 3 mm into it.
    const above = kernel.translate(stacked, 0, 17, 0);
    expect(kernel.getVolume(kernel.common(stacked, above))).toBeLessThan(1e-6);
    // A plain box would stand in the walls.
    const plain = kernel.translate(hollow, 0, 17, 0);
    expect(kernel.getVolume(kernel.common(stacked, plain))).toBeGreaterThan(100);
  });

  it("says why it cannot", () => {
    const thin = made(0.6);
    expect(() => shellStackSolid(kernel, thin.hollow, 3, 0.6, thin.original)).toThrow(STACK_WALL_THIN_MESSAGE);
    const low = made(2, 9);
    expect(() => shellStackSolid(kernel, low.hollow, 3, 2, low.original)).toThrow(STACK_TOO_LOW_MESSAGE);
    const block = yUp(kernel.makeBox(40, 30, 20));
    expect(() => shellStackSolid(kernel, shellSolid(kernel, block, 2, "none"), 3, 2, block)).toThrow(STACK_NEEDS_TOP_MESSAGE);
    // A cone is wider at the bottom than at the top.
    const cone = yUp(kernel.makeCone(20, 12, 25));
    expect(() => shellStackSolid(kernel, shellSolid(kernel, cone, 2, "top"), 3, 2, cone)).toThrow(STACK_NOT_STRAIGHT_MESSAGE);
  });

  it("makes the foot hollow: the floor lies on the plate, the wall follows the foot and its 45 degree widening", () => {
    const { original, hollow } = made();
    const solid = shellStackSolid(kernel, hollow, 3, 2, original);
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original, { hollow: true });
    expect(kernel.isValid(stacked)).toBe(true);
    expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
    // The floor, a wall thick, on the plate; above it the inside goes down into the foot.
    expect(at(stacked, 0, 1, 0)).toBe(true);
    expect(at(stacked, 0, 3, 0)).toBe(false);
    expect(at(stacked, 0, 7, 0)).toBe(false);
    // The foot's wall: from 2.25 mm in to 4.25 mm in; the outside unchanged.
    expect(at(stacked, -17, 1.5, 0)).toBe(true);
    expect(at(stacked, -15.4, 3, 0)).toBe(false);
    expect(at(stacked, -19, 1.5, 0)).toBe(false);
    expect(at(stacked, -19.6, 6, 0)).toBe(true);
    // Less filament than the solid foot, and it still stacks.
    expect(kernel.getVolume(stacked)).toBeLessThan(kernel.getVolume(solid) - 500);
    const above = kernel.translate(stacked, 0, 17, 0);
    expect(kernel.getVolume(kernel.common(stacked, above))).toBeLessThan(1e-6);
  });

  it("keeps the dividers of a box with a hollow foot inside the foot: none stands out of its wall (forum 51057)", () => {
    const { original, hollow } = made();
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original, { hollow: true });
    const divided = shellDividersSolid(kernel, original, stacked, { x: 1, z: 1 }, 2, null, shellStackRoom(3));
    expect(kernel.isValid(divided)).toBe(true);
    expect(kernel.getSubShapes(divided, "solid")).toHaveLength(1);
    // The dividers stand on the floor inside the foot, and reach its wall.
    expect(at(divided, 0, 2.5, 0)).toBe(true);
    expect(at(divided, -17.5, 2.5, 0)).toBe(true);
    // Nothing out of the foot: along the divider, between the foot's outside (2.25 mm in) and the full outline.
    expect(at(divided, -19, 2.5, 0)).toBe(false);
    expect(at(divided, 0, 2.5, -14.5)).toBe(false);
    expect(at(divided, -19.6, 4.5, 0)).toBe(false);
    // Above the widening they run into the walls as before.
    expect(at(divided, -19.5, 8, 0)).toBe(true);
    // Shaped pockets fill their room as far as the foot only, never the ring round it (Antigravity round 1).
    const pocket = { points: [{ x: -8, z: -5 }, { x: 8, z: -5 }, { x: 8, z: 5 }, { x: -8, z: 5 }], depth: 8 };
    const pocketed = shellDividersSolid(kernel, original, stacked, { x: 0, z: 0, pockets: [pocket] }, 2, null, shellStackRoom(3));
    expect(kernel.isValid(pocketed)).toBe(true);
    expect(at(pocketed, -19, 2.5, 0)).toBe(false);
    expect(at(pocketed, 0, 2.5, -14.5)).toBe(false);
    expect(kernel.getVolume(kernel.common(pocketed, kernel.translate(pocketed, 0, 17, 0)))).toBeLessThan(1e-6);
  });

  it("keeps the dividers on a compact box whose foot ring is larger than its cavity (Antigravity round 2)", () => {
    for (const [size, wall, foot] of [[18, 3, 6], [20, 3.5, 7]]) {
      const original = kernel.translate(yUp(kernel.makeBox(size, size, size)), -size / 2, 0, size / 2);
      const hollow = shellSolid(kernel, original, wall, "top");
      const stacked = shellStackSolid(kernel, hollow, foot, wall, original, { hollow: true });
      const divided = shellDividersSolid(kernel, original, stacked, { x: 1, z: 0 }, wall, null, shellStackRoom(foot));
      expect(kernel.isValid(divided)).toBe(true);
      expect(kernel.getVolume(divided)).toBeGreaterThan(kernel.getVolume(stacked) + 1);
      expect(kernel.getVolume(kernel.common(divided, kernel.translate(divided, 0, size - foot + 0.01, 0)))).toBeLessThan(1e-6);
    }
  });

  it("keeps dividers out of the finger grip of the foot (Antigravity round 1)", () => {
    const { original, hollow } = made();
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original, { hollow: true, grip: 30, gripDepth: 4 });
    expect(at(stacked, 0, 6, 14)).toBe(false);
    const divided = shellDividersSolid(kernel, original, stacked, { x: 1, z: 1 }, 2, null, shellStackRoom(3));
    expect(kernel.isValid(divided)).toBe(true);
    expect(at(divided, 0, 6, 14)).toBe(false);
  });

  it("cuts a grip into the front of the bottom, its ceiling at 45 degrees, closed off from the inside", () => {
    const { original, hollow } = made();
    for (const footStyle of [{ grip: 30, gripDepth: 4 }, { hollow: true, grip: 30, gripDepth: 4 }]) {
      const stacked = shellStackSolid(kernel, hollow, 3, 2, original, footStyle);
      expect(kernel.isValid(stacked)).toBe(true);
      expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
      // In the recess: 3 mm in from the front its ceiling is 8 - 3 = 5 mm up; beside it the foot is whole.
      expect(at(stacked, 0, 2, 12)).toBe(false);
      expect(at(stacked, 0, 6, 14.5)).toBe(false);
      expect(at(stacked, -17, 2, 12)).toBe(true);
      // Its ceiling is closed: just above it there is box.
      expect(at(stacked, 0, 5.6, 12)).toBe(true);
      // Behind it the hump closes it off, in a hollow foot too.
      expect(at(stacked, 0, 4, 10.3)).toBe(true);
      const above = kernel.translate(stacked, 0, 17, 0);
      expect(kernel.getVolume(kernel.common(stacked, above))).toBeLessThan(1e-6);
    }
  });

  it("puts the grip on the sides asked for, as high as asked", () => {
    const { original, hollow } = made();
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original, { grip: 20, gripDepth: 4, gripSides: ["back", "left"], gripHeight: 9 });
    expect(kernel.isValid(stacked)).toBe(true);
    expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
    // At the back and on the left; the front and the right stay whole.
    expect(at(stacked, 0, 2, -12)).toBe(false);
    expect(at(stacked, -17, 2, 0)).toBe(false);
    expect(at(stacked, 0, 2, 12)).toBe(true);
    expect(at(stacked, 17, 2, 0)).toBe(true);
    // 9 mm tall at the outside, where the default stops at 3 + 4 + 1 = 8 mm.
    expect(at(stacked, 0, 8.5, -14.7)).toBe(false);
    expect(at(stacked, 0, 9.5, -14.7)).toBe(true);
    const above = kernel.translate(stacked, 0, 17, 0);
    expect(kernel.getVolume(kernel.common(stacked, above))).toBeLessThan(1e-6);
  });

  it("puts the grip higher up the side, a pocket with a level floor, closed off inside by a hump sloping at 45 degrees", () => {
    const { original, hollow } = made();
    const stacked = shellStackSolid(kernel, hollow, 3, 2, original, { grip: 20, gripDepth: 4, gripAt: 50 });
    expect(kernel.isValid(stacked)).toBe(true);
    expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
    // 8 mm tall, half way up the room for it (20 - 2 - 8 = 10 mm): from 5 to 13 mm.
    expect(at(stacked, 0, 7, 14.7)).toBe(false);
    expect(at(stacked, 0, 4, 13.5)).toBe(true);
    expect(at(stacked, 0, 13.5, 14.7)).toBe(true);
    // The bottom stays whole, and inside the hump closes the pocket off.
    expect(at(stacked, 0, 2, 12)).toBe(true);
    expect(at(stacked, 0, 9, 9.5)).toBe(true);
    expect(at(stacked, 0, 9, 5)).toBe(false);
  });

  it("makes a round box's foot hollow too, with no slab left over it", () => {
    const cylinder = yUp(kernel.makeCylinder(25, 20));
    const stacked = shellStackSolid(kernel, shellSolid(kernel, cylinder, 2, "top"), 3, 2, cylinder, { hollow: true });
    expect(kernel.isValid(stacked)).toBe(true);
    expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
    expect(at(stacked, 0, 1, 0)).toBe(true);
    for (const y of [3, 4.5, 5.5, 6.5, 8]) expect(at(stacked, 0, y, 0), `at ${y}`).toBe(false);
  });

  it("leaves no hair-thin level face behind, which the mesher would fill as a sheet across the box", () => {
    for (const style of [{ hollow: true }, {}]) {
      const cylinder = yUp(kernel.makeCylinder(35, 40));
      const stacked = shellStackSolid(kernel, shellSolid(kernel, cylinder, 2, "top"), 3, 2, cylinder, style);
      // Level faces only where they belong: the bottom, the floor and the rim; none of a few mm² where parts meet.
      const level = kernel.getSubShapes(stacked, "face")
        .map((face) => ({ box: kernel.getBoundingBox(face), area: kernel.getSurfaceArea(face) }))
        .filter(({ box }) => Math.abs(box.ymax - box.ymin) < 1e-6);
      expect(level.length).toBeGreaterThanOrEqual(3);
      expect(level.every(({ area }) => area > 100), JSON.stringify(level.map(({ box, area }) => [box.ymin, area]))).toBe(true);
    }
  });

  it("stacks a round box as well", () => {
    const cylinder = yUp(kernel.makeCylinder(25, 20));
    const stacked = shellStackSolid(kernel, shellSolid(kernel, cylinder, 2, "top"), 3, 2, cylinder);
    expect(kernel.isValid(stacked)).toBe(true);
    const above = kernel.translate(stacked, 0, 17, 0);
    expect(kernel.getVolume(kernel.common(stacked, above))).toBeLessThan(1e-6);
  });
  it("leaves the grip off a side too short for it instead of hanging on a box 4 mm across", () => {
    // A box 4.4 mm across (x) and 30 deep: the front leaves no half millimetre of grip between its 2 mm ends.
    const solid = yUp(kernel.makeBox(4.4, 30, 20));
    const original = kernel.translate(solid, -2.2, 0, 15);
    const hollow = shellSolid(kernel, original, 0.8, "top");
    const plain = shellStackSolid(kernel, hollow, 3, 0.8, original);
    const front = shellStackSolid(kernel, hollow, 3, 0.8, original, { grip: 20 });
    expect(kernel.isValid(front)).toBe(true);
    expect(kernel.getVolume(front)).toBeCloseTo(kernel.getVolume(plain), 3);
    // A side long enough keeps its grip, the short one is left out.
    const both = shellStackSolid(kernel, hollow, 3, 0.8, original, { grip: 20, gripSides: ["front", "right"] });
    expect(kernel.getSubShapes(both, "solid")).toHaveLength(1);
    expect(kernel.getVolume(both)).toBeLessThan(kernel.getVolume(plain) - 1);
  });
});
