import * as THREE from "three";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshAabb } from "@/lib/editorMeshCore";
import { extrudedBrick } from "@/lib/editorLooseBricks";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { buildGroupedShapeOffThread, ruinedBricksOffThread, wholeOnThePage } from "@/lib/geometryWorker";
import { quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import type { RuinBrick, RuinCut, RuinResult, RuinSettings } from "@/lib/brickRuin";
import { createLocalId } from "@/lib/localIds";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { LOOSE_BRICK_NAME, LOOSE_PLASTER_NAME } from "@/lib/surfaceTextureLooseBricks";
import { surfaceTextureInput, surfaceTextureInputAsync } from "@/lib/surfaceTextureShape";
import { canonicalizeShape, isNonSolidShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Vec3 = [number, number, number];

/** Why a wall cannot be broken off at all (Discussion #3107). */
export const RUIN_PLASTER_MESSAGE = "Bricks with plaster over them cannot be broken off yet: take the plaster off first";
export const RUIN_MISS_MESSAGE = "The shape covers no bricks: move it over the part that has fallen";
export const RUIN_NOTHING_LEFT_MESSAGE = "Nothing would be left of the wall";

const isBrick = (part: WorkplaneShape) => part.name === LOOSE_BRICK_NAME && !part.hole;
const isWallCandidate = (part: WorkplaneShape) => !isBrick(part) && !part.hole && !isNonSolidShape(part) && !part.hidden && part.name !== LOOSE_PLASTER_NAME;

/** Whether this is a body with loose bricks on it: a solid bundle that has bricks and a solid wall part. */
export function hasLooseBricks(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && !shape.hole && shape.groupOperation === "bundle" && shape.groupedShapes?.some(isBrick) && shape.groupedShapes.some(isWallCandidate));
}

/** Which of two bodies breaks and which one shows where: the one with loose bricks, and the other solid. Null when it is not one of each. */
export function ruinPair(shapes: readonly WorkplaneShape[]): { house: WorkplaneShape; shape: WorkplaneShape } | null {
  if (shapes.length !== 2 || hasLooseBricks(shapes[0]) === hasLooseBricks(shapes[1])) return null;
  const [house, shape] = hasLooseBricks(shapes[0]) ? shapes : [shapes[1], shapes[0]];
  return shape.groupOperation === "bundle" || isNonSolidShape(shape) ? null : { house, shape };
}

/**
 * Whether the selection still belongs to the open Punch or Ruin panel: Punch keeps both bodies selected, while Ruin
 * lets the person pick the covering shape (or the house) on its own so it can be moved, turned or resized.
 */
export function punchSelectionStillMatches(selectedIds: readonly string[], punchId: string, targetId: string, ruin: boolean): boolean {
  if (selectedIds.length === 2) return selectedIds.includes(punchId) && selectedIds.includes(targetId);
  return ruin && selectedIds.length === 1 && (selectedIds[0] === punchId || selectedIds[0] === targetId);
}

/** Whether the open Ruin panel's two bodies still form a valid house-and-cover pair (e.g. after Undo or an inspector edit). */
export function ruinTargetsStillValid(shapes: readonly WorkplaneShape[], punchId: string, targetId: string): boolean {
  const punch = shapes.find((shape) => shape.id === punchId);
  const target = shapes.find((shape) => shape.id === targetId);
  if (!punch || !target) return false;
  const pair = ruinPair([target, punch]);
  return pair?.house.id === targetId && pair.shape.id === punchId;
}

/** A brick as looseBricksBundle laid it, a box or its outline pulled out of the wall, wherever it stands now. */
function brickOf(part: WorkplaneShape): RuinBrick {
  const turn = quaternionForShape(part);
  const [sx, sy, sz] = [part.mirrorX ? -1 : 1, part.mirrorY ? -1 : 1, part.mirrorZ ? -1 : 1];
  const way = (x: number, y: number, z: number) => new THREE.Vector3(x * sx, y * sy, z * sz).applyQuaternion(turn).toArray() as Vec3;
  const center: Vec3 = [part.x, (part.elevation ?? 0) + part.height / 2, part.z];
  const [u, v, n, size]: [Vec3, Vec3, Vec3, Vec3] = part.kind === "box"
    ? [way(1, 0, 0), way(0, 1, 0), way(0, 0, 1), [shapeWidth(part), part.height, shapeDepth(part)]]
    : [way(1, 0, 0), way(0, 0, -1), way(0, 1, 0), [shapeWidth(part), shapeDepth(part), part.height]];
  // Odd mirror counts invert handedness; flipping u keeps v and outward n while keeping (u, v, n) right-handed for cutShape.
  return { center, u: sx * sy * sz < 0 ? [-u[0], -u[1], -u[2]] : u, v, n, size };
}

/** A body with loose bricks taken apart: the wall, its bricks, and what else someone put into the bundle. */
export type RuinHouse = { house: WorkplaneShape; wall: WorkplaneShape; bricks: WorkplaneShape[]; rest: WorkplaneShape[] };

export function openedRuinHouse(house: WorkplaneShape): RuinHouse {
  const parts = restoreGroupedChildren(house);
  if (parts.some((part) => part.name === LOOSE_PLASTER_NAME)) throw new Error(RUIN_PLASTER_MESSAGE);
  const bricks = parts.filter(isBrick);
  const candidates = parts.filter(isWallCandidate);
  if (!candidates.length) throw new Error(RUIN_NOTHING_LEFT_MESSAGE);
  let wall = candidates[0];
  if (candidates.length > 1 && bricks.length) {
    // When extra solid parts sit in the bundle ahead of the wall, pick the candidate the bricks actually rest on.
    const anchors = bricks.map((part) => {
      const { center, n, size } = brickOf(part);
      return [center[0] - n[0] * (size[2] / 2), center[1] - n[1] * (size[2] / 2), center[2] - n[2] * (size[2] / 2)] as const;
    });
    let bestHits = -1;
    for (const candidate of candidates) {
      const box = meshAabb(candidate);
      let hits = 0;
      for (const [x, y, z] of anchors) {
        if (x >= box.minX - 0.5 && x <= box.maxX + 0.5 && y >= box.minY - 0.5 && y <= box.maxY + 0.5 && z >= box.minZ - 0.5 && z <= box.maxZ + 0.5) hits += 1;
      }
      if (hits > bestHits) {
        bestHits = hits;
        wall = candidate;
      }
    }
  }
  return { house, wall, bricks, rest: parts.filter((part) => !isBrick(part) && part !== wall) };
}

/** What of the house goes where `shape` covers it; throws where nothing does, or nothing would be left. */
export async function ruinResult({ wall, bricks }: RuinHouse, shape: WorkplaneShape, settings: RuinSettings, signal?: AbortSignal): Promise<RuinResult> {
  const [body, cover] = await wholeOnThePage(async () => [await surfaceTextureInputAsync(wall), await surfaceTextureInputAsync({ ...shape, hole: false })], signal);
  const result = await ruinedBricksOffThread(body, bricks.map((brick) => (brick.kind === "box" ? brickOf(brick) : { ...brickOf(brick), body: surfaceTextureInput(brick) })), cover, settings, signal);
  if (result.problem) throw new Error(result.problem === "miss" ? RUIN_MISS_MESSAGE : RUIN_NOTHING_LEFT_MESSAGE);
  return result;
}

/** The bundle again, with the wall `wall` and the bricks that stay; under the house's id, without its texture, which would lay the wall anew. */
function ruinBundle({ house, bricks, rest }: RuinHouse, wall: WorkplaneShape, gone: readonly number[], broken: ReadonlyMap<number, WorkplaneShape | null>): WorkplaneShape | null {
  const off = new Set(gone);
  const parts = [wall, ...rest, ...bricks.flatMap((brick, index) => (off.has(index) ? [] : broken.get(index) ?? brick))];
  const same = {
    id: house.id,
    name: house.name,
    nameTyped: house.nameTyped,
    color: house.color,
    hidden: house.hidden,
    locked: house.locked,
  };
  const group = parts.length > 1 ? groupedShape(parts) : null;
  // The wall left alone is the wall's own body: its edge steps and its own texture stay with it.
  const built = group
    ? { ...group, ...same, groupOperation: "bundle" as const, surfaceTexture: undefined, surfaceTextureLayers: undefined, edgeTreatmentHistory: undefined }
    : { ...wall, ...same };
  return carryPreservedShapeMetadata(house, canonicalizeShape(carryShapePivot(house, built)));
}

/** The ruin as the preview shows it: the wall as the triangles the worker left. */
export function ruinPreview(opened: RuinHouse, result: RuinResult): WorkplaneShape | null {
  const wall = result.body ? splitShapeFromWorldPositions(opened.wall, Array.from(result.body), opened.wall.id, opened.wall.name) : opened.wall;
  const broken = new Map(result.broken.map(({ brick, body }) => {
    const was = opened.bricks[brick];
    return [brick, splitShapeFromWorldPositions(was, Array.from(body), was.id, was.name)] as const;
  }));
  return wall && ruinBundle(opened, wall, result.gone, broken);
}

/** A straight-sided piece where it is on the wall: the exact body a sketch of its outline makes, pulled out of the wall. */
async function pieceShape({ rings, u, v, n, from, to }: RuinCut): Promise<WorkplaneShape> {
  const points = rings.flat();
  const [left, low] = [0, 1].map((axis) => Math.min(...points.map((point) => point[axis])));
  const [right, high] = [0, 1].map((axis) => Math.max(...points.map((point) => point[axis])));
  const [x, y] = [(left + right) / 2, (low + high) / 2];
  // Its own y looks out of the wall, so its z runs down it (as looseBricksBundle lays a brick with an outline).
  const built = await extrudedBrick(rings.map((ring) => ring.map(([a, b]): [number, number] => [a - x, y - b])), to - from);
  const [cx, cy, cz] = [0, 1, 2].map((axis) => u[axis] * x + v[axis] * y + n[axis] * ((from + to) / 2));
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(...n), new THREE.Vector3(...v).negate());
  return canonicalizeShape({
    ...built, id: createLocalId("mesh"), x: cx, z: cz, elevation: cy - built.height / 2,
    ...rotationPatchFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(basis)),
  });
}

/** The ruin itself: the wall as a group of what it was and the pieces that fell out of it as holes, so it stays an exact body. */
export async function ruinedHouse(opened: RuinHouse, result: RuinResult, triangleLimit: number, signal?: AbortSignal): Promise<WorkplaneShape> {
  let { wall } = opened;
  if (result.cuts.length) {
    const holes = await Promise.all(result.cuts.map(async (cut) => ({ ...(await pieceShape(cut)), hole: true })));
    const { group, failureNotice } = await buildGroupedShapeOffThread([wall, ...holes], triangleLimit, signal);
    if (!group) throw new Error(failureNotice || RUIN_NOTHING_LEFT_MESSAGE);
    wall = canonicalizeShape({ ...group, name: wall.name, nameTyped: wall.nameTyped, color: wall.color, groupOperation: "group" });
  }
  const broken = new Map(await Promise.all(result.broken.map(async ({ brick, piece }) => {
    const { name, color } = opened.bricks[brick];
    return [brick, { ...(await pieceShape(piece)), name, color }] as const;
  })));
  const ruin = ruinBundle(opened, wall, result.gone, broken);
  if (!ruin) throw new Error(RUIN_NOTHING_LEFT_MESSAGE);
  return ruin;
}
