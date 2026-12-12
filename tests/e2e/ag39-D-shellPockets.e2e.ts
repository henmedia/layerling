import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { cavityTurn, shellDividersSolid } from "@/lib/cadShellGrid";

const ROTATE_Z_TO_Y: number[] = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

describe("Antigravity round 39, point 21: walls by hand, shaped pockets and the stacking room", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function hollow(width: number, depth: number, height: number, wall = 2) {
    const box = kernel.makeBox(width, depth, height);
    const solid = kernel.transform(box, ROTATE_Z_TO_Y);
    kernel.release(box);
    const centred = kernel.translate(solid, -width / 2, 0, depth / 2);
    return { original: centred, shelled: shellSolid(kernel, centred, wall, "top") as ShapeHandle };
  }
  const solid = (shape: ShapeHandle, x: number, y: number, z: number) => kernel.containsPoint(shape, { x, y, z });
  // The inside is 96 x 76 from -48, -38, the floor 2 mm thick, the rim at 40.
  const square = [{ x: 20, z: 20 }, { x: 60, z: 20 }, { x: 60, z: 50 }, { x: 20, z: 50 }];

  it("keeps the pockets and scoops when every wall set by hand was cleared", () => {
    const { original, shelled } = hollow(100, 80, 40);
    const made = shellDividersSolid(kernel, original, shelled, { x: 0, z: 0, manual: true, walls: [], pockets: [{ points: square, depth: 10 }] }, null);
    expect(kernel.getSubShapes(made, "solid")).toHaveLength(1);
    expect(solid(made, -8, 35, -3)).toBe(false);
    expect(solid(made, 30, 35, 30)).toBe(true);
    const scooped = shellDividersSolid(kernel, original, shelled, { x: 0, z: 0, manual: true, walls: [], scoops: [{ x: 48, z: 38, side: "front" }] }, null);
    expect(kernel.isValid(scooped)).toBe(true);
  });

  it("cuts a pocket whose outline has a point twice", () => {
    const { original, shelled } = hollow(100, 80, 40);
    const twice = [{ x: 20, z: 20 }, { x: 60, z: 20 }, { x: 60, z: 20 }, { x: 60, z: 50 }, { x: 20, z: 50 }, { x: 20, z: 20 }];
    const made = shellDividersSolid(kernel, original, shelled, { x: 0, z: 0, pockets: [{ points: twice, depth: 10 }] }, null);
    expect(kernel.getSubShapes(made, "solid")).toHaveLength(1);
    expect(kernel.getVolume(made)).toBeCloseTo(100 * 80 * 40 - 40 * 30 * 10, -1);
  });

  it("leaves the room for the foot of the box above free of the filling", () => {
    const { original, shelled } = hollow(100, 80, 40);
    const stacked = shellDividersSolid(kernel, original, shelled, { x: 0, z: 0, pockets: [{ points: square, depth: 10 }] }, null, null, 5);
    expect(kernel.getSubShapes(stacked, "solid")).toHaveLength(1);
    // Beside the pocket: filled up to 35, open above, where the foot goes in.
    expect(solid(stacked, 30, 34, 30)).toBe(true);
    expect(solid(stacked, 30, 37, 30)).toBe(false);
    // The pocket is measured from the filling's top: 10 mm below 35.
    expect(solid(stacked, -8, 27, -3)).toBe(false);
    expect(solid(stacked, -8, 24, -3)).toBe(true);
  });
});

describe("Antigravity round 39, point 10 (not held): a box turned past 45 degrees keeps its own across and along", () => {
  it("reads the turn nearest to the body's own", () => {
    const rectangle = (angle: number) => [[-50, -20], [50, -20], [50, 20], [-50, 20]].map(([x, z]) => {
      const a = (angle * Math.PI) / 180;
      return { x: x * Math.cos(a) - z * Math.sin(a), z: x * Math.sin(a) + z * Math.cos(a) };
    });
    for (const angle of [30, 60, 120]) {
      // The editor counts a turn the other way round: a body turned by `angle` there has its outline turned by -angle here.
      const turn = (cavityTurn(rectangle(angle), -angle) * 180) / Math.PI;
      expect(Math.abs(((turn - angle) % 180 + 180) % 180)).toBeLessThan(0.5);
    }
  });
});
