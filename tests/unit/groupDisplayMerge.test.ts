import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { createShapeObject, flushGroupDisplayMerges, forgetGroupDisplayMeshes, shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { groupDisplayMergeable, groupShowsPartColors } from "@/lib/groupColors";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function solid(id: string, x: number, z: number, kind: string = "box", color = "#ff0000"): WorkplaneShape {
  return {
    id, name: id, kind, color, x, z, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0,
  } as unknown as WorkplaneShape;
}

function bounds(mesh: NonNullable<WorkplaneShape["importedMesh"]>) {
  const min = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const max = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let offset = 0; offset < mesh.positions.length; offset += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], mesh.positions[offset + axis]);
      max[axis] = Math.max(max[axis], mesh.positions[offset + axis]);
    }
  }
  return { min, max };
}

describe("display-only group merge", () => {
  it("keeps saved groups as original parts and builds derived geometry only for display", async () => {
    const result = await buildGroupedShapeFromSelection([solid("a", 0, 0), solid("b", 5, 5, "box", "#0000ff")], 100_000);
    expect(result.group).toBeTruthy();
    expect(result.group?.importedMesh).toBeUndefined();
    expect(result.group?.groupedShapes).toHaveLength(2);
    // A group made now starts in one colour; Multicolor brings the parts' colours back (#1029).
    expect(result.group?.multicolor).toBe(false);

    const mesh = buildGroupDisplayMesh(result.group!);
    expect(mesh).toBeTruthy();
    expect(mesh?.triangleCount).toBeGreaterThan(0);
  });

  it("keeps the same merged geometry when selection order is reversed", async () => {
    const cylinderFirst = await buildGroupedShapeFromSelection([
      solid("cylinder", 0, 0, "cylinder", "#ff8800"),
      solid("cube", 4, 0, "box", "#ff0000"),
    ], 100_000);
    const firstMesh = buildGroupDisplayMesh(cylinderFirst.group!);
    expect(firstMesh).toBeTruthy();

    const cubeFirst = await buildGroupedShapeFromSelection([
      solid("cube", 4, 0, "box", "#ff0000"),
      solid("cylinder", 0, 0, "cylinder", "#ff8800"),
    ], 100_000);
    const reverseMesh = buildGroupDisplayMesh(cubeFirst.group!);
    expect(reverseMesh).toBeTruthy();

    const firstBounds = bounds(firstMesh!);
    const reverseBounds = bounds(reverseMesh!);
    for (let axis = 0; axis < 3; axis += 1) {
      expect(reverseBounds.min[axis]).toBeCloseTo(firstBounds.min[axis], 3);
      expect(reverseBounds.max[axis]).toBeCloseTo(firstBounds.max[axis], 3);
    }
    // Equal bounds alone can hide different triangle splits at shared/coplanar faces. The canonical
    // operand order must produce the same triangle positions as well.
    expect(reverseMesh!.positions).toEqual(firstMesh!.positions);
  });

  it("merges a group with a group in it, so a box in the inner group draws no edge across the top it shares (Mike G)", async () => {
    const inner = await buildGroupedShapeFromSelection([solid("a", 0, 0), solid("b", 10, 0)], 100_000);
    const nested = await buildGroupedShapeFromSelection([inner.group!, solid("c", 20, 0)], 100_000);
    expect(groupDisplayMergeable(nested.group!)).toBe(true);
    expect(nested.group?.multicolor).toBe(false);
    const nestedMesh = buildGroupDisplayMesh(nested.group!);
    expect(nestedMesh).toBeTruthy();

    // The same three boxes in one plain group: the merged body is the same, with no seam left by the inner group.
    const flat = await buildGroupedShapeFromSelection([solid("a", 0, 0), solid("b", 10, 0), solid("c", 20, 0)], 100_000);
    const flatMesh = buildGroupDisplayMesh(flat.group!);
    expect(nestedMesh!.positions).toEqual(flatMesh!.positions);
    const span = bounds(nestedMesh!);
    expect(span.max[0] - span.min[0]).toBeCloseTo(30, 3);
  });

  it("still shows the parts of a group with a hole, a bundle or a hidden part inside a group in it", async () => {
    const withHole = await buildGroupedShapeFromSelection([solid("a", 0, 0), solid("b", 10, 0)], 100_000);
    const innerHole = { ...withHole.group!, groupedShapes: [withHole.group!.groupedShapes![0], { ...withHole.group!.groupedShapes![1], hole: true }] };
    const outer = { ...withHole.group!, id: "outer", groupedShapes: [innerHole, solid("c", 20, 0)] };
    expect(groupDisplayMergeable(outer)).toBe(false);
    const bundle = { ...outer, groupedShapes: [{ ...withHole.group!, groupOperation: "bundle" as const }, solid("c", 20, 0)] };
    expect(groupDisplayMergeable(bundle)).toBe(false);
    const hidden = { ...outer, groupedShapes: [{ ...withHole.group!, groupedShapes: [withHole.group!.groupedShapes![0], { ...withHole.group!.groupedShapes![1], hidden: true }] }, solid("c", 20, 0)] };
    expect(groupDisplayMergeable(hidden)).toBe(false);
  });

  it("shows the parts of a group with a group in it while Multicolor is on, which takes its colours from them (Antigravity, round 1)", async () => {
    const inner = await buildGroupedShapeFromSelection([solid("m1", 0, 0), solid("m2", 10, 0, "box", "#0000ff")], 100_000);
    const nested = await buildGroupedShapeFromSelection([inner.group!, solid("m3", 20, 0, "box", "#00ff00")], 100_000);
    expect(groupDisplayMergeable({ ...nested.group!, multicolor: true })).toBe(false);
    expect(groupDisplayMergeable({ ...nested.group!, multicolor: undefined })).toBe(false);
    expect(groupDisplayMergeable({ ...nested.group!, multicolor: false })).toBe(true);
  });

  it("keeps the parts of a resized group in it, whose parts' meshes it stretches (Antigravity, rounds 1 and 2)", async () => {
    const slanted = { ...solid("s1", 0, 0), rotation: 45 } as WorkplaneShape;
    const inner = (await buildGroupedShapeFromSelection([slanted, solid("s2", 20, 0)], 100_000)).group!;
    const stretched = { ...inner, width: (inner.width ?? 10) * 2, size: (inner.size ?? 10) * 2 };
    const outer = (await buildGroupedShapeFromSelection([stretched, solid("s3", 60, 0)], 100_000)).group!;
    expect(buildGroupDisplayMesh({ ...outer, multicolor: false })).toBeNull();

    const square = (await buildGroupedShapeFromSelection([solid("q1", 0, 0), solid("q2", 20, 0)], 100_000)).group!;
    const squareStretched = { ...square, width: (square.width ?? 10) * 2, size: (square.size ?? 10) * 2 };
    const squareOuter = (await buildGroupedShapeFromSelection([squareStretched, solid("q3", 60, 0)], 100_000)).group!;
    // Resized at all, a group stretches its parts' meshes, rounding and walls included: opened, they keep their measures (round 2).
    expect(buildGroupDisplayMesh({ ...squareOuter, multicolor: false })).toBeNull();
    const rounded = (await buildGroupedShapeFromSelection([solid("r1", 0, 0, "roundedBox"), solid("r2", 20, 0)], 100_000)).group!;
    const doubled = { ...rounded, width: (rounded.width ?? 10) * 2, size: (rounded.size ?? 10) * 2, depth: (rounded.depth ?? 10) * 2, height: rounded.height * 2 };
    const roundedOuter = (await buildGroupedShapeFromSelection([doubled, solid("r3", 80, 0)], 100_000)).group!;
    expect(buildGroupDisplayMesh({ ...roundedOuter, multicolor: false })).toBeNull();
    const kept = (await buildGroupedShapeFromSelection([rounded, solid("r4", 40, 0)], 100_000)).group!;
    expect(buildGroupDisplayMesh({ ...kept, multicolor: false })).toBeTruthy();
  });

  it("merges a group with a group in it once, not again when the inner group is merged too (Antigravity, round 1)", async () => {
    const contentOf = (object: THREE.Object3D) => object.children.find((child) => child.userData.groupedShapeContent);
    const inner = await buildGroupedShapeFromSelection([solid("o1", 0, 0), solid("o2", 10, 0)], 100_000);
    const outer = { ...(await buildGroupedShapeFromSelection([inner.group!, solid("o3", 20, 0)], 100_000)).group!, id: "once-outer" };
    expect(contentOf(createShapeObject(outer, false, undefined, false))).toBeTruthy();
    flushGroupDisplayMerges();
    expect(contentOf(createShapeObject(outer, false, undefined, false))).toBeFalsy();
  });

  it("leaves a group saved before in its parts' colours", async () => {
    const result = await buildGroupedShapeFromSelection([solid("a", 0, 0), solid("b", 5, 5, "box", "#0000ff")], 100_000);
    const saved = { ...result.group!, multicolor: undefined };
    expect(groupShowsPartColors(saved)).toBe(true);
  });

  it("draws the parts first and the merged body once the group rests", async () => {
    const result = await buildGroupedShapeFromSelection([solid("p", 0, 0), solid("q", 5, 5, "box", "#0000ff")], 100_000);
    const group = { ...result.group!, id: "resting-group" };
    const surfaceOf = (object: THREE.Object3D) => object.children.find((child) => child instanceof THREE.Mesh && child.userData.shapeSurface);
    const contentOf = (object: THREE.Object3D) => object.children.find((child) => child.userData.groupedShapeContent);

    const first = createShapeObject(group, false, undefined, false);
    expect(contentOf(first)).toBeTruthy();
    const before = shapeGeometrySignature(group);

    flushGroupDisplayMerges();
    expect(shapeGeometrySignature(group)).not.toBe(before);
    const merged = createShapeObject(group, false, undefined, false);
    expect(contentOf(merged)).toBeFalsy();
    expect(surfaceOf(merged)).toBeTruthy();

    // Stretched, it shows its parts again until it rests; moved, it keeps the merged body.
    const moved = { ...group, x: group.x + 30 };
    expect(contentOf(createShapeObject(moved, false, undefined, false))).toBeFalsy();
    const stretched = { ...group, width: (group.width ?? 10) * 2, groupedShapes: group.groupedShapes!.map((part) => ({ ...part, width: (part.width ?? 10) * 2 })) };
    expect(contentOf(createShapeObject(stretched, false, undefined, false))).toBeTruthy();
    flushGroupDisplayMerges();
    expect(contentOf(createShapeObject(stretched, false, undefined, false))).toBeFalsy();
  });

  it("lets go of the merged bodies of a design left for another, but keeps those of groups the new one has (Antigravity, 04.12.2026)", async () => {
    const contentOf = (object: THREE.Object3D) => object.children.find((child) => child.userData.groupedShapeContent);
    const made = async (id: string) => ({ ...(await buildGroupedShapeFromSelection([solid(`${id}-a`, 0, 0), solid(`${id}-b`, 5, 5)], 100_000)).group!, id });
    const left = await made("left-group");
    const kept = await made("kept-group");
    const waiting = await made("waiting-group");
    createShapeObject(left, false, undefined, false);
    createShapeObject(kept, false, undefined, false);
    flushGroupDisplayMerges();
    // A merge the new design asked for before it was loaded stays asked for.
    createShapeObject(waiting, false, undefined, false);
    forgetGroupDisplayMeshes([kept, waiting]);
    expect(contentOf(createShapeObject(kept, false, undefined, false))).toBeFalsy();
    expect(contentOf(createShapeObject(left, false, undefined, false))).toBeTruthy();
    flushGroupDisplayMerges();
    expect(contentOf(createShapeObject(waiting, false, undefined, false))).toBeFalsy();
  });

  it("works out the part colours before it shows the merged body with them", async () => {
    const result = await buildGroupedShapeFromSelection([solid("r", 0, 0), solid("s", 5, 5, "box", "#0000ff")], 100_000);
    const group = { ...result.group!, id: "coloured-group", multicolor: false };
    createShapeObject(group, false, undefined, false);
    flushGroupDisplayMerges();
    const coloured = { ...group, multicolor: true };
    const waiting = createShapeObject(coloured, false, undefined, false);
    expect(waiting.children.some((child) => child.userData.groupedShapeContent)).toBe(true);
    flushGroupDisplayMerges();
    const ready = createShapeObject(coloured, false, undefined, false);
    const surface = ready.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface));
    expect(surface?.geometry.getAttribute("color")).toBeTruthy();
  });
});
