import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { groupedShape, splitShapesByPlane, stretchShapeByPlane } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#2f9bd8",
    x: 6,
    z: -4,
    elevation: 2,
    size: 30,
    width: 30,
    depth: 20,
    height: 16,
    rotation: 20,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  });
}

function expectSameWorldPivot(actual: WorkplaneShape, expected: { x: number; y: number; z: number }) {
  const world = shapePivotWorld(actual);
  expect(world).not.toBeNull();
  expect(world!.x).toBeCloseTo(expected.x, 4);
  expect(world!.y).toBeCloseTo(expected.y, 4);
  expect(world!.z).toBeCloseTo(expected.z, 4);
}

describe("audit gp19-01: stretchShapeByPlane carries rotationPivot", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("keeps the world rotationPivot when stretching a shape longer", async () => {
    const targetPivot = { x: 22, y: 12, z: -1 };
    const base = makeBox();
    const withPivot = canonicalizeShape({ ...base, rotationPivot: shapePivotFromWorld(base, targetPivot) });
    const result = await stretchShapeByPlane(withPivot, { axis: "x", normal: [1, 0, 0], position: 6 }, 12);
    expect("error" in result ? result.error : null).toBeNull();
    const [stretched] = result.parts!;
    expect(stretched.id).toBe(withPivot.id);
    expectSameWorldPivot(stretched, targetPivot);
  });

  it("keeps the world rotationPivot when shortening a shape", async () => {
    const targetPivot = { x: -3, y: 10, z: 2 };
    const base = makeBox();
    const withPivot = canonicalizeShape({ ...base, rotationPivot: shapePivotFromWorld(base, targetPivot) });
    const result = await stretchShapeByPlane(withPivot, { axis: "x", normal: [1, 0, 0], position: 6 }, -6);
    expect("error" in result ? result.error : null).toBeNull();
    const [shortened] = result.parts!;
    expect(shortened.id).toBe(withPivot.id);
    expectSameWorldPivot(shortened, targetPivot);
  });

  it("does not add rotationPivot when stretching a shape without one", async () => {
    const plain = makeBox();
    const result = await stretchShapeByPlane(plain, { axis: "x", normal: [1, 0, 0], position: 6 }, 10);
    expect("error" in result ? result.error : null).toBeNull();
    const [stretched] = result.parts!;
    expect("rotationPivot" in stretched).toBe(false);
  });

  it("keeps a trimmed child's world rotationPivot in stretchGroupByParts", async () => {
    const leftRaw = makeBox({ id: "left", name: "Left", x: -10, z: 0, elevation: 0, width: 12, depth: 10, height: 10, size: 12, rotation: 0 });
    const leftPivot = { x: -14, y: 5, z: 2 };
    const left = canonicalizeShape({ ...leftRaw, rotationPivot: shapePivotFromWorld(leftRaw, leftPivot) });
    const right = makeBox({ id: "right", name: "Right", x: 10, z: 0, elevation: 0, width: 12, depth: 10, height: 10, size: 12, rotation: 0 });
    const group = groupedShape([left, right]);
    expect(group).not.toBeNull();
    const rebuilt: WorkplaneShape[] = [];
    // Cut band x in [-8, 2]: `left` (-16..-4) ends in the band so keeps `before` (-16..-8); `right` (4..16) shifts by -10.
    const outcome = await splitShapesByPlane(
      [group!],
      { axis: "x", normal: [1, 0, 0], position: -8 },
      () => true,
      undefined,
      undefined,
      -10,
      async (old, parts) => {
        rebuilt.push(...parts);
        return groupedShape(parts) ?? { ...old, groupedShapes: parts };
      },
    );
    expect(outcome.status).toBe("done");
    const trimmedLeft = rebuilt.find((part) => part.name === "Left");
    expect(trimmedLeft).toBeDefined();
    expectSameWorldPivot(trimmedLeft!, leftPivot);
  });

  it("keeps the group's world rotationPivot when stretchGroupByParts unwraps to a single part", async () => {
    const left = makeBox({ id: "left", name: "Left", x: -15, z: 0, elevation: 0, width: 10, depth: 10, height: 10, size: 10, rotation: 0 });
    const middle = makeBox({ id: "mid", name: "Middle", x: 5, z: 0, elevation: 0, width: 8, depth: 10, height: 10, size: 10, rotation: 0 });
    const rawGroup = groupedShape([left, middle])!;
    const groupPivot = { x: -12, y: 6, z: -2 };
    const group = canonicalizeShape({ ...rawGroup, rotationPivot: shapePivotFromWorld(rawGroup, groupPivot) });
    // Cut band x in [0, 10]: `middle` (1..9) lies wholly inside the band and is dropped, unwrapping to `left`.
    const outcome = await splitShapesByPlane(
      [group],
      { axis: "x", normal: [1, 0, 0], position: 0 },
      () => true,
      undefined,
      undefined,
      -10,
      async (old, parts) => groupedShape(parts) ?? { ...old, groupedShapes: parts },
    );
    expect(outcome.status).toBe("done");
    const single = outcome.replacements.get(group.id)?.[0];
    expect(single).toBeDefined();
    expect(single!.id).toBe(group.id);
    expectSameWorldPivot(single!, groupPivot);
  });
});
