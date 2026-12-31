import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { groupedShape, restoreGroupedChildren, restoreGroupedChildrenForEdges, rotationFromQuaternion } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape, withReadableAngles } from "@/lib/geometryRotation";
import { mirroredShapePatch } from "@/lib/mirrorPivot";
import { paintBodyMatrix } from "@/lib/paintMesh";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { edgeTreatmentAppliedFrame } from "@/lib/edgeTreatmentHistory";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp34-62: every turn has two sets of angles. Grouping and ungrouping a part turned by 120 degrees, or mirroring
 * it, wrote the odd set: X 180, 60, 180 stood in the fields instead of 120, and the body no longer counted as upright.
 */
const box = (id: string, rotation: number, x = 0) => canonicalizeShape({
  id, name: id, kind: "box", color: "#d11", x, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation,
} as WorkplaneShape);
const angles = (shape: WorkplaneShape) => [shape.rotationX ?? 0, shape.rotation, shape.rotationZ ?? 0];

describe("the angles of a part turned by more than a quarter", () => {
  for (const turn of [30, 90, 100.5, 120, 180, 225, 269.7, 315]) {
    it(`${turn} degrees stay upright when it is ungrouped or mirrored`, () => {
      const group = groupedShape([box("a", turn), box("b", 0, 40)])!;
      expect(angles(ungroupedParts(group)[0])).toEqual([0, turn, 0]);
      for (const axis of ["x", "z"] as const) {
        const [x, y, z] = angles(canonicalizeShape({ ...box("a", turn), ...mirroredShapePatch(box("a", turn), axis, 0) }));
        expect([x, z], axis).toEqual([0, 0]);
        expect(y, axis).toBeCloseTo((360 - turn) % 360, 6);
      }
      expect(angles(canonicalizeShape({ ...box("a", turn), ...mirroredShapePatch(box("a", turn), "y", 0) }))).toEqual([0, turn, 0]);
    });
  }

  it("describe the same turn as before, however the body lies", () => {
    for (const x of [0, 40, 90, 170, 180, 300]) for (const y of [0, 0.3, 60, 89.7, 120, 200, 270]) for (const z of [0, 45, 180, 333]) {
      const stored = { ...box("a", 0), rotationX: x, rotation: y, rotationZ: z };
      // The other set of the same turn, not one rounded anew: no hundredth is lost.
      expect(1 - Math.abs(quaternionForShape(withReadableAngles(stored)).dot(quaternionForShape(stored))), `${x}/${y}/${z}`).toBeLessThan(1e-14);
    }
    // Counted over it would lose 0.03 degrees, which count as straight.
    const nearly = { ...box("a", 0), rotationX: 179.97, rotation: 60, rotationZ: 180 };
    expect(withReadableAngles(nearly)).toBe(nearly);
    // Readable already: the same object, nothing rounded anew.
    const plain = { ...box("a", 0), rotationX: 25, rotation: 120, rotationZ: 0 };
    expect(withReadableAngles(plain)).toBe(plain);
  });

  it("are not touched where a saved group is built from its parts: a standing cylinder's seam stays where it was", () => {
    const [part] = restoreGroupedChildren(groupedShape([kinds.cylinder(120), box("b", 0, 40)])!);
    expect(angles(part)).toEqual([180, 60, 180]);
  });

  it("are written by a repeated duplicate, a part taken out, separated or in an opened group too", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const body = (start: string, end: string) => {
      const at = editor.indexOf(start);
      expect(at, start).toBeGreaterThan(0);
      return editor.slice(at, editor.indexOf(end, at));
    };
    expect(body("function applyShapeMoveDelta(", "\n}")).toContain("return withReadableAngles({ ...moved, ...rotationFromQuaternion(delta.rotationDelta.clone().multiply(quaternionForShape(moved))) });");
    expect(body("function separateShapeParts(", "\n}")).toContain("(clean.groupOperation === \"bundle\" ? separateBundleParts(clean) : restoreGroupedChildren(clean)).map(withReadableAngles)");
    expect(body("const openGroupForEditing = ", "\n  }, [")).toContain("restoreGroupedChildren(withoutWaitingPart(group.hidden ? { ...group, hidden: false } : group)).map(withReadableAngles)");
    const takeOut = body("const takePartOutOfGroup = ", "\n  }, [");
    expect(takeOut).toContain("restoreGroupedChildren(shown).map(withReadableAngles)");
  });
});

/*
 * Antigravity, round 1: the mesh of a standing round body leaves its yaw out, so with 120 instead of 180, 60, 180 its
 * facets turned (by up to 0.66 mm). Such a body keeps the angles it had; no other mesh may move by a hair either.
 */
const kinds: Record<string, (rotation: number) => WorkplaneShape> = {
  cylinder: (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", width: 20, depth: 20 } as WorkplaneShape),
  cone: (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cone", width: 20, depth: 20, topRadius: 3 } as WorkplaneShape),
  "cylinder of 8 sides": (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", width: 20, depth: 20, sides: 8 } as WorkplaneShape),
  "cylinder of 6 sides": (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", width: 20, depth: 20, sides: 6 } as WorkplaneShape),
  "large cylinder": (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", size: 300, width: 300, depth: 300 } as WorkplaneShape),
  "tapered cylinder": (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", width: 20, depth: 20, taperTopWidth: 10, taperTopDepth: 10 } as WorkplaneShape),
  "tipped cylinder": (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", width: 20, depth: 20, rotationX: 40 } as WorkplaneShape),
  "mirrored cylinder": (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "cylinder", width: 20, depth: 20, mirrorX: true } as WorkplaneShape),
  sphere: (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "sphere", width: 20, depth: 20, height: 20 } as WorkplaneShape),
  wedge: (rotation) => canonicalizeShape({ ...box("a", rotation), kind: "wedge" } as WorkplaneShape),
  box: (rotation) => box("a", rotation),
  "box tipped both ways": (rotation) => canonicalizeShape({ ...box("a", rotation), rotationX: 25, rotationZ: 310 } as WorkplaneShape),
  "box with a fillet": (rotation) => {
    const before = box("a", rotation);
    const { vertices, faces } = meshForShape({ ...box("a", 0), elevation: 0 });
    const treated = { ...before, kind: "mesh", importedMesh: { positions: faces.flatMap((face) => face.flatMap((index) => vertices[index])), baseWidth: 20, baseDepth: 10, baseHeight: 6, triangleCount: faces.length, sourceFormat: "json" }, cadBrep: "stored" } as WorkplaneShape;
    const feature = { id: "f", kind: "fillet", amount: 1, edgeCount: 1, edgeIds: [3] };
    return canonicalizeShape({ ...treated, edgeTreatments: [feature], edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature, before, appliedFrame: edgeTreatmentAppliedFrame(treated) }] } as unknown as WorkplaneShape);
  },
  group: (rotation) => canonicalizeShape({ ...groupedShape([box("c", 30), box("d", 0, 15)])!, id: "a", rotation } as WorkplaneShape),
};

/** The furthest a corner of the one mesh lies from the same corner of the other; the faces have to be the same too. */
function apart(old: WorkplaneShape, now: WorkplaneShape) {
  const [a, b] = [meshForShape(old), meshForShape(now)];
  expect(b.faces).toEqual(a.faces);
  expect(b.vertices).toHaveLength(a.vertices.length);
  return a.vertices.reduce((most, vertex, index) => Math.max(most, ...vertex.map((value, axis) => Math.abs(value - b.vertices[index][axis]))), 0);
}

function mirroredAsBefore(shape: WorkplaneShape, axis: "x" | "y" | "z") {
  const flip = () => new THREE.Matrix4().makeScale(axis === "x" ? -1 : 1, axis === "y" ? -1 : 1, axis === "z" ? -1 : 1);
  const turned = flip().multiply(new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(shape))).multiply(flip());
  return { ...mirroredShapePatch(shape, axis, 0), ...rotationFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(turned)) } as WorkplaneShape;
}

describe("the readable angles leave every mesh where it was", () => {
  for (const [name, make] of Object.entries(kinds)) for (const turn of [120, 269.7]) {
    it(`${name} at ${turn}: ungrouped, mirrored`, () => {
      const group = groupedShape([make(turn), box("b", 0, 40)])!;
      const [before, after] = [restoreGroupedChildren(group), ungroupedParts(group)];
      before.forEach((part, index) => expect(apart(part, after[index]), "ungrouped").toBeLessThan(1e-9));
      for (const axis of ["x", "y", "z"] as const) {
        expect(apart(mirroredAsBefore(make(turn), axis), mirroredShapePatch(make(turn), axis, 0) as WorkplaneShape), axis).toBeLessThan(1e-9);
      }
    });

    it(`${name} at ${turn}: grouped again after it was opened`, () => {
      const group = groupedShape([make(turn), box("b", 0, 12)])!;
      const [before, after] = [groupedShape(restoreGroupedChildren(group))!, groupedShape(ungroupedParts(group))!];
      expect(apart(before, after)).toBeLessThan(1e-9);
      // Its paint lies in the frame of the body: the group's own, and the one of each part.
      const frames = (shapes: WorkplaneShape[]) => shapes.flatMap((shape) => paintBodyMatrix(shape).toArray());
      const old = frames([before, ...restoreGroupedChildren(group)]);
      frames([after, ...ungroupedParts(group)]).forEach((value, index) => expect(Math.abs(value - old[index])).toBeLessThan(1e-9));
      // What the edge tool builds the group from: the same bodies in the same angles, so its edges keep their numbers.
      // Every field counts, a stored B-rep and edge history too, but for the ids, which each opening gives anew.
      const edgeParts = (from: WorkplaneShape) => JSON.parse(JSON.stringify(restoreGroupedChildrenForEdges(from), (key, value) => (
        key === "id" ? undefined : typeof value === "number" ? Math.round(value * 1e8) / 1e8 + 0 : value
      )));
      expect(edgeParts(after)).toEqual(edgeParts(before));
      if (name === "box with a fillet") expect(edgeParts(after)[0].shape).toMatchObject({ cadBrep: "stored", edgeTreatmentHistory: [{ feature: { edgeIds: [3] } }] });
    });
  }

  it("a standing round body keeps the angles it always got", () => {
    expect(angles(ungroupedParts(groupedShape([kinds.cylinder(120), box("b", 0, 40)])!)[0])).toEqual([180, 60, 180]);
    expect(angles(ungroupedParts(groupedShape([kinds.cone(120), box("b", 0, 40)])!)[0])).toEqual([180, 60, 180]);
    // One whose mesh keeps its yaw gets the readable set as every other body.
    expect(angles(ungroupedParts(groupedShape([kinds["cylinder of 6 sides"](120), box("b", 0, 40)])!)[0])).toEqual([0, 120, 0]);
    expect(angles(ungroupedParts(groupedShape([kinds["tapered cylinder"](120), box("b", 0, 40)])!)[0])).toEqual([0, 120, 0]);
  });
});
