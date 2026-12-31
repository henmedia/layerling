import * as THREE from "three";
import { groupedShape, quaternionForShape } from "@/lib/editorBooleans";
import {
  DEFAULT_LINEAR_CARRIAGE,
  DEFAULT_LINEAR_RAIL,
  LINEAR_CARRIAGE_TYPES,
  LINEAR_RAILS,
  linearCarriageName,
  linearCarriageSolids,
  linearRailName,
  linearRailSolids,
  linearSolidsExtent,
  normalizeLinearCarriageSettings,
  normalizeLinearRailSettings,
  type LinearSolid,
  type LinearSolidRole,
} from "@/lib/linearRails";
import { linearSectionPositions } from "@/lib/linearRailMesh";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { groupBeforeEdgeTreatments } from "@/lib/edgeTreatmentHistory";
import { bodyLocked } from "@/lib/shapeLock";
import { onlyEdgesWorked, canonicalizeShape, mirrorSign, shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { LinearCarriageSettings, LinearRailSettings, ShapeKind, WorkplaneShape } from "@/types/layerling";

/*
 * Linear rails and the carriages that slide on them. Rail and carriage are two bodies: a carriage can stand on the plate
 * by itself like any other, or sit on a rail (`linearCarriage.rail`): then it goes where the rail goes and only slides
 * along it. Both are made of plain bodies, so making them again needs no waiting: whatever changed them - the panel, a
 * switch to Hole, a size typed in - the step that did it already holds the right body (`withLinearRailsFollowing`).
 */

/** The parts' colours: steel, the green end caps and red seals these carriages usually have; what reaches out in orange. */
export const LINEAR_PART_COLORS: Record<LinearSolidRole, string> = {
  rail: "#c4c8cd",
  block: "#d3d6da",
  web: "#a9adb2",
  cap: "#1f7a4d",
  seal: "#cf2e2e",
  screw: "#aeb2b8",
  reach: "#e08a3c",
};
/** Free room between a rail and the carriage taken off it. */
const BESIDE = 5;

type Point = { x: number; y: number; z: number };

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind) ?? toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!found) throw new Error(`no ${kind} in the shape library`);
  return found;
}

/** One body where it stands. Its size is given along its own axes, which a wedge and a lying cylinder are turned from. */
function partShape(solid: LinearSolid): WorkplaneShape {
  const [dx, dy, dz] = [solid.x1 - solid.x0, solid.y1 - solid.y0, solid.z1 - solid.z0];
  const middle = { x: (solid.x0 + solid.x1) / 2, y: (solid.y0 + solid.y1) / 2, z: (solid.z0 + solid.z1) / 2 };
  const placed = (kind: ShapeKind, width: number, height: number, depth: number, turn: Partial<WorkplaneShape> = {}) => ({
    ...makeShapeFromAsset(asset(kind), { x: middle.x, z: middle.z, elevation: middle.y - height / 2 }, { width, height, depth }),
    ...turn,
  });
  if (solid.form === "cylinder") return solid.axis === "x" ? placed("cylinder", dy, dx, dz, { rotationZ: 90, sides: 48 }) : placed("cylinder", dx, dy, dz, { sides: 48 });
  if (solid.form === "wedge") {
    // The library's wedge is pushed along its depth, its right angle at the bottom of +x: a quarter turn lays it along the
    // rail, and half a turn about the rail brings the right angle to the top.
    const { z, y } = solid.corner!;
    const bottomSide = y < 0 ? z : -z;
    return placed("wedge", dz, dy, dx, { rotation: bottomSide > 0 ? -90 : 90, ...(y > 0 ? { rotationX: 180 } : {}) });
  }
  return placed("box", dx, dy, dz);
}

/** What belongs to one body - its layers and the holes in them - in one list each. */
function bodiesOf(solids: LinearSolid[]): LinearSolid[][] {
  const bodies = new Map<string, LinearSolid[]>();
  solids.forEach((solid, index) => {
    const key = solid.body ?? `${index}`;
    bodies.set(key, [...(bodies.get(key) ?? []), solid]);
  });
  return [...bodies.values()];
}

const single = (solid: LinearSolid, id: string) => canonicalizeShape({ ...partShape(solid), id, name: solid.name, color: LINEAR_PART_COLORS[solid.role], hole: Boolean(solid.cut) });

/** One body: a plain one as it is, else its layers and holes in a group, with the surface that makes. */
function bodyShape(layers: LinearSolid[], id: string): WorkplaneShape {
  if (layers.length === 1) return single(layers[0], id);
  const joined = groupedShape(layers.map((solid) => single(solid, "layer")));
  if (!joined) throw new Error("a rail without bodies");
  const box = linearSolidsExtent(layers);
  const at = { x: (box.x0 + box.x1) / 2, y: box.y0, z: (box.z0 + box.z1) / 2 };
  const section = layers.find((solid) => solid.section)?.section;
  const positions = section && linearSectionPositions(section).map((value, index) => value - (index % 3 === 0 ? at.x : index % 3 === 1 ? at.y : at.z));
  return canonicalizeShape({
    ...joined, id, name: layers[0].name, color: LINEAR_PART_COLORS[layers[0].role], hole: false, groupOperation: "group", multicolor: false,
    x: at.x, z: at.z, elevation: at.y,
    groupedShapes: joined.groupedShapes?.map((part, index) => ({ ...part, id: `${id}-${index + 1}` })),
    ...(positions ? { importedMesh: {
      positions, baseWidth: box.x1 - box.x0, baseDepth: box.z1 - box.z0, baseHeight: box.y1 - box.y0, triangleCount: positions.length / 9, sourceFormat: "json" as const,
    } } : {}),
  });
}

/** A group of these bodies with its middle over the origin and its lowest point on the plate. */
function groupOf(solids: LinearSolid[], id: string, name: string, color: string): WorkplaneShape {
  // Named after the body, not at random: a change worked out twice from the same step has to be the same body.
  const parts = bodiesOf(solids).map((layers, index) => bodyShape(layers, `${id}-part-${index + 1}`));
  const extent = linearSolidsExtent(solids);
  const at = { x: (extent.x0 + extent.x1) / 2, z: (extent.z0 + extent.z1) / 2, elevation: extent.y0 };
  // One body is the group of its own layers; a group needs two parts, so the room to cut with is a box in two halves.
  if (parts.length === 1 && parts[0].groupedShapes?.length) return { ...parts[0], id, name, color, ...at };
  const group = groupedShape(parts.length > 1 ? parts : halved(solids[0]).map((solid) => single(solid, "half")));
  if (!group) throw new Error("a rail without bodies");
  return {
    ...group, id, name, color, groupOperation: "group", multicolor: parts.length > 1,
    groupedShapes: group.groupedShapes?.map((part, index) => ({ ...part, id: `${id}-part-${index + 1}` })),
    ...at,
  };
}

function halved(solid: LinearSolid): LinearSolid[] {
  const middle = (solid.x0 + solid.x1) / 2;
  return [{ ...solid, x1: middle }, { ...solid, x0: middle }];
}

const railSolidsOf = (settings: LinearRailSettings) => linearRailSolids(settings);
const railExtent = (settings: LinearRailSettings) => linearSolidsExtent(railSolidsOf(settings));
const carriageExtent = (settings: LinearCarriageSettings) => linearSolidsExtent(linearCarriageSolids(settings));

/** A linear rail as a new shape, lying on the plate along x, screwed down with its underside. */
export function linearRailShape(input: LinearRailSettings, id = createLocalId("linear-rail")): WorkplaneShape {
  const settings = normalizeLinearRailSettings(input) ?? DEFAULT_LINEAR_RAIL;
  return canonicalizeShape({
    ...groupOf(railSolidsOf(settings), id, linearRailName(settings.size), LINEAR_PART_COLORS.rail),
    linearRail: settings,
    ...(settings.cut ? { hole: true } : {}),
  });
}

/** A carriage as a new shape of its own, standing on the plate. */
export function linearCarriageShape(input: LinearCarriageSettings, id = createLocalId("linear-carriage")): WorkplaneShape {
  const { rail: _rail, ...settings } = normalizeLinearCarriageSettings(input) ?? DEFAULT_LINEAR_CARRIAGE;
  return canonicalizeShape({
    ...groupOf(linearCarriageSolids(settings), id, linearCarriageName(settings.size, settings.type), LINEAR_PART_COLORS.block),
    linearCarriage: settings,
    elevation: 0,
    ...(settings.cut ? { hole: true } : {}),
  });
}

/**
 * Whether a body still is what it was made as: one that was bent, hollowed or textured is none any more. One with worked edges is,
 * and moves and slides as before; made again with other settings it has its plain edges back, as a motor or a board has. Only
 * switched to Hole and back it keeps them (`WORKED_FIELDS`).
 */
const asMade = (shape: WorkplaneShape) => (shape.edgeTreatments?.length ? onlyEdgesWorked(shape) : Boolean(shape.groupedShapes?.length))
  && !shape.groupedShapes?.some((part) => part.edgeTreatments?.length && !onlyEdgesWorked(part)) && !shapeHasShapeDeform(shape) && !shape.cylinderWrap && !shape.surfaceTexture;

/** The settings of a linear rail that still is one, or null for any other shape. */
export function linearRailOf(shape: WorkplaneShape | null | undefined): LinearRailSettings | null {
  return shape?.linearRail && asMade(shape) ? normalizeLinearRailSettings(shape.linearRail) : null;
}

/** The settings of a carriage that still is one, or null for any other shape. */
export function linearCarriageOf(shape: WorkplaneShape | null | undefined): LinearCarriageSettings | null {
  return shape?.linearCarriage && asMade(shape) ? normalizeLinearCarriageSettings(shape.linearCarriage) : null;
}

/** The rail a carriage sits on, if it does and the rail is there. */
export function railUnder(carriage: WorkplaneShape | null | undefined, shapes: readonly WorkplaneShape[]): WorkplaneShape | null {
  const of = linearCarriageOf(carriage)?.rail?.of;
  return (of && shapes.find((shape) => shape.id === of && linearRailOf(shape))) || null;
}

/** The carriages on a rail. */
export const carriagesOn = (rail: WorkplaneShape, shapes: readonly WorkplaneShape[]) => shapes.filter((shape) => linearCarriageOf(shape)?.rail?.of === rail.id);

const widthOf = (shape: WorkplaneShape) => shape.width ?? shape.size;
const depthOf = (shape: WorkplaneShape) => shape.depth ?? shape.size;

/** Where a body's frame lies in the scene: the turn, the mirrors, and a point given in the frame. */
function frameOf(shape: WorkplaneShape) {
  const turn = quaternionForShape(shape);
  const mirror = new THREE.Vector3(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  const out = (local: Point) => new THREE.Vector3(local.x, local.y, local.z).multiply(mirror).applyQuaternion(turn);
  return { turn, mirror, out };
}

/** The frame's origin, from the middle of the body's box; `extent` is that box in the frame, before anybody stretched it. */
function originOf(shape: WorkplaneShape, extent: ReturnType<typeof linearSolidsExtent>): THREE.Vector3 {
  const size = { x: extent.x1 - extent.x0, y: extent.y1 - extent.y0, z: extent.z1 - extent.z0 };
  const middle = {
    x: ((extent.x0 + extent.x1) / 2) * (widthOf(shape) / size.x),
    y: ((extent.y0 + extent.y1) / 2) * (shape.height / size.y),
    z: ((extent.z0 + extent.z1) / 2) * (depthOf(shape) / size.z),
  };
  return new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).sub(frameOf(shape).out(middle));
}

/** Where the box's middle has to be so that the frame's origin lies at `origin`. */
function placeAt(shape: WorkplaneShape, extent: ReturnType<typeof linearSolidsExtent>, origin: THREE.Vector3): Pick<WorkplaneShape, "x" | "z" | "elevation"> {
  const height = extent.y1 - extent.y0;
  const middle = origin.clone().add(frameOf(shape).out({ x: (extent.x0 + extent.x1) / 2, y: (extent.y0 + extent.y1) / 2, z: (extent.z0 + extent.z1) / 2 }));
  return { x: middle.x, z: middle.z, elevation: middle.y - height / 2 };
}

/** What a fillet or chamfer changes on a body, which goes aside with it while the body is made the other way, solid or hole. */
const WORKED_FIELDS = [
  "kind", "size", "width", "depth", "height", "groupOperation", "multicolor", "groupedBaseWidth", "groupedBaseDepth", "groupedBaseHeight", "groupedShapes", "importedMesh", "paint",
  "edgeTreatments", "edgeTreatmentHistory", "edgeResizeMode", "cadBrep", "cadBrepFrame", "cadPrimitiveFrame", "cadMeshDeflection", "cadDisplayEdges", "cadDisplayEdgesVersion",
] as const;

/** The edges worked on a body, those of its parts too: a body of several pieces has them there. */
const workedEdges = (shape: WorkplaneShape) => [shape.edgeTreatments ?? [], ...(shape.groupedShapes ?? []).filter((part) => !part.hidden).map((part) => part.edgeTreatments ?? [])];
const isWorked = (shape: WorkplaneShape) => workedEdges(shape).some((edges) => edges.length > 0);
const middleOf = (shape: WorkplaneShape) => new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);

/** What a body with worked edges is made as with these settings, or as the other of solid and hole. */
const bodyKey = (solids: LinearSolid[]) => JSON.stringify(solids);

/**
 * `made` in place of `old`, with what was worked on either kept: a solid with worked edges waits hidden among the parts of
 * the room it cuts as a hole, and is there again when it is a solid once more. `same` tells whether the settings still
 * make the same body as a solid and as a hole.
 */
function withWorkedKept(old: WorkplaneShape, made: WorkplaneShape, wasCut: boolean, cut: boolean, same: { solid: () => boolean; hole: () => boolean }): WorkplaneShape {
  const workedNow = isWorked(old);
  const holder = old.groupedShapes ? old : groupBeforeEdgeTreatments(old);
  const hiddenPart = holder?.groupedShapes?.find((part) => part.hidden);
  if (!workedNow && !hiddenPart) return made;
  const now = workedNow && (wasCut ? same.hole() : same.solid());
  if (wasCut === cut && now) return canonicalizeShape({ ...made, ...pickWorked(old), ...(unstretched(old) ? placeOf(old) : baseSize(old)) });
  const { turn, mirror } = frameOf(old);
  // The body made the other way lies hidden among the parts, in their frame; worked on since, the parts are in its history.
  const waiting = hiddenPart && (wasCut ? same.solid() : same.hole()) ? hiddenPart : undefined;
  const waitingAt = waiting && new THREE.Vector3(waiting.x, (waiting.elevation ?? 0) + waiting.height / 2 - holder!.height / 2, waiting.z).multiply(mirror).applyQuaternion(turn).add(middleOf(holder!));
  if (wasCut !== cut && waiting) return canonicalizeShape({ ...made, ...pickWorked(waiting), x: waitingAt!.x, z: waitingAt!.z, elevation: waitingAt!.y - waiting.height / 2 });
  const [body, from] = wasCut === cut ? [waiting, waitingAt] : now ? [old, middleOf(old)] : [];
  if (!body || !from || !made.groupedShapes) return made;
  const at = from.sub(middleOf(made)).applyQuaternion(turn.clone().invert()).multiply(mirror);
  // Marked as the other parts are: the group hands them its hole only where none of them has one of its own.
  const aside = canonicalizeShape({
    ...pickWorked(body), id: `${old.id}-worked`, name: made.name, color: made.color, hole: made.groupedShapes[0].hole, hidden: true, locked: false, rotation: 0,
    x: at.x, z: at.z, elevation: at.y + made.height / 2 - body.height / 2,
  } as WorkplaneShape);
  return canonicalizeShape({ ...made, groupedShapes: [...made.groupedShapes, aside] });
}

const baseSize = ({ importedMesh: mesh }: WorkplaneShape) => (mesh ? { width: mesh.baseWidth, height: mesh.baseHeight, depth: mesh.baseDepth, size: Math.max(mesh.baseWidth, mesh.baseDepth) } : {});
/** Whether a body made by the edge tool has the size it was made with; another size does not stick to it. */
const unstretched = (shape: WorkplaneShape) => (["width", "height", "depth"] as const).every((key) => Math.abs((shape[key] ?? shape.size) - (baseSize(shape)[key] ?? shape[key] ?? shape.size)) < 3e-3);
const pickWorked = (shape: WorkplaneShape) => Object.fromEntries(WORKED_FIELDS.map((key) => [key, shape[key]])) as Pick<WorkplaneShape, (typeof WORKED_FIELDS)[number]>;
const placeOf = ({ x, z, elevation }: WorkplaneShape) => ({ x, z, elevation });

/** A body with the parts of a fresh one: what it is made of and its measures change, all that was set on it stays. */
function withPartsOf(old: WorkplaneShape, made: WorkplaneShape, ownName: boolean, place: Pick<WorkplaneShape, "x" | "z" | "elevation">): WorkplaneShape {
  return canonicalizeShape({
    ...old,
    name: ownName ? old.name : made.name,
    kind: made.kind,
    groupOperation: made.groupOperation,
    // The colours of its parts, which the edge tool laid on the one body it made, are theirs again.
    paint: old.edgeTreatments?.length ? old.edgeTreatmentHistory?.[0]?.before.paint : old.paint,
    size: made.size,
    width: made.width,
    depth: made.depth,
    height: made.height,
    groupedBaseWidth: made.groupedBaseWidth,
    groupedBaseDepth: made.groupedBaseDepth,
    groupedBaseHeight: made.groupedBaseHeight,
    groupedShapes: made.groupedShapes,
    importedMesh: made.importedMesh,
    edgeTreatments: undefined, edgeTreatmentHistory: undefined, edgeResizeMode: undefined, cadBrep: undefined, cadBrepFrame: undefined,
    cadPrimitiveFrame: undefined, cadMeshDeflection: undefined, cadDisplayEdges: undefined, cadDisplayEdgesVersion: undefined,
    // A rail is of one colour until its screw holes reach out, and so is the room to cut with. A carriage keeps its own.
    multicolor: old.linearRail || old.linearCarriage?.cut ? made.multicolor : old.multicolor,
    ...place,
  });
}

/**
 * A rail with these settings where the old one lies: the face it is screwed down with and its middle stay. `made` is what
 * its box was made with, where the settings on it are already the new ones.
 */
export function regeneratedLinearRail(old: WorkplaneShape, wanted: LinearRailSettings, made?: LinearRailSettings): WorkplaneShape {
  const before = made ?? normalizeLinearRailSettings(old.linearRail);
  const next = normalizeLinearRailSettings({ ...wanted, cut: Boolean(old.hole) });
  if (!before || !next) return old;
  const origin = originOf(old, railExtent(before));
  const nextSolids = railSolidsOf(next);
  const nextShape = canonicalizeShape({
    ...groupOf(nextSolids, old.id, linearRailName(next.size), LINEAR_PART_COLORS.rail),
    linearRail: next,
    ...(next.cut ? { hole: true } : {}),
  });
  const fresh = { ...withPartsOf(old, nextShape, old.name !== linearRailName(before.size), placeAt(old, linearSolidsExtent(nextSolids), origin)), linearRail: next };
  const as = (settings: LinearRailSettings, cut?: true) => bodyKey(railSolidsOf({ ...settings, clearance: cut ? settings.clearance : 0, cut }));
  // Whether it was a hole its own mark tells, not the state before the step: a step can come by here twice.
  return withWorkedKept(old, fresh, Boolean(old.linearRail?.cut), Boolean(next.cut), { solid: () => as(before) === as(next), hole: () => as(before, true) === as(next, true) });
}

/** A carriage with these settings where the old one is: the face parts are screwed onto stays, one on the plate stands on it. */
export function regeneratedLinearCarriage(old: WorkplaneShape, wanted: LinearCarriageSettings, made?: LinearCarriageSettings): WorkplaneShape {
  const before = made ?? normalizeLinearCarriageSettings(old.linearCarriage);
  const next = normalizeLinearCarriageSettings({ ...wanted, cut: Boolean(old.hole) });
  if (!before || !next) return old;
  const origin = originOf(old, carriageExtent(before));
  // Another size is as much higher or lower: its face stays where it was.
  if (before.size !== next.size) origin.add(frameOf(old).out({ x: 0, y: LINEAR_RAILS[before.size].top - LINEAR_RAILS[next.size].top, z: 0 }));
  const { rail: _rail, ...nextBody } = next;
  const nextSolids = linearCarriageSolids(nextBody);
  let place = placeAt(old, linearSolidsExtent(nextSolids), origin);
  // One standing on the plate goes on standing there, whatever room it cuts below itself.
  const upright = !old.rotationX && !old.rotationZ && !old.mirrorY;
  const below = (settings: LinearCarriageSettings) => (settings.cut ? settings.clearance : 0);
  if (!next.rail && upright && Math.abs((old.elevation ?? 0) + below(before)) < 0.01) place = { ...place, elevation: -below(next) };
  const nextShape = canonicalizeShape({
    ...groupOf(nextSolids, old.id, linearCarriageName(nextBody.size, nextBody.type), LINEAR_PART_COLORS.block),
    linearCarriage: nextBody,
    elevation: 0,
    ...(nextBody.cut ? { hole: true } : {}),
  });
  const fresh = { ...withPartsOf(old, nextShape, old.name !== linearCarriageName(before.size, before.type), place), linearCarriage: next };
  const as = (settings: LinearCarriageSettings, cut?: true) => bodyKey(linearCarriageSolids({ ...settings, clearance: cut ? settings.clearance : 0, cut }));
  return withWorkedKept(old, fresh, Boolean(old.linearCarriage?.cut), Boolean(next.cut), { solid: () => as(before) === as(next), hole: () => as(before, true) === as(next, true) });
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-4;
const sameSize = (shape: WorkplaneShape, extent: ReturnType<typeof linearSolidsExtent>) =>
  near(widthOf(shape), extent.x1 - extent.x0) && near(shape.height, extent.y1 - extent.y0) && near(depthOf(shape), extent.z1 - extent.z0);

/**
 * A rail or a carriage at the size and in the state it has to have; the same object when it is. `was` is the body before
 * the step: settings that changed since then win over its box, else a rail pulled longer is a longer rail. At the end of a
 * drag of a slider the box already is the new one (`was` is from before the drag), which its size tells.
 */
function trueToSize(shape: WorkplaneShape, was: WorkplaneShape | undefined): WorkplaneShape {
  // A worked edge may take something off the box: only a step that changes the size of a body worked on already counts.
  const worked = isWorked(shape);
  const asWas = Boolean(was && near(widthOf(shape), widthOf(was)) && near(depthOf(shape), depthOf(was)) && near(shape.height, was.height));
  const keptSize = worked && (!was || asWas || JSON.stringify(workedEdges(was)) !== JSON.stringify(workedEdges(shape)));
  const rail = linearRailOf(shape);
  if (rail) {
    const before = normalizeLinearRailSettings(was?.linearRail);
    if (before && !sameSettings(before, rail)) return regeneratedLinearRail(shape, rail, worked && asWas || sameSize(shape, railExtent(before)) ? before : rail);
    if (Boolean(shape.hole) === Boolean(rail.cut) && (keptSize || sameSize(shape, railExtent(rail)))) return shape;
    const grown = rail.cut ? 2 * rail.clearance : 0;
    const length = near(widthOf(shape), rail.length + grown) ? rail.length : widthOf(shape) - grown;
    return regeneratedLinearRail(shape, { ...rail, length });
  }
  const carriage = linearCarriageOf(shape);
  if (!carriage) return shape;
  const before = normalizeLinearCarriageSettings(was?.linearCarriage);
  if (before && !sameSettings(before, carriage)) return regeneratedLinearCarriage(shape, carriage, worked && asWas || sameSize(shape, carriageExtent(before)) ? before : carriage);
  if (Boolean(shape.hole) === Boolean(carriage.cut) && (keptSize || sameSize(shape, carriageExtent(carriage)))) return shape;
  return regeneratedLinearCarriage(shape, carriage);
}

/** Whether two settings make the same body, wherever a carriage sits. */
function sameSettings(a: LinearRailSettings | LinearCarriageSettings, b: LinearRailSettings | LinearCarriageSettings): boolean {
  const { rail: _a, ...left } = a as LinearCarriageSettings;
  const { rail: _b, ...right } = b as LinearCarriageSettings;
  return JSON.stringify(left) === JSON.stringify(right);
}

/** A carriage's whole length, screw heads included: two on one rail do not run into each other with them. */
const carriageLength = (settings: LinearCarriageSettings) => LINEAR_RAILS[settings.size].types[settings.type].longest;

/** How far a carriage can slide: `at` is the free rail between the rail's start and the carriage's screw heads. */
export function linearTravel(rail: LinearRailSettings, carriage: Pick<LinearCarriageSettings, "size" | "type">): number {
  return Math.max(0, rail.length - LINEAR_RAILS[carriage.size].types[carriage.type].longest);
}

/** From where to where a carriage can slide between the others on its rail. */
export function linearSlideRange(rail: WorkplaneShape, carriage: WorkplaneShape, shapes: readonly WorkplaneShape[]): { min: number; max: number; at: number } | null {
  const settings = linearRailOf(rail);
  const own = linearCarriageOf(carriage);
  if (!settings || !own?.rail) return null;
  const at = own.rail.at;
  const length = carriageLength(own);
  let min = 0;
  let max = linearTravel(settings, own);
  for (const other of carriagesOn(rail, shapes)) {
    if (other.id === carriage.id) continue;
    const beside = linearCarriageOf(other)!;
    const start = beside.rail!.at;
    if (start < at || (start === at && other.id < carriage.id)) min = Math.max(min, start + carriageLength(beside));
    else max = Math.min(max, start - length);
  }
  return max < min ? { min: at, max: at, at } : { min, max, at };
}

/** The direction a carriage slides in, in the scene: towards the rail's far end. */
export function linearSlideAxis(rail: WorkplaneShape): THREE.Vector3 {
  return frameOf(rail).out({ x: 1, y: 0, z: 0 }).normalize();
}

/** A carriage set onto its rail at `at`. */
function seated(carriage: WorkplaneShape, rail: WorkplaneShape, at: number): WorkplaneShape {
  const railSettings = linearRailOf(rail)!;
  let sitting = carriage;
  let own = linearCarriageOf(carriage)!;
  if (own.size !== railSettings.size) {
    sitting = regeneratedLinearCarriage(carriage, { ...own, size: railSettings.size });
    own = linearCarriageOf(sitting)!;
  }
  const place = Math.min(linearTravel(railSettings, own), Math.max(0, at));
  const origin = originOf(rail, railExtent(railSettings)).add(frameOf(rail).out({ x: place + carriageLength(own) / 2 - railSettings.length / 2, y: 0, z: 0 }));
  const turned = {
    ...sitting,
    rotation: rail.rotation, rotationX: rail.rotationX, rotationZ: rail.rotationZ,
    mirrorX: rail.mirrorX, mirrorY: rail.mirrorY, mirrorZ: rail.mirrorZ,
  };
  const position = placeAt(turned, carriageExtent(own), origin);
  const settings: LinearCarriageSettings = { ...own, rail: { of: rail.id, at: Math.round(place * 1000) / 1000 } };
  const still = (["rotation", "rotationX", "rotationZ"] as const).every((key) => near(sitting[key] ?? 0, turned[key] ?? 0))
    && (["mirrorX", "mirrorY", "mirrorZ"] as const).every((key) => Boolean(sitting[key]) === Boolean(turned[key]))
    && near(sitting.x, position.x) && near(sitting.z, position.z) && near(sitting.elevation ?? 0, position.elevation ?? 0);
  if (still && JSON.stringify(sitting.linearCarriage) === JSON.stringify(settings)) return sitting;
  // Exactly as the rail: a turn point of its own would take it off the rail again.
  return canonicalizeShape({ ...(still ? sitting : { ...turned, ...position, rotationPivot: undefined }), linearCarriage: settings });
}

/** Where along the rail a carriage is by its place in the scene. */
function placeOnRail(carriage: WorkplaneShape, rail: WorkplaneShape): number {
  const railSettings = linearRailOf(rail)!;
  const own = linearCarriageOf(carriage)!;
  const middle = originOf(carriage, carriageExtent(own)).sub(originOf(rail, railExtent(railSettings)));
  return middle.dot(linearSlideAxis(rail)) + railSettings.length / 2 - carriageLength(own) / 2;
}

const withoutRail = ({ rail: _rail, ...rest }: LinearCarriageSettings): LinearCarriageSettings => rest;

/** A carriage as a body of its own again, where it is. */
const freed = (carriage: WorkplaneShape): WorkplaneShape => ({ ...carriage, linearCarriage: withoutRail(normalizeLinearCarriageSettings(carriage.linearCarriage)!) });

/** Whether two bodies' boxes meet as seen from above, whichever way they are turned round their height. */
function boxesMeet(a: WorkplaneShape, b: WorkplaneShape) {
  const reach = (shape: WorkplaneShape) => {
    const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3((x * widthOf(shape)) / 2, (y * shape.height) / 2, (z * depthOf(shape)) / 2).applyQuaternion(quaternionForShape(shape)))));
    return { x: Math.max(...corners.map((corner) => corner.x)), z: Math.max(...corners.map((corner) => corner.z)) };
  };
  const [ra, rb] = [reach(a), reach(b)];
  return Math.abs(a.x - b.x) < ra.x + rb.x - 1e-6 && Math.abs(a.z - b.z) < ra.z + rb.z - 1e-6;
}

/** A new rail, with the carriage on it, moved towards the viewer until both stand clear of the rails and carriages already there. */
export function besideLinearParts(made: readonly WorkplaneShape[], shapes: readonly WorkplaneShape[]): WorkplaneShape[] {
  const others = shapes.filter((shape) => !shape.hidden && (linearRailOf(shape) || linearCarriageOf(shape)));
  const meets = (parts: readonly WorkplaneShape[]) => others.some((other) => parts.some((part) => boxesMeet(part, other)));
  let moved = [...made];
  for (let tries = 0; tries < 40 && meets(moved); tries += 1) moved = moved.map((part) => ({ ...part, z: part.z + BESIDE }));
  return meets(moved) ? [...made] : moved;
}

/** A carriage taken off its rail: standing on the plate beside it, along it, where there is room. */
export function carriageTakenOff(carriage: WorkplaneShape, rail: WorkplaneShape, others: readonly WorkplaneShape[]): WorkplaneShape {
  const own = linearCarriageOf(carriage)!;
  const axis = linearSlideAxis(rail);
  const flat = Math.hypot(axis.x, axis.z);
  const along = flat > 1e-3 ? { x: axis.x / flat, z: axis.z / flat } : { x: 1, z: 0 };
  const extent = carriageExtent(withoutRail(own));
  const upright: WorkplaneShape = {
    ...freed(carriage),
    rotation: THREE.MathUtils.radToDeg(Math.atan2(-along.z, along.x)), rotationX: 0, rotationZ: 0,
    mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined, rotationPivot: undefined, elevation: 0,
  };
  const deep = extent.z1 - extent.z0;
  const away = LINEAR_RAILS[own.size].width / 2 + BESIDE + deep / 2;
  const at = (side: 1 | -1, row: number): WorkplaneShape => {
    const off = side * (away + row * (deep + BESIDE));
    return { ...upright, x: carriage.x - along.z * off, z: carriage.z + along.x * off };
  };
  const free = (made: WorkplaneShape) => others.every((other) => other.id === carriage.id || other.id === rail.id || other.hidden || !boxesMeet(made, other));
  for (let row = 0; row < 4; row += 1) {
    for (const side of [1, -1] as const) {
      const made = at(side, row);
      if (free(made)) return canonicalizeShape(made);
    }
  }
  return canonicalizeShape(at(1, 0));
}

/** The first free place for one more carriage on a rail, nearest to `wanted`; null where none is left. */
function freePlace(rail: WorkplaneShape, carriage: Pick<LinearCarriageSettings, "size" | "type">, shapes: readonly WorkplaneShape[], wanted: number): number | null {
  const settings = linearRailOf(rail)!;
  const length = LINEAR_RAILS[settings.size].types[carriage.type].longest;
  const taken = carriagesOn(rail, shapes).map((other) => linearCarriageOf(other)!).map((other) => ({ from: other.rail!.at, to: other.rail!.at + carriageLength(other) })).sort((a, b) => a.from - b.from);
  let from = 0;
  let best: number | null = null;
  for (const gap of [...taken, { from: settings.length, to: settings.length }]) {
    if (gap.from - from >= length - 1e-6) {
      const place = Math.min(gap.from - length, Math.max(from, wanted));
      if (best === null || Math.abs(place - wanted) < Math.abs(best - wanted)) best = place;
    }
    from = Math.max(from, gap.to);
  }
  return best;
}

/** A carriage of its own put onto a rail, as near to where it is as there is room; null where there is none. */
export function carriagePutOn(carriage: WorkplaneShape, rail: WorkplaneShape, shapes: readonly WorkplaneShape[], wanted?: number): WorkplaneShape | null {
  const own = linearCarriageOf(carriage);
  const settings = linearRailOf(rail);
  if (!own || !settings) return null;
  const place = freePlace(rail, own, shapes.filter((shape) => shape.id !== carriage.id), wanted ?? placeOnRail(carriage, rail));
  return place === null ? null : seated(carriage, rail, place);
}

/** Whether a carriage stands where one on this rail does. */
function standsOn(carriage: WorkplaneShape, rail: WorkplaneShape): boolean {
  const there = seated(carriage, rail, placeOnRail(carriage, rail));
  const [a, b] = [frameOf(carriage), frameOf(there)];
  const turned = [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }].some((axis) => a.out(axis).distanceTo(b.out(axis)) > 2e-3);
  return !turned && distance(carriage, there) < 0.05;
}

/** A new carriage for a rail, in its middle as far as there is room. */
export function newCarriageOn(rail: WorkplaneShape, shapes: readonly WorkplaneShape[], { type, slotGap }: Partial<Pick<LinearCarriageSettings, "type" | "slotGap">> = {}): WorkplaneShape | null {
  const settings = linearRailOf(rail);
  if (!settings) return null;
  for (const wanted of type ? [type] : [...LINEAR_CARRIAGE_TYPES].reverse()) {
    const carriage: LinearCarriageSettings = { size: settings.size, type: wanted, clearance: 0, slotGap };
    const place = freePlace(rail, carriage, shapes, linearTravel(settings, carriage) / 2);
    if (place !== null) return seated(linearCarriageShape(carriage), rail, place);
  }
  return null;
}

const distance = (a: WorkplaneShape, b: WorkplaneShape) => Math.hypot(a.x - b.x, (a.elevation ?? 0) - (b.elevation ?? 0), a.z - b.z);

/** The free carriage of a rail's size nearest to it, which its switch puts on. */
export function nearestFreeCarriage(rail: WorkplaneShape, shapes: readonly WorkplaneShape[]): WorkplaneShape | null {
  const size = linearRailOf(rail)?.size;
  const free = shapes.filter((shape) => !shape.hidden && !bodyLocked(shape) && linearCarriageOf(shape)?.size === size && !railUnder(shape, shapes));
  return free.sort((a, b) => distance(a, rail) - distance(b, rail))[0] ?? null;
}

/** The nearest rail of a carriage's size with room for it, which its switch puts it on. */
export function nearestRailFor(carriage: WorkplaneShape, shapes: readonly WorkplaneShape[]): WorkplaneShape | null {
  const own = linearCarriageOf(carriage);
  if (!own) return null;
  const rails = shapes.filter((shape) => !shape.hidden && linearRailOf(shape)?.size === own.size && carriagePutOn(carriage, shape, shapes));
  return rails.sort((a, b) => distance(a, carriage) - distance(b, carriage))[0] ?? null;
}

/** Carriages whose rail got another id from a group round it, tied to it again. */
function linkedAgain(shapes: WorkplaneShape[]): WorkplaneShape[] {
  const present = new Set(shapes.map((shape) => shape.id));
  if (!shapes.some((shape) => shape.linearCarriage?.rail && !present.has(shape.linearCarriage.rail.of))) return shapes;
  const rails = shapes.filter(linearRailOf);
  return shapes.map((shape) => {
    const link = shape.linearCarriage?.rail;
    if (!link || present.has(link.of)) return shape;
    const own = rails.filter((rail) => localIdBase(rail.id) === localIdBase(link.of));
    return own.length === 1 ? { ...shape, linearCarriage: { ...shape.linearCarriage!, rail: { ...link, of: own[0].id } } } : shape;
  });
}

const POSE_KEYS = ["x", "z", "elevation", "rotation", "rotationX", "rotationZ", "mirrorX", "mirrorY", "mirrorZ"] as const;

/**
 * One step of dragging a rail's length: its carriages go where the length takes them from where they were at the start of
 * the drag, not from the step before. Else one pulled past a short length and back would have moved them, or taken them off.
 */
export function withRailDragged(start: readonly WorkplaneShape[] | null, before: readonly WorkplaneShape[], asked: WorkplaneShape[], id: string): { before: readonly WorkplaneShape[]; asked: WorkplaneShape[] } {
  const find = (shapes: readonly WorkplaneShape[] | null) => shapes?.find((shape) => shape.id === id);
  const [rail, was, first] = [find(asked), find(before), find(start)];
  if (!start || !rail?.linearRail || !was?.linearRail || !first?.linearRail || sameSettings(rail.linearRail, was.linearRail)) return { before, asked };
  // Back at the length the drag began with, the rail is the one it was, worked edges included.
  const back = sameSettings(rail.linearRail, first.linearRail) && Boolean(rail.hole) === Boolean(first.hole);
  const own = new Map(start.filter((shape) => shape.linearCarriage?.rail?.of === id).map((shape) => [shape.id, shape]));
  return { before: start, asked: asked.map((shape) => (shape.id === id ? (back ? first : trueToSize(shape, was)) : own.get(shape.id) ?? shape)) };
}

/**
 * The shapes of a step with every rail and carriage as it has to be, whatever made the step: true to size, the room it
 * needs once it is a hole, and each carriage on its rail. A carriage that was moved slides to where that is along the
 * rail; one whose rail was moved, turned, or made longer or shorter goes along. Without its rail it is a body of its own.
 * With `changedId` only that body changed, in the middle of a drag of maybe several: a carriage that was only moved waits
 * for the end of it, as its rail may be moved next.
 */
export function withLinearRailsFollowing(before: readonly WorkplaneShape[], asked: WorkplaneShape[], changedId?: string): WorkplaneShape[] {
  if (!asked.some((shape) => shape.linearRail || shape.linearCarriage)) return asked;
  const old = new Map(before.map((shape) => [shape.id, shape]));
  let changed = false;
  const mark = (from: WorkplaneShape, to: WorkplaneShape) => {
    if (from !== to) changed = true;
    return to;
  };
  const linked = linkedAgain(asked);
  if (linked !== asked) changed = true;
  // A rail that a step only takes away was deleted; one that went into a group, or was opened as one, may come back.
  const deleted = !asked.some((shape) => !old.has(shape.id));
  const next = linked.map((shape) => ((shape.linearRail || shape.linearCarriage) && old.get(shape.id) !== shape ? mark(shape, trueToSize(shape, old.get(shape.id))) : shape));
  if (changedId && !changed) {
    const moved = asked.find((shape) => shape.id === changedId);
    const was = old.get(changedId);
    if (moved?.linearCarriage?.rail && was && JSON.stringify(was.linearCarriage) === JSON.stringify(moved.linearCarriage)) return asked;
  }
  const linkedIds = new Set(linked.map((other) => other.id));
  const rails = new Map(next.filter(linearRailOf).map((shape) => [shape.id, shape]));
  const onRail = new Map<string, { index: number; at: number }[]>();
  next.forEach((shape, index) => {
    const own = normalizeLinearCarriageSettings(shape.linearCarriage);
    if (!own?.rail) return;
    const rail = rails.get(own.rail.of);
    // Out of the scene for now: a carriage waits for it where it is.
    if (!linkedIds.has(own.rail.of) && linearCarriageOf(shape) && !(deleted && old.has(own.rail.of))) return;
    // Its rail is gone or is none any more, or it is no carriage any more: a body of its own, where it is.
    if (!rail || !linearCarriageOf(shape)) {
      next[index] = mark(shape, freed(shape));
      return;
    }
    const was = old.get(shape.id);
    // One of the two was in a group without the other, or opened as one: it is on the rail only where it still stands on it.
    const met = !was !== !old.has(rail.id);
    if (met && !standsOn(shape, rail)) {
      next[index] = mark(shape, freed(shape));
      return;
    }
    const moved = !was || was.linearCarriage?.rail?.of !== own.rail.of || POSE_KEYS.some((key) => (was[key] ?? 0) !== (shape[key] ?? 0));
    // A place set in the panel counts as it is; a carriage moved in the scene is asked where it is now.
    const told = was?.linearCarriage?.rail?.at !== own.rail.at;
    // A rail grows and shrinks from its middle: its carriage stays where it is, not at the same distance from the start.
    const railBefore = normalizeLinearRailSettings(old.get(rail.id)?.linearRail);
    const grown = railBefore ? (linearRailOf(rail)!.length - railBefore.length) / 2 : 0;
    const before = normalizeLinearCarriageSettings(was?.linearCarriage);
    const reshaped = before !== null && !sameSettings(before, own);
    // Of another size than its rail, it becomes one of the rail's, round the same middle.
    const longer = (LINEAR_RAILS[linearRailOf(rail)!.size].types[own.type].longest - carriageLength(own)) / 2;
    const at = (met ? placeOnRail(shape, rail) : was && told ? own.rail.at : moved || reshaped ? placeOnRail(shape, rail) : own.rail.at + grown) - longer;
    const entries = onRail.get(rail.id) ?? [];
    entries.push({ index, at });
    onRail.set(rail.id, entries);
  });
  for (const [id, entries] of onRail) {
    const rail = rails.get(id)!;
    const settings = linearRailOf(rail)!;
    // Nothing on this rail changed: its carriages are where they belong.
    if (old.get(id) === rail && entries.every(({ index }) => old.get(next[index].id) === next[index])) continue;
    const row = entries.map((entry) => ({ ...entry, length: LINEAR_RAILS[settings.size].types[linearCarriageOf(next[entry.index])!.type].longest })).sort((a, b) => a.at - b.at || a.index - b.index);
    // Together they must fit on the rail; the last ones come off where they do not.
    while (row.length && row.reduce((sum, entry) => sum + entry.length, 0) > settings.length + 1e-6) {
      const last = row.pop()!;
      next[last.index] = mark(next[last.index], carriageTakenOff(next[last.index], rail, next));
    }
    // Pushed apart where they meet, first from the far end, then from the start.
    let limit = settings.length;
    for (let entry = row.length - 1; entry >= 0; entry -= 1) {
      row[entry].at = Math.min(row[entry].at, limit - row[entry].length);
      limit = row[entry].at;
    }
    let from = 0;
    for (const entry of row) {
      entry.at = Math.max(entry.at, from);
      from = entry.at + entry.length;
      next[entry.index] = mark(next[entry.index], seated(next[entry.index], rail, entry.at));
    }
  }
  return changed ? next : asked;
}

