import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { heightPatchesKeepingCenter, patchKeepingFaceAcrossHeight, patchKeepingWorldCenter, resizeShapeAlongFrameNormal } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { cadModifierPrimitiveForBakedShape, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import type { WorkplaneShape } from "@/types/layerling";

/** A box's mesh that keeps its exact box as a frame, as after baking a turn. */
function bakedBox(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const geometry = new THREE.BoxGeometry(40, 20, 30).toNonIndexed().translate(0, 10, 0);
  return {
    id: "b1", name: "Box", kind: "mesh", color: "#ff8800", x: 12, z: -7, elevation: 20, size: 40, width: 40, depth: 30, height: 20, rotation: 0, rotationX: 0, rotationZ: 0,
    importedMesh: { positions: Array.from(geometry.getAttribute("position").array), baseWidth: 40, baseDepth: 30, baseHeight: 20, triangleCount: 12, sourceFormat: "json" },
    cadPrimitiveFrame: { kind: "box", width: 40, depth: 30, height: 20, frame: { x: 5, z: 3, elevation: 2, width: 40, depth: 30, height: 20, sourceTransform: [1, 0, 0, 5, 0, 1, 0, 2, 0, 0, 1, 3] } },
    ...extra,
  } as unknown as WorkplaneShape;
}

/** The bounds of the mesh and of the exact box, both in the world. */
function both(body: WorkplaneShape) {
  const mesh = new THREE.Box3();
  const turn = quaternionForShape(body);
  const p = body.importedMesh!.positions;
  const scale = new THREE.Vector3(body.width! / body.importedMesh!.baseWidth!, body.height / body.importedMesh!.baseHeight!, body.depth! / body.importedMesh!.baseDepth!);
  for (let i = 0; i < p.length; i += 3) mesh.expandByPoint(new THREE.Vector3(p[i], p[i + 1], p[i + 2]).multiply(scale).sub(new THREE.Vector3(0, body.height / 2, 0)).applyQuaternion(turn).add(shapeCenter(body)));
  const primitive = cadModifierPrimitiveForBakedShape(body)!;
  const exact = new THREE.Box3();
  const matrix = cadTransformToMatrix(primitive.transform);
  for (const x of [-0.5, 0.5]) for (const y of [0, 1]) for (const z of [-0.5, 0.5]) exact.expandByPoint(new THREE.Vector3(x * primitive.width, y * primitive.height, z * primitive.depth).applyMatrix4(matrix));
  return { mesh, exact };
}

describe("the exact box kept with a mesh", () => {
  it.each([["upright", {}], ["tilted", { rotationX: 35 }], ["tilted twice", { rotationX: 25, rotationZ: 40, rotation: 15 }]] as const)("goes along when the height is set round the middle, %s", (_, turn) => {
    const body = bakedBox(turn);
    const frame = selectionFrameForShapes([body], [body.id])!;
    const item = { id: body.id, startShape: body, startCenter: shapeCenter(body), startQuaternion: quaternionForShape(body) };
    const patch = resizeShapeAlongFrameNormal(body, frame, frame.height + 14, false);
    const level = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } } as never;
    const worldFrame = selectionFrameForShapes([body], [body.id], level)!;
    const worldPatch = resizeShapeAlongFrameNormal(body, worldFrame, worldFrame.height + 14, false);
    const results: Record<string, WorkplaneShape> = {
      start: body,
      dragged: { ...body, ...patch },
      centred: { ...body, ...heightPatchesKeepingCenter([item], frame, [{ id: body.id, patch }])[0].patch },
      centredOnPlate: { ...body, ...heightPatchesKeepingCenter([item], worldFrame, [{ id: body.id, patch: worldPatch }], level)[0].patch },
      typed: { ...body, ...patchKeepingFaceAcrossHeight(body, worldPatch, "bottom", level) },
      altEnter: { ...body, ...patchKeepingWorldCenter(body, worldPatch) },
    };
    for (const [name, result] of Object.entries(results)) {
      const { mesh, exact } = both(result);
      expect(exact.min.distanceTo(mesh.min), name).toBeLessThan(5e-3);
      expect(exact.max.distanceTo(mesh.max), name).toBeLessThan(5e-3);
    }
    expect(shapeCenter(results.centredOnPlate).distanceTo(shapeCenter(results.dragged))).toBeGreaterThan(1);
    expect(Boolean(results.centredOnPlate.cadPrimitiveFrame)).toBe(true);
  });
});
