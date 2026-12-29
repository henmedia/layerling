import * as THREE from "three";
import { cadBrepTransformForShape, cadTransformFromMatrix, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import { edgeTreatmentAppliedFrame } from "@/lib/edgeTreatmentHistory";
import { quaternionForShape, rotationFromQuaternion } from "@/lib/editorBooleans";
import { withRebasedPaint } from "@/lib/paintMesh";
import { carryShapePivot } from "@/lib/rotationPivot";
import { canonicalizeShape, mirrorSign, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const TURN_KEYS = ["rotation", "rotationX", "rotationZ"] as const;
const MIRROR_KEYS = ["mirrorX", "mirrorY", "mirrorZ"] as const;

const mirrorOf = (shape: WorkplaneShape) => new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));

/**
 * A body the kernel just made of `before`, turned and mirrored as that was: a fillet or chamfer bakes the turn into the
 * mesh, which then lies along the plate's axes. A linear rail has to know which way it runs. Nothing moves in the scene;
 * the mesh, the exact body, its edges and the parts of a group are only told along the body's own axes again.
 */
export function withTurnOf(baked: WorkplaneShape, before: WorkplaneShape): WorkplaneShape {
  const mesh = baked.importedMesh;
  const turned = TURN_KEYS.some((key) => Math.abs(before[key] ?? 0) > 1e-9) || MIRROR_KEYS.some((key) => before[key]);
  if (!mesh || !turned || TURN_KEYS.some((key) => baked[key]) || MIRROR_KEYS.some((key) => baked[key])) return baked;
  const pose = { ...Object.fromEntries(TURN_KEYS.map((key) => [key, before[key]])), ...Object.fromEntries(MIRROR_KEYS.map((key) => [key, before[key]])) } as Pick<WorkplaneShape, (typeof TURN_KEYS)[number] | (typeof MIRROR_KEYS)[number]>;
  const turn = quaternionForShape(before);
  const mirror = mirrorOf(before);
  // From the plate's axes to the body's own, round the middle of the baked box.
  const back = mirror.clone().multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn.clone().invert()));
  const half = baked.height / 2;
  const scale = [shapeWidth(baked) / mesh.baseWidth, baked.height / mesh.baseHeight, shapeDepth(baked) / mesh.baseDepth];
  const own = (points: readonly number[], [sx, sy, sz]: readonly number[]) => {
    const out = new Array<number>(points.length);
    const point = new THREE.Vector3();
    for (let index = 0; index + 2 < points.length; index += 3) {
      point.set(points[index] * sx, points[index + 1] * sy - half, points[index + 2] * sz).applyMatrix4(back);
      [out[index], out[index + 1], out[index + 2]] = [point.x, point.y, point.z];
    }
    return out;
  };
  const positions = own(mesh.positions, scale);
  const box = new THREE.Box3().setFromArray(positions);
  const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
  // The size it had, where that differs by no more than the way there and back takes.
  const as = (measured: number, was: number) => (Math.abs(measured - was) < 2e-3 ? was : Math.round(measured * 1e4) / 1e4);
  const [width, height, depth] = [as(size.x, shapeWidth(before)), as(size.y, before.height), as(size.z, shapeDepth(before))];
  const place = (points: number[]) => points.map((value, index) => (index % 3 === 0 ? value - middle.x : index % 3 === 1 ? value - middle.y + height / 2 : value - middle.z));
  const centre = middle.clone().applyMatrix4(mirror).applyQuaternion(turn).add(new THREE.Vector3(baked.x, (baked.elevation ?? 0) + half, baked.z));
  // A mirrored body's triangles run the other way round in its own axes.
  const flipped = back.determinant() < 0;
  const wound = (values: number[]) => {
    if (!flipped) return values;
    const out = values.slice();
    for (let index = 0; index + 8 < out.length; index += 9) for (let axis = 0; axis < 3; axis += 1) [out[index + 3 + axis], out[index + 6 + axis]] = [out[index + 6 + axis], out[index + 3 + axis]];
    return out;
  };
  const normals = mesh.normals?.length ? (() => {
    const direction = new THREE.Vector3();
    const out = new Array<number>(mesh.normals.length);
    for (let index = 0; index + 2 < out.length; index += 3) {
      direction.fromArray(mesh.normals, index).transformDirection(back);
      [out[index], out[index + 1], out[index + 2]] = [direction.x, direction.y, direction.z];
    }
    return wound(out);
  })() : undefined;
  const placed: WorkplaneShape = {
    ...baked, ...pose,
    x: centre.x, z: centre.z, elevation: centre.y - height / 2,
    width, depth, height, size: Math.max(width, depth),
    importedMesh: { ...mesh, positions: wound(place(positions)), ...(normals ? { normals } : {}), baseWidth: size.x, baseDepth: size.z, baseHeight: size.y },
    ...(baked.cadDisplayEdges ? { cadDisplayEdges: baked.cadDisplayEdges.map((edge) => ({ ...edge, points: place(own(edge.points, [1, 1, 1])) })) } : {}),
    ...(baked.groupedShapes ? {
      groupedBaseWidth: width, groupedBaseDepth: depth, groupedBaseHeight: height,
      groupedShapes: baked.groupedShapes.map((part) => {
        const at = new THREE.Vector3(part.x, (part.elevation ?? 0) + part.height / 2 - half, part.z).applyMatrix4(back).sub(middle);
        const own = mirror.clone().multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn.clone().invert().multiply(quaternionForShape(part)))).multiply(mirror);
        return {
          ...part, ...rotationFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(own)),
          ...Object.fromEntries(MIRROR_KEYS.map((key) => [key, Boolean(part[key]) !== Boolean(before[key]) || undefined])),
          x: at.x, z: at.z, elevation: at.y + height / 2 - part.height / 2,
        };
      }),
    } : {}),
  };
  if (baked.cadBrepFrame) {
    const frame = { x: placed.x, z: placed.z, elevation: placed.elevation ?? 0, width, depth, height };
    const world = cadTransformToMatrix(cadBrepTransformForShape(baked));
    const plain = cadTransformToMatrix(cadBrepTransformForShape({ ...placed, cadBrepFrame: frame }));
    placed.cadBrepFrame = { ...frame, sourceTransform: cadTransformFromMatrix(plain.invert().multiply(world)) };
  }
  const painted = baked.paint?.length ? withRebasedPaint(baked, placed) : placed;
  const kept = carryShapePivot(baked, painted);
  const last = kept.edgeTreatmentHistory?.at(-1);
  return canonicalizeShape(last ? { ...kept, edgeTreatmentHistory: [...kept.edgeTreatmentHistory!.slice(0, -1), { ...last, appliedFrame: edgeTreatmentAppliedFrame(kept) }] } : kept);
}
