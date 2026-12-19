import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { stretchedPrism } from "@/lib/cadStretchPrism";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { shellOpeningFacesBySide } from "@/lib/cadShell";

// Discussion #2591: a group's letters stretched along their height must keep a flat top to leave open.
describe("a prism stretched along its height, with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  // A letter-like prism: a slab with a hole, 4 tall, standing on y = 0.
  const letter = () => kernel.cut(
    kernel.makeBoxFromCorners({ x: -10, y: 0, z: -10 }, { x: 10, y: 4, z: 10 }),
    kernel.makeBoxFromCorners({ x: -4, y: -1, z: -4 }, { x: 4, y: 5, z: 4 }),
  );
  const stretch = (factor: number, tx = 0, ty = 0, tz = 0) => [1, 0, 0, tx, 0, factor, 0, ty, 0, 0, 1, tz];

  it("keeps the foot's flat faces: the stretched letter has a plane top, the general transform has not", () => {
    const solid = letter();
    const transform = stretch(12.7, 5, 0, -3);
    const exact = stretchedPrism(kernel, solid, transform);
    expect(exact).not.toBeNull();
    const box = kernel.getBoundingBox(exact!, false);
    expect(box.ymin).toBeCloseTo(0, 4);
    expect(box.ymax).toBeCloseTo(4 * 12.7, 4);
    expect(box.xmin).toBeCloseTo(-10 + 5, 4);
    expect(box.zmax).toBeCloseTo(10 - 3, 4);
    expect(kernel.isValid(exact!)).toBe(true);
    expect(kernel.getVolume(exact!)).toBeCloseTo(kernel.getVolume(solid) * 12.7, 2);
    const faces = kernel.getSubShapes(exact!, "face");
    const top = shellOpeningFacesBySide(kernel, exact!, faces, ["top"]);
    expect(top.get("top")?.length).toBe(1);
    expect(kernel.surfaceType(top.get("top")![0])).toBe("plane");
    // What it was before: the scaled body's planes are splines, not analytic planes.
    const general = applyCadTransform(kernel, solid, transform);
    const generalFaces = kernel.getSubShapes(general, "face");
    expect(generalFaces.filter((face) => kernel.surfaceType(face) === "plane")).toHaveLength(0);
  });

  it("follows the stretch's lift when the body does not stand on y = 0", () => {
    const solid = kernel.translate(letter(), 0, 7, 0);
    const exact = stretchedPrism(kernel, solid, stretch(2, 0, 1, 0));
    const box = kernel.getBoundingBox(exact!, false);
    expect(box.ymin).toBeCloseTo(2 * 7 + 1, 4);
    expect(box.ymax).toBeCloseTo(2 * 11 + 1, 4);
  });

  it("leaves what is not a plain prism, and any stretch that is not along the height alone, to the general transform", () => {
    // A hole through the side walls: more than a foot's area times a height is missing.
    const crossed = kernel.cut(letter(), kernel.translate(kernel.makeCylinder(1, 30), 0, 2, -15));
    expect(stretchedPrism(kernel, crossed, stretch(2))).toBeNull();
    // Shapes whose volume is near a prism's but which are not one (Antigravity round 1): a small blind hole in the top,
    // a step, two solids at different heights.
    const slab = () => kernel.makeBoxFromCorners({ x: 0, y: 0, z: 0 }, { x: 100, y: 10, z: 100 });
    const pocketed = kernel.cut(slab(), kernel.translate(kernel.makeCylinder(1, 1), 50, 9, 50));
    const stepped = kernel.fuse(
      kernel.makeBoxFromCorners({ x: 0, y: 0, z: 0 }, { x: 10, y: 2, z: 10 }),
      kernel.makeBoxFromCorners({ x: 5, y: 2, z: 0 }, { x: 15, y: 4, z: 10 }),
    );
    const twoHeights = kernel.fuseAll([
      kernel.makeBoxFromCorners({ x: 0, y: 0, z: 0 }, { x: 10, y: 4, z: 10 }),
      kernel.makeBoxFromCorners({ x: 20, y: 4, z: 0 }, { x: 30, y: 8, z: 10 }),
    ]);
    [pocketed, stepped, twoHeights].forEach((body) => expect(stretchedPrism(kernel, body, stretch(2))).toBeNull());
    // A bowed loft through three equal squares: the foot, top and volume of a box, but its walls bow away from vertical.
    const squareWire = (x: number, y: number) => kernel.makeWire([
      kernel.makeLineEdge({ x, y, z: 0 }, { x: x + 10, y, z: 0 }),
      kernel.makeLineEdge({ x: x + 10, y, z: 0 }, { x: x + 10, y, z: 10 }),
      kernel.makeLineEdge({ x: x + 10, y, z: 10 }, { x, y, z: 10 }),
      kernel.makeLineEdge({ x, y, z: 10 }, { x, y, z: 0 }),
    ]);
    const bowed = kernel.loft([squareWire(0, 0), squareWire(5, 5), squareWire(0, 10)], true, false);
    expect(stretchedPrism(kernel, bowed, stretch(2))).toBeNull();
    // A twisted ellipse: centrally symmetric, so its wall is vertical at its centre and at the point nearest to it.
    const ellipseAt = (angle: number, y: number) => kernel.makeWire([kernel.rotate(
      kernel.makeEllipseEdge({ x: 0, y, z: 0 }, { x: 0, y: 1, z: 0 }, 10, 5),
      { point: { x: 0, y, z: 0 }, direction: { x: 0, y: 1, z: 0 } },
      angle,
    )]);
    const twisted = kernel.loft([0, 1, 2, 3, 4].map((i) => ellipseAt((i * Math.PI) / 8, i * 2.5)), true, false);
    expect(stretchedPrism(kernel, twisted, stretch(2))).toBeNull();
    const solid = letter();
    expect(stretchedPrism(kernel, solid, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0])).toBeNull();
    expect(stretchedPrism(kernel, solid, stretch(1))).toBeNull();
    expect(stretchedPrism(kernel, solid, undefined)).toBeNull();
  });
});
