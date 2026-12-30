import { describe, expect, it } from "vitest";
import {
  MAX_BOARD_FACTOR,
  sketchBoardSize,
  sketchFarthestReach,
  sketchGridDisplayStep,
  sketchMinZoom,
  sketchPointerReach,
  sketchReferenceExtents,
  type SketchReferenceBoardShape,
} from "@/lib/sketchBoard";
import { clampNudge } from "@/lib/sketchSelection";

const workplane = { width: 250, depth: 200 };
const point = (id: string, x: number, z: number) => ({ id, x, z });
const refShape = (overrides: Partial<SketchReferenceBoardShape> = {}): SketchReferenceBoardShape => ({
  id: "ref-1",
  x: 0,
  z: 0,
  width: 40,
  depth: 40,
  rotation: 0,
  ...overrides,
});

describe("the sketch plate grows with the sketch (#1177)", () => {
  it("stays the workplane while everything lies on it", () => {
    expect(sketchBoardSize(workplane, { points: [point("a", -100, 80), point("b", 100, -80)] }, 10)).toEqual(workplane);
  });

  it("grows in whole steps to hold a profile moved off the workplane, with room around it", () => {
    // A revolve profile far left of the axis, for a wide radius.
    const board = sketchBoardSize(workplane, { points: [point("a", -160, 10), point("b", -140, -30)] }, 10);
    expect(board.width / 2).toBeGreaterThanOrEqual(160 + 20);
    expect((board.width / 2) % 10).toBe(0);
    expect(board.depth).toBe(workplane.depth);
  });

  it("holds curve handles and turned pictures as well", () => {
    const board = sketchBoardSize(workplane, {
      points: [{ id: "a", x: 0, z: 0, handleOut: { x: 0, z: 150 } }],
      images: [{ id: "i", name: "", dataUrl: "", mimeType: "image/png", pixelWidth: 1, pixelHeight: 1, x: 120, z: 0, width: 40, depth: 30 }],
    }, 10);
    expect(board.depth / 2).toBeGreaterThanOrEqual(150);
    expect(board.width / 2).toBeGreaterThanOrEqual(120 + 25);
  });

  it("does not grow past ten workplanes for a stray far point", () => {
    expect(sketchBoardSize(workplane, { points: [point("a", 1e6, 0)] }, 10).width).toBe(workplane.width * MAX_BOARD_FACTOR);
  });

  it("lets the pointer reach a workplane past the plate, so a dragged profile is no longer pushed back", () => {
    const profile = { points: [point("a", -160, 0), point("b", -140, 0)] };
    const board = sketchBoardSize(workplane, profile, 10);
    const reach = sketchPointerReach(workplane, board);
    expect(reach.halfWidth).toBe(board.width / 2 + workplane.width / 2);
    // Moving the outside profile a little further left is taken as asked, not cut back to the workplane.
    expect(clampNudge(profile.points, -50, 0, reach.halfWidth, reach.halfDepth)).toEqual({ dx: -50, dz: 0 });
  });

  it("takes a typed position as far as the plate may grow", () => {
    const farthest = sketchFarthestReach(workplane);
    expect(clampNudge([point("a", -10, 0)], -290, 0, farthest.halfWidth, farthest.halfDepth)).toEqual({ dx: -290, dz: 0 });
  });

  it("always lets the largest plate fit on screen, even with nothing behind the sketch (#3223)", () => {
    expect(sketchMinZoom(workplane, workplane, 0.75)).toBeCloseTo(0.75 / MAX_BOARD_FACTOR, 9);
    expect(sketchMinZoom(workplane, { width: 500, depth: 200 }, 0.75)).toBeCloseTo(0.75 / MAX_BOARD_FACTOR, 9);
    expect(sketchMinZoom(workplane, { width: workplane.width * MAX_BOARD_FACTOR, depth: workplane.depth * MAX_BOARD_FACTOR }, 0.75)).toBeCloseTo(0.75 / MAX_BOARD_FACTOR, 9);
  });
});

describe("the sketch plate grows with visible reference bodies (#3223)", () => {
  it("grows to hold a large frame (780 x 950 mm) in whole steps with margin, and pointer reach covers its far end", () => {
    const extents = sketchReferenceExtents([refShape({ id: "frame", width: 780, depth: 950 })]);
    const board = sketchBoardSize(workplane, { points: [] }, 25, extents);
    // Half extents: 390 + 25 = 415 -> ceil to 25 = 425 (width 850); 475 + 25 = 500 (depth 1000).
    expect(board).toEqual({ width: 850, depth: 1000 });
    const reach = sketchPointerReach(workplane, board);
    expect(reach.halfWidth).toBeGreaterThanOrEqual(390);
    expect(reach.halfDepth).toBeGreaterThanOrEqual(475);
  });

  it("ignores hidden bodies and respects partsHidden while sketch points still hold the plate", () => {
    const large = refShape({ id: "big", width: 900, depth: 900 });
    const hidden = refShape({ id: "hid", width: 900, depth: 900, hidden: true });
    expect(sketchBoardSize(workplane, { points: [] }, 10, sketchReferenceExtents([hidden]))).toEqual(workplane);
    expect(sketchBoardSize(workplane, { points: [] }, 10, sketchReferenceExtents([large], { partsHidden: true }))).toEqual(workplane);
    // Sketch points keep holding the plate after bodies are hidden.
    const heldByPoints = sketchBoardSize(workplane, { points: [point("p", 400, 0)] }, 10, sketchReferenceExtents([large], { partsHidden: true }));
    expect(heldByPoints.width / 2).toBeGreaterThanOrEqual(420);
    expect(heldByPoints.depth).toBe(workplane.depth);
  });

  it("uses extents as drawn in the sketch plane for turned bodies, off-origin bodies, world footprints, slices and pictures", () => {
    // A 400 x 40 bar rotated 45 deg extends to ~155.56 mm on both axes.
    const turnedBar = refShape({ id: "bar", width: 400, depth: 40, rotation: 45 });
    const [barBox] = sketchReferenceExtents([turnedBar]);
    expect(barBox.maxX).toBeCloseTo(220 * Math.SQRT1_2, 6);
    expect(barBox.maxZ).toBeCloseTo(220 * Math.SQRT1_2, 6);
    const barBoard = sketchBoardSize(workplane, { points: [] }, 10, [barBox]);
    expect(barBoard.width / 2).toBeGreaterThanOrEqual(barBox.maxX + 20);
    expect(barBoard.depth / 2).toBeGreaterThanOrEqual(barBox.maxZ + 20);

    // A round body rotated 45 deg does not bloat to a square's diagonal.
    const round = refShape({ id: "cyl", width: 200, depth: 200, rotation: 45 });
    const [roundBox] = sketchReferenceExtents([round], { isRound: () => true });
    expect(roundBox.maxX).toBeCloseTo(100, 6);
    expect(roundBox.maxZ).toBeCloseTo(100, 6);

    // A world-space footprint is not rotated a second time; a local footprint is rotated around (x, z).
    const worldShape = refShape({ id: "group", x: 50, z: 0, width: 40, depth: 40, rotation: 90 });
    const [worldBox] = sketchReferenceExtents([worldShape], {
      footprintOf: () => ({ fillD: null, outlineD: "M 300 -10 L 320 10 Z", world: true }),
    });
    expect(worldBox).toEqual({ minX: 300, maxX: 320, minZ: -10, maxZ: 10 });

    const localMesh = refShape({ id: "mesh", x: 100, z: 0, width: 40, depth: 40, rotation: 90 });
    const [localBox] = sketchReferenceExtents([localMesh], {
      footprintOf: () => ({ fillD: null, outlineD: "M 200 0 L 200 0 Z", world: false }),
    });
    // Rotated -90 deg around (100, 0): (200, 0) -> (100, -100).
    expect(localBox.minX).toBeCloseTo(100, 6);
    expect(localBox.minZ).toBeCloseTo(-100, 6);

    // A slice (workplane on/through a face) and a projected picture both contribute their drawn extents.
    const sliced = refShape({ id: "sliced", width: 20, depth: 20 });
    const [sliceBox] = sketchReferenceExtents([sliced], { slices: { sliced: "M -420 10 L 30 350 Z" } });
    expect(sliceBox).toEqual({ minX: -420, maxX: 30, minZ: 10, maxZ: 350 });

    const picShape = refShape({
      id: "pic",
      width: 20,
      depth: 20,
      imagePlate: { dataUrl: "data:image/png;base64,AA==", pixelWidth: 10, pixelHeight: 10 },
    });
    const [picBox] = sketchReferenceExtents([picShape], {
      pictures: { pic: { transform: "matrix(1 0 0 1 300 -250)", width: 200, depth: 100 } },
    });
    expect(picBox).toEqual({ minX: 200, maxX: 400, minZ: -300, maxZ: -200 });
  });

  it("caps a body beyond ten workplanes and ignores non-finite values", () => {
    const huge = refShape({ id: "huge", width: 1e6, depth: 1e6 });
    const broken = refShape({ id: "nan", x: Number.NaN, z: Number.POSITIVE_INFINITY, width: 500, depth: 500 });
    const board = sketchBoardSize(workplane, { points: [] }, 10, sketchReferenceExtents([huge, broken]));
    expect(board).toEqual({ width: workplane.width * MAX_BOARD_FACTOR, depth: workplane.depth * MAX_BOARD_FACTOR });

    const onlyBroken = sketchBoardSize(workplane, { points: [] }, 10, sketchReferenceExtents([broken]));
    expect(onlyBroken).toEqual(workplane);
  });
});

describe("sketchGridDisplayStep leaves out dense minor lines when zoomed out (#3223)", () => {
  it("keeps minor lines in normal view and drops them when closer than a few pixels", () => {
    // Normal view: every line, also a 350 mm plate on a small screen (2 px a line).
    expect(sketchGridDisplayStep(1, 5, 0.25, 1, 0.75)).toBe(1);
    expect(sketchGridDisplayStep(1, 5, 0.5, 1, 0.75)).toBe(1);
    // Zoomed out: 1 mm is 0.8 px, the major lines stay.
    expect(sketchGridDisplayStep(1, 5, 1.25, 0.2, 0.75)).toBe(5);
    expect(sketchGridDisplayStep(1, 10, 1.25, 0.2, 0.75)).toBe(10);
    // Fully zoomed out the major lines would lie 1.25 px apart: only every second one stays.
    expect(sketchGridDisplayStep(1, 5, 4, 0.075, 0.75)).toBe(10);
  });
});
