import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { groupedShape, quaternionForShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { keptPartsForResize } from "@/lib/groupKeepParts";
import { groupedContentScale } from "@/lib/groupScale";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { ungroupAllLevels } from "@/lib/ungroupAllLevels";
import { canonicalizeShape, mirrorSign, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const ALL_ASSETS = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}, id = `s-${kind}`): WorkplaneShape {
  const asset = ALL_ASSETS.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 20, -10),
    id,
    x: 20,
    z: -10,
    elevation: 12,
    ...patch,
  });
}

function expectedChildWorldCenter(group: WorkplaneShape, index: number): THREE.Vector3 {
  const children = group.groupedShapes ?? [];
  const child = children[index];
  const [sx, sy, sz] = groupedContentScale(group, localGroupBounds(children));
  const groupCenter = new THREE.Vector3(group.x, (group.elevation ?? 0) + group.height / 2, group.z);
  const localCenter = new THREE.Vector3(
    child.x * sx * mirrorSign(group.mirrorX),
    (((child.elevation ?? 0) + child.height / 2) * sy - group.height / 2) * mirrorSign(group.mirrorY),
    child.z * sz * mirrorSign(group.mirrorZ),
  ).applyQuaternion(quaternionForShape(group));
  return groupCenter.clone().add(localCenter);
}

/** The lowest point of a box of this size with its middle at `centerY`, turned as the body is. */
function lowestPoint(body: WorkplaneShape, centerY: number, size: { width: number; height: number; depth: number }) {
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(body)).elements;
  return centerY - (Math.abs(turn[1]) * size.width + Math.abs(turn[5]) * size.height + Math.abs(turn[9]) * size.depth) / 2;
}

/** The part stands where the group drew it: its middle sideways, its lowest point in height. */
function expectStandsAsDrawn(part: WorkplaneShape, drawnCenter: THREE.Vector3, drawn: { width: number; height: number; depth: number }) {
  const size = { width: shapeWidth(part), height: part.height, depth: shapeDepth(part) };
  expect(Math.hypot(part.x - drawnCenter.x, part.z - drawnCenter.z)).toBeLessThan(0.01);
  expect(lowestPoint(part, (part.elevation ?? 0) + part.height / 2, size)).toBeCloseTo(lowestPoint(part, drawnCenter.y, drawn), 2);
}

describe("Audit gp48-13: restoreGroupedChildren keeps a part on what it stands on when its settings give another height", () => {
  const companion = makeShape("box", { x: -120, z: 30, elevation: 0, width: 12, depth: 12, height: 12 }, "comp");

  it.each([
    ["skadis joiner at 0.4x", () => makeShape("skadis", { skadisPart: "joiner" }), 0.4],
    ["skadis hook+snapLock at 0.4x", () => makeShape("skadis", { skadisPart: "hook", skadisSnapLock: true }), 0.4],
    ["skadis openGrid at 0.4x", () => makeShape("skadis", { skadisPart: "openGrid", width: 112, height: 112 }), 0.4],
    ["skadis board 50mm at 0.4x", () => makeShape("skadis", { skadisPart: "board", width: 50, height: 50, depth: 5 }), 0.4],
    ["gridfinity bin at 0.5x", () => makeShape("gridfinity"), 0.5],
    ["gridfinity bin at 2.5x", () => makeShape("gridfinity"), 2.5],
    ["gridfinity baseplate at 0.4x", () => makeShape("gridfinity", { gridfinityType: "baseplate" }), 0.4],
    ["gridfinity baseplate at 2.5x", () => makeShape("gridfinity", { gridfinityType: "baseplate" }), 2.5],
  ])("keeps the lowest point of %s (upright, rotated, and mirrored)", (_name, build, factor) => {
    const part = build();
    const base = groupedShape([part, companion])!;

    for (const pose of [
      {},
      { rotation: 90 },
      { rotationX: 90 },
      { rotation: 37, rotationX: 25, rotationZ: -18 },
      { mirrorX: true, mirrorY: true },
    ] as const) {
      const resized = canonicalizeShape({
        ...base,
        width: shapeWidth(base) * factor,
        depth: shapeDepth(base) * factor,
        height: base.height * factor,
        size: Math.max(shapeWidth(base) * factor, shapeDepth(base) * factor),
        ...pose,
      });
      const restored = restoreGroupedChildren(resized)[0];
      expectStandsAsDrawn(restored, expectedChildWorldCenter(resized, 0), { width: shapeWidth(part) * factor, height: part.height * factor, depth: shapeDepth(part) * factor });
    }
  });

  it("keeps the lowest point in nested groups, rotated children, and keepParts resize", () => {
    const joiner = makeShape("skadis", { skadisPart: "joiner", rotation: 37, rotationX: 25 });
    const inner = groupedShape([joiner, companion])!;
    const comp2 = makeShape("box", { x: 140, z: -40, elevation: 5, width: 12, depth: 12, height: 12 }, "comp2");
    const outer = groupedShape([inner, comp2])!;
    const shrunkOuter = canonicalizeShape({
      ...outer,
      width: shapeWidth(outer) * 0.4,
      depth: shapeDepth(outer) * 0.4,
      height: outer.height * 0.4,
      size: Math.max(shapeWidth(outer) * 0.4, shapeDepth(outer) * 0.4),
      rotation: 37,
    });
    const lvl1 = restoreGroupedChildren(shrunkOuter);
    const flat = ungroupAllLevels(shrunkOuter);
    expectStandsAsDrawn(flat[0], expectedChildWorldCenter(lvl1[0], 0), { width: shapeWidth(joiner) * 0.4, height: joiner.height * 0.4, depth: shapeDepth(joiner) * 0.4 });

    // keepParts: spanning skadis joiner shrunk below its minimum height
    const small = makeShape("box", { x: 0, z: 0, elevation: 10, width: 4, depth: 4, height: 4 }, "small");
    const uprightJoiner = makeShape("skadis", { skadisPart: "joiner", x: 0, z: 0, elevation: 10 });
    const kpGroup = groupedShape([uprightJoiner, small])!;
    const kpShrunk = canonicalizeShape({
      ...kpGroup,
      groupResize: "keepParts",
      width: shapeWidth(kpGroup) * 0.4,
      depth: shapeDepth(kpGroup) * 0.4,
      height: kpGroup.height * 0.4,
      size: Math.max(shapeWidth(kpGroup) * 0.4, shapeDepth(kpGroup) * 0.4),
    });
    const kept = keptPartsForResize(kpShrunk);
    expect(kept.parts[0].elevation ?? 0).toBeCloseTo(kpShrunk.elevation ?? 0, 2);
  });

  it("leaves unresized groups completely unchanged (control case)", () => {
    const gf = makeShape("gridfinity");
    const joiner = makeShape("skadis", { skadisPart: "joiner" });
    const group = groupedShape([gf, joiner])!;
    const [rGf, rJoiner] = restoreGroupedChildren(group);
    expect(rGf.elevation ?? 0).toBeCloseTo(gf.elevation ?? 0, 6);
    expect(rGf.height).toBeCloseTo(gf.height, 6);
    expect(rJoiner.elevation ?? 0).toBeCloseTo(joiner.elevation ?? 0, 6);
    expect(rJoiner.height).toBeCloseTo(joiner.height, 6);
  });
});
