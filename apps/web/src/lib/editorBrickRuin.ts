import * as THREE from "three";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { extrudedBrick } from "@/lib/editorLooseBricks";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { buildGroupedShapeOffThread, ruinedBricksOffThread, wholeOnThePage } from "@/lib/geometryWorker";
import { quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import type { RuinBrick, RuinCut, RuinResult, RuinSettings } from "@/lib/brickRuin";
import { createLocalId } from "@/lib/localIds";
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

/** Whether this is a body with loose bricks on it: a bundle that has bricks and a wall (a non-brick part). */
export function hasLooseBricks(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape?.groupOperation === "bundle" && shape.groupedShapes?.some(isBrick) && shape.groupedShapes.some((part) => !isBrick(part)));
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

/** A brick as looseBricksBundle laid it, a box or its outline pulled out of the wall, wherever it stands now. */
function brickOf(part: WorkplaneShape): RuinBrick {
  const turn = quaternionForShape(part);
  const way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(turn).toArray() as Vec3;
  const center: Vec3 = [part.x, (part.elevation ?? 0) + part.height / 2, part.z];
  if (part.kind === "box") return { center, u: way(1, 0, 0), v: way(0, 1, 0), n: way(0, 0, 1), size: [shapeWidth(part), part.height, shapeDepth(part)] };
  return { center, u: way(1, 0, 0), v: way(0, 0, -1), n: way(0, 1, 0), size: [shapeWidth(part), shapeDepth(part), part.height], body: surfaceTextureInput(part) };
}

/** A body with loose bricks taken apart: the wall, its bricks, and what else someone put into the bundle. */
export type RuinHouse = { house: WorkplaneShape; wall: WorkplaneShape; bricks: WorkplaneShape[]; rest: WorkplaneShape[] };

export function openedRuinHouse(house: WorkplaneShape): RuinHouse {
  const parts = restoreGroupedChildren(house);
  if (parts.some((part) => part.name === LOOSE_PLASTER_NAME)) throw new Error(RUIN_PLASTER_MESSAGE);
  const [wall, ...rest] = parts.filter((part) => !isBrick(part));
  if (!wall) throw new Error(RUIN_NOTHING_LEFT_MESSAGE);
  return { house, wall, bricks: parts.filter(isBrick), rest };
}

/** What of the house goes where `shape` covers it; throws where nothing does, or nothing would be left. */
export async function ruinResult({ wall, bricks }: RuinHouse, shape: WorkplaneShape, settings: RuinSettings): Promise<RuinResult> {
  const [body, cover] = await wholeOnThePage(async () => [await surfaceTextureInputAsync(wall), await surfaceTextureInputAsync({ ...shape, hole: false })]);
  const result = await ruinedBricksOffThread(body, bricks.map(brickOf), cover, settings);
  if (result.problem) throw new Error(result.problem === "miss" ? RUIN_MISS_MESSAGE : RUIN_NOTHING_LEFT_MESSAGE);
  return result;
}

/** The bundle again, with the wall `wall` and the bricks that stay; under the house's id, without its texture, which would lay the wall anew. */
function ruinBundle({ house, bricks, rest }: RuinHouse, wall: WorkplaneShape, gone: readonly number[], broken: ReadonlyMap<number, WorkplaneShape | null>): WorkplaneShape | null {
  const off = new Set(gone);
  const parts = [wall, ...rest, ...bricks.flatMap((brick, index) => (off.has(index) ? [] : broken.get(index) ?? brick))];
  const same = { id: house.id, name: house.name, nameTyped: house.nameTyped, color: house.color, hidden: house.hidden, locked: false };
  const group = parts.length > 1 ? groupedShape(parts) : null;
  if (!group) return canonicalizeShape({ ...wall, ...same });
  return carryPreservedShapeMetadata(house, canonicalizeShape({ ...group, ...same, groupOperation: "bundle", surfaceTexture: undefined, surfaceTextureLayers: undefined, edgeTreatmentHistory: undefined }));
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
