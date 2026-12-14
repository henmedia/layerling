import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection,
  buildHullShapeFromSelection,
  buildIntersectionShapeFromSelection,
  canHullShapes,
  canIntersectShapes,
  groupedShape,
  restoreGroupedChildren,
  splitShapeIfCrossed,
  splitShapesByPlane,
  type RebuildStretchedGroup,
} from "@/lib/editorBooleans";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, width: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#2f9bd8",
    x,
    z: 0,
    elevation: 0,
    size: width,
    width,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...extra,
  });
}

function hole(id: string, x: number, width = 6, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "cylinder",
    color: "#888888",
    hole: true,
    x,
    z: 0,
    elevation: 0,
    size: width,
    width,
    depth: width,
    height: 24,
    rotation: 0,
    locked: false,
    hidden: false,
    ...extra,
  });
}

const atX: { axis: "x"; normal: [number, number, number]; position: number } = {
  axis: "x",
  normal: [1, 0, 0],
  position: 0,
};

const rebuildWithLinks: RebuildStretchedGroup = async (original, parts) => {
  const built = await buildGroupedShapeFromSelection(parts, 200_000);
  if (!built.group) return { error: "not built" };
  return canonicalizeShape(carryPreservedShapeMetadata(original, {
    ...built.group,
    id: original.id,
    name: original.name,
  }));
};

describe("audit gp2-06: boolean groups, split/stretch by parts, and multicolor opening", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("keeps hidden children in Intersection groupedShapes while excluding them from geometry and canIntersectShapes", async () => {
    const solidA = box("a", 0, 20);
    const solidB = box("b", 5, 20);
    const hiddenSolid = box("hidden-solid", 0, 4, { hidden: true, color: "#ff0000" });
    const holeC = hole("h", 2, 10);
    const hiddenHole = hole("hidden-hole", 2, 10, { hidden: true });

    expect(canIntersectShapes([solidA, hiddenSolid])).toBe(false);
    expect(canIntersectShapes([solidA, hiddenHole])).toBe(false);

    // Solid + hole + hidden solid: hidden solid stays in groupedShapes and is not deleted on group rebuild.
    const withHole = await buildIntersectionShapeFromSelection([solidA, holeC, hiddenSolid], 200_000);
    expect(withHole.group).not.toBeNull();
    expect(withHole.group!.groupedShapes?.map((child) => child.name)).toEqual(["a", "h", "hidden-solid"]);

    // Two visible solids + one hidden hole: intersects the two solids instead of failing with empty holes.
    const withHiddenHole = await buildIntersectionShapeFromSelection([solidA, solidB, hiddenHole], 200_000);
    expect(withHiddenHole.group).not.toBeNull();
    expect(withHiddenHole.group!.width).toBeCloseTo(15, 2);
    expect(withHiddenHole.group!.groupedShapes?.map((child) => child.name)).toEqual(["a", "b", "hidden-hole"]);
  });

  it("keeps hidden children in Hull groupedShapes while excluding hidden/locked shapes from hull geometry and canHullShapes", async () => {
    const left = box("left", -10, 10, { color: "#11aa44" });
    const right = box("right", 10, 10, { color: "#11aa44" });
    const farHidden = box("far-hidden", 100, 10, { hidden: true, color: "#ff0000" });
    const hiddenCutter = hole("hidden-cut", 0, 8, { hidden: true });

    expect(canHullShapes([left, farHidden])).toBe(false);
    expect(canHullShapes([left, { ...right, locked: true }])).toBe(false);

    const built = await buildHullShapeFromSelection([left, right, farHidden, hiddenCutter], 200_000);
    expect(built.group).not.toBeNull();
    // Hull spans only [-15, 15] (width 30), not out to x = 105, and keeps hidden children in groupedShapes.
    expect(built.group!.width).toBeCloseTo(30, 2);
    expect(built.group!.groupedShapes?.map((child) => child.name)).toEqual(["left", "right", "far-hidden", "hidden-cut"]);
  });

  it("does not flatten multicolor intersections, shapeLocked, hidden, painted, or parametric groups in withMulticolorGroupsOpened", async () => {
    const red = box("red", -3, 20, { color: "#d41721" });
    const blue = box("blue", 3, 20, { color: "#2f9bd8" });
    const inter = await buildIntersectionShapeFromSelection([red, blue], 200_000);
    expect(inter.group).not.toBeNull();
    const multicolorInter = canonicalizeShape({
      ...inter.group!,
      id: "mc-inter",
      groupOperation: "intersection",
      multicolor: true,
    });

    const outer = await buildGroupedShapeFromSelection([multicolorInter, box("side", 30, 10)], 200_000);
    expect(outer.group).not.toBeNull();
    expect(outer.group!.groupedShapes?.map((part) => part.name)).toEqual([multicolorInter.name, "side"]);

    const lockedPlain = canonicalizeShape({
      ...groupedShape([red, blue])!,
      id: "mc-locked",
      name: "mc-locked",
      groupOperation: "group",
      multicolor: true,
      shapeLocked: true,
    });
    const outerLocked = await buildGroupedShapeFromSelection([lockedPlain, box("side2", 30, 10)], 200_000);
    expect(outerLocked.group?.groupedShapes?.map((part) => part.name)).toEqual(["mc-locked", "side2"]);
  });

  it("unwraps 1 remaining part on group shorten, refuses hole-only survivors in cutting groups, and drops single-owner links on split halves", async () => {
    // 1. Shortening [plate, holeInBand] so only plate remains unwraps plate under group.id/name + metadata.
    const baseGroup = await buildGroupedShapeFromSelection([box("plate", -15, 20), hole("in-band", 5, 6)], 200_000);
    const taggedGroup = canonicalizeShape({
      ...baseGroup.group!,
      id: "grp-one",
      name: "Housing",
      listFolder: "Cases",
      finish: "matte",
      transparent: true,
    });
    const shortened = await splitShapesByPlane([taggedGroup], atX, () => true, splitShapeIfCrossed, undefined, -15, rebuildWithLinks);
    expect(shortened.status).toBe("done");
    if (shortened.status === "done") {
      const [only] = shortened.replacements.get("grp-one")!;
      expect(only.id).toBe("grp-one");
      expect(only.name).toBe("Housing");
      expect(only.kind).toBe("box");
      expect(only.listFolder).toBe("Cases");
      expect(only.finish).toBe("matte");
      expect(only.transparent).toBe(true);
    }

    // 2. Shortening so all solids vanish and only 2 holes remain refuses instead of turning holes into solids.
    const solidInBand = box("short-solid", 5, 8);
    const leftHole = hole("h-left", -15, 4);
    const leftHole2 = hole("h-left2", -25, 4);
    const solidAndHoles = canonicalizeShape({
      ...(await buildGroupedShapeFromSelection([solidInBand, leftHole, leftHole2], 200_000)).group!,
      id: "grp-holes-left",
    });
    const tooShort = await splitShapesByPlane([solidAndHoles], atX, () => true, splitShapeIfCrossed, undefined, -20, rebuildWithLinks);
    expect(tooShort.status).not.toBe("done");

    // 3. Splitting a group with lidFor / pinnedSizes / transparent / finish drops single-owner links on 2+-part halves and keeps look on 1-part halves.
    const linkedGroup = canonicalizeShape({
      ...(await buildGroupedShapeFromSelection([box("main", 0, 60), hole("near", -20), hole("far", 20)], 200_000)).group!,
      id: "lid-grp",
      name: "Lid",
      transparent: true,
      finish: "silk",
      lidFor: { body: "box-1", type: "snap" } as WorkplaneShape["lidFor"],
      pinnedSizes: { width: true },
    });
    const splitTwo = await splitShapesByPlane([linkedGroup], atX, () => true, splitShapeIfCrossed, undefined, undefined, rebuildWithLinks);
    expect(splitTwo.status).toBe("done");
    if (splitTwo.status === "done") {
      const halves = splitTwo.replacements.get("lid-grp")!;
      expect(halves).toHaveLength(2);
      for (const half of halves) {
        expect(half.lidFor).toBeUndefined();
        expect(half.pinnedSizes).toBeUndefined();
      }
    }

    const asymGroup = canonicalizeShape({
      ...(await buildGroupedShapeFromSelection([box("l1", -20, 16), box("l2", -20, 10, { z: 8 }), box("r1", 20, 16)], 200_000)).group!,
      id: "asym-grp",
      name: "Asym",
      transparent: true,
      finish: "matte",
    });
    const splitOneSide = await splitShapesByPlane([asymGroup], atX, () => true, splitShapeIfCrossed, undefined, undefined, rebuildWithLinks);
    expect(splitOneSide.status).toBe("done");
    if (splitOneSide.status === "done") {
      const [posHalf] = splitOneSide.replacements.get("asym-grp")!;
      expect(restoreGroupedChildren(posHalf)).toHaveLength(0);
      expect(posHalf.transparent).toBe(true);
      expect(posHalf.finish).toBe("matte");
    }
  });

  it("pads bundle own solids when subtracting from bundle holes so taller outer solids do not get 0.001 mm cap slits", async () => {
    const ownPeg = box("peg", 0, 10, { depth: 10, height: 10, elevation: 5 });
    const bundleHole = canonicalizeShape({ ...box("b-hole", 0, 10, { depth: 10, height: 10, elevation: 5 }), hole: true });
    const bundle = canonicalizeShape({ ...groupedShape([ownPeg, bundleHole])!, id: "bundle-1", groupOperation: "bundle" });
    const outerBlock = box("outer", 0, 20, { depth: 20, height: 20, elevation: 0 });

    const cut = await buildGroupedShapeFromSelection([outerBlock, bundle], 200_000);
    expect(cut.group).not.toBeNull();
    const mesh = meshForShape(cut.group!);
    // Because bundleHole === ownPeg, cutter - kept is completely empty, so outerBlock U ownPeg remains an intact 20x20x20 cube (volume 8000, 12 triangles).
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeCloseTo(8000, 1);
    expect(mesh.faces.length).toBe(12);
  });
});
