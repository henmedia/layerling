import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { groupOpensAsDrawn, groupedShape, restoreGroupedChildren, restoreGroupedChildrenForEdges, splitBoreTube } from "@/lib/editorBooleans";
import { canonicalizeShape, cutsAsHoleInGroup, withHoleMode } from "@/lib/workplaneShapes";
import { roundSideCount } from "@/lib/roundSideCount";
import { createSkadisGeometry, normalizeSkadisRailDepth, skadisBoxSize } from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

function shape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "shape",
    name: "Shape",
    kind: "box",
    color: "#ff5a47",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

describe("round 34, 2.2: the bore of a profiled tube takes the tube's side count", () => {
  it("gives the bore the count of the tube's outer size when none is set", () => {
    const tube = shape({ id: "tube", kind: "tube", width: 200, depth: 200, size: 200, bevel: 10, tubeBoreHole: true, bentTubeProfile: "hexagon", bentTubeInnerProfile: "round" } as Partial<WorkplaneShape>);
    const [, bore] = splitBoreTube(tube);
    expect(bore?.hole).toBe(true);
    expect(bore?.sides).toBe(roundSideCount(undefined, tube.width, tube.depth!));
    // Not the count of the bore's own, smaller size.
    expect(bore?.sides).not.toBe(roundSideCount(undefined, bore!.width, bore!.depth!));
  });

  it("keeps a count set on the tube", () => {
    const tube = shape({ id: "tube", kind: "tube", width: 40, depth: 40, size: 40, bevel: 4, sides: 24, tubeBoreHole: true, bentTubeProfile: "square", bentTubeInnerProfile: "round" } as Partial<WorkplaneShape>);
    expect(splitBoreTube(tube)[1]?.sides).toBe(24);
  });
});

describe("round 34, 14: a resized group is opened only where its parts are what it is drawn as", () => {
  const box = shape({ id: "box", width: 30, depth: 30, size: 30, height: 10 });
  const turnedHole = shape({ id: "hole", hole: true, width: 20, depth: 20, size: 20, height: 10, rotation: 45 });
  const straightHole = shape({ id: "hole", hole: true, width: 10, depth: 10, size: 10, height: 10 });

  it("opens a group that was not resized, turned parts and all", () => {
    const group = groupedShape([box, turnedHole])!;
    expect(groupOpensAsDrawn(group)).toBe(true);
  });

  it("keeps whole a group stretched unevenly with a part turned off its axes", () => {
    const group = groupedShape([box, turnedHole])!;
    const stretched = { ...group, width: group.width * 2, size: group.width * 2 };
    expect(groupOpensAsDrawn(stretched)).toBe(false);
    // Stretched evenly, the turned part is not sheared.
    const even = { ...group, width: group.width * 2, depth: (group.depth ?? group.width) * 2, height: group.height * 2, size: group.width * 2 };
    expect(groupOpensAsDrawn(even)).toBe(true);
  });

  it("opens a stretched group whose parts lie along its axes, as before", () => {
    const group = groupedShape([box, straightHole])!;
    const stretched = { ...group, width: group.width * 2, size: group.width * 2 };
    expect(groupOpensAsDrawn(stretched)).toBe(true);
  });

  it("leaves such a group closed in the edge tool when it sits inside another", () => {
    const inner = groupedShape([box, turnedHole])!;
    const stretched = { ...inner, width: inner.width * 2, size: inner.width * 2 };
    const outer = groupedShape([stretched, shape({ id: "plate", x: 60, width: 20, depth: 20, height: 4 })])!;
    const parts = restoreGroupedChildrenForEdges(outer).map((part) => part.shape);
    // The stretched group goes as one body, not as its box and its square hole.
    expect(parts).toHaveLength(2);
    expect(parts.some((part) => part.groupedShapes?.length)).toBe(true);
  });
});

describe("round 34, 15: a tube whose bore cuts counts as a hole when its group is made a hole", () => {
  const box = shape({ id: "box", width: 40, depth: 40, size: 40, height: 10 });
  const tube = shape({ id: "tube", kind: "tube", width: 20, depth: 20, size: 20, height: 10, bevel: 4, tubeBoreHole: true });

  it("counts the tube as a hole of its group", () => {
    expect(cutsAsHoleInGroup(tube)).toBe(true);
    expect(cutsAsHoleInGroup(box)).toBe(false);
    expect(cutsAsHoleInGroup({ ...box, tubeBoreHole: true })).toBe(false);
  });

  it("keeps the box and the tube solid in a group set as a hole", () => {
    const group = groupedShape([box, tube])!;
    const asHole = withHoleMode(group, true);
    expect(asHole.hole).toBe(true);
    expect(asHole.groupedShapes!.every((child) => !child.hole)).toBe(true);
    // Back to a solid, nothing changed in the parts.
    expect(withHoleMode(asHole, false).groupedShapes!.every((child) => !child.hole)).toBe(true);
  });

  it("opens such a group with its parts as they are", () => {
    const group = { ...groupedShape([box, tube])!, hole: true };
    expect(restoreGroupedChildren(group).every((child) => !child.hole)).toBe(true);
  });

  it("still makes a group of plain solids all holes", () => {
    const group = groupedShape([box, { ...tube, tubeBoreHole: undefined }])!;
    expect(withHoleMode(group, true).groupedShapes!.every((child) => child.hole)).toBe(true);
  });
});

describe("round 34, 20: the Wall-System board and parts below their least size", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const board = (overrides: Partial<WorkplaneShape> = {}) => shape({ id: "board", kind: "skadis", skadisPart: "board", width: 100, height: 100, depth: 15, size: 100, skadisBoard: 5, ...overrides } as Partial<WorkplaneShape>);

  const depthBounds = (part: WorkplaneShape) => {
    const geometry = createSkadisGeometry(part);
    geometry.computeBoundingBox();
    return geometry.boundingBox!;
  };

  it("centres a board without screw holes on its middle", () => {
    const bounds = depthBounds(board({ skadisScrewHoles: false }));
    expect(bounds.min.z).toBeCloseTo(-bounds.max.z, 4);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(5, 4);
  });

  it("builds a board with screw holes as before", () => {
    const bounds = depthBounds(board());
    expect(bounds.min.z).toBeCloseTo(-7.5, 4);
    expect(bounds.max.z).toBeCloseTo(7.5, 4);
  });

  it("keeps the board's box to its least size, and its depth as given", () => {
    const small = canonicalizeShape(board({ height: 5, width: 10, skadisScrewHoles: false }));
    expect(small.height).toBe(30);
    expect(small.width).toBe(30);
    expect(small.depth).toBe(15);
    expect(skadisBoxSize(board({ height: 5 })).height).toBe(30);
  });

  it("holds a rail's depth to its range and leaves a large part as it is", () => {
    const rail = canonicalizeShape(shape({ id: "rail", kind: "skadis", skadisPart: "rail", width: 60, height: 20, depth: 80 } as Partial<WorkplaneShape>));
    expect(rail.depth).toBe(normalizeSkadisRailDepth(80));
    expect(rail.depth).toBeLessThan(80);
    const big = board({ width: 120, height: 80 });
    const same = canonicalizeShape(big);
    expect([same.width, same.height, same.depth]).toEqual([120, 80, 15]);
  });

  it("leaves the hook alone", () => {
    const hook = shape({ id: "hook", kind: "skadis", width: 10, height: 10, depth: 3 } as Partial<WorkplaneShape>);
    const kept = canonicalizeShape(hook);
    expect([kept.width, kept.height, kept.depth]).toEqual([10, 10, 3]);
  });
});
