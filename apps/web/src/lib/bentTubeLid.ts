import * as THREE from "three";
import {
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  bentTubeSegmentsEqual,
  DEFAULT_U_CHANNEL_LID_PLAY,
  MAX_U_CHANNEL_LID_PLAY,
  normalizedBentTubeFields,
  type BentTubeShapeFields,
} from "@/lib/bentTubeGeometry";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { withNameOf } from "@/lib/shapeCatalog";
import { bodyLocked } from "@/lib/shapeLock";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The U channel's snap-on lid (Discussion #2929): a bent tube of its own, with the channel's settings, that follows
 * the channel. It is printed upside down, plate on the plate: the same as the assembled lid turned over about the
 * path's start, which is the channel's path with the first segment rolled by 180 degrees (bentTubeGeometry draws the
 * section turned round for a lid). Both parts share one centre line, so the lid fits in every bend.
 */

/** Gap between the lid and the channel set from the printer's measured play, within what the hooks allow. */
export function uChannelLidPlay(printerPlay: number | null | undefined) {
  const play = typeof printerPlay === "number" && Number.isFinite(printerPlay) ? printerPlay : DEFAULT_U_CHANNEL_LID_PLAY;
  return Math.min(MAX_U_CHANNEL_LID_PLAY, Math.max(0, play));
}

/** The shape when it still is a bent tube; null for one whose edges were worked on. */
function tubeOf(shape: WorkplaneShape | null | undefined): WorkplaneShape | null {
  return shape?.kind === "bentTube" && !shape.edgeTreatments?.length ? shape : null;
}

/** Whether this is a U channel (not a lid). */
export function isUChannel(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && !shape.bentTubeLid && shape.bentTubeProfile === "uChannel" && tubeOf(shape));
}

/**
 * Whether this is a lid that takes its settings from its channel: not one on its own. With the shapes around it, only
 * while its channel is among them: deleted, grouped or with its edges worked on, that sets no lid any more.
 */
export function lidFollows(shape: WorkplaneShape | null | undefined, shapes?: readonly WorkplaneShape[]) {
  const of = shape?.bentTubeLid?.of;
  return Boolean(of && !shape?.bentTubeLid?.own && (!shapes || isUChannel(shapes.find((other) => other.id === of))));
}

/** The lid of this channel among the shapes, if it has one, also one whose edges were worked on since. */
export function uChannelLidOf(channel: WorkplaneShape, shapes: readonly WorkplaneShape[]) {
  return shapes.find((shape) => shape.bentTubeLid?.of === channel.id) ?? null;
}

/**
 * Whether a selection holds a lid that its channel sets back to its own measure whatever is pulled: size handles there
 * would only confuse. Not a lid pulled with its channel (selected and shown, or in the same group), nor one that is a
 * body of its own (its edges worked on, or its channel gone, grouped or no tube any more). A lid in a group counts: it
 * snaps back as soon as the group is opened.
 */
export function selectionHoldsFollowingLid(
  shapesById: ReadonlyMap<string, WorkplaneShape>,
  selectedIds: readonly string[],
  /** For handles a hidden body takes no part; a tool that changes sizes by id (aligning, scaling) reaches hidden ones too. */
  withHidden = false,
) {
  const pulled = new Set<string>();
  const lids: WorkplaneShape[] = [];
  const walk = (shape: WorkplaneShape) => {
    pulled.add(shape.id);
    if (tubeOf(shape) && lidFollows(shape)) lids.push(shape);
    shape.groupedShapes?.forEach(walk);
  };
  for (const id of selectedIds) {
    const shape = shapesById.get(id);
    if (shape && (withHidden || !shape.hidden)) walk(shape);
  }
  return lids.some((lid) => {
    const channelId = lid.bentTubeLid?.of;
    return Boolean(channelId && isUChannel(shapesById.get(channelId)) && !pulled.has(channelId));
  });
}

/** The bent-tube fields of the lid of a channel: the channel's, with the path rolled over for printing. */
export function uChannelLidFields(channel: WorkplaneShape, play: number): BentTubeShapeFields {
  const fields = normalizedBentTubeFields(channel);
  const [first, ...rest] = fields.bentTubeSegments;
  const roll = first.roll + 180;
  return {
    ...fields,
    // The dovetail ends sit in the channel's floor: the lid passes over the joint as over the rest.
    channelDovetail: undefined,
    channelDovetailGap: undefined,
    // Round the branch the lid goes along, with plain ends as its others.
    channelBranch: fields.channelBranch ? "plain" : undefined,
    bentTubeSegments: [{ ...first, roll: roll > 180 ? roll - 360 : roll }, ...rest],
    bentTubeLid: { of: channel.id, play },
  };
}

/**
 * The lid's size for its fields: its own natural size, stretched as the channel is stretched, so the two stay alike
 * when the channel was pulled by its handles.
 */
function lidSize(channel: WorkplaneShape, lidFields: BentTubeShapeFields) {
  const channelNatural = bentTubeNaturalDimensions(channel);
  const natural = bentTubeNaturalDimensions(lidFields);
  const ratio = (now: number, base: number) => (now > 0 && base > 0 ? now / base : 1);
  const width = natural.width * ratio(channel.width, channelNatural.width);
  const depth = natural.depth * ratio(channel.depth, channelNatural.depth);
  const height = natural.height * ratio(channel.height, channelNatural.height);
  return { width, depth, height, size: Math.max(width, depth) };
}

/** Whether a shape is the mirror image of its settings: a lid has to be one exactly when its channel is. */
function mirrored(shape: WorkplaneShape) {
  return [shape.mirrorX, shape.mirrorY, shape.mirrorZ].filter(Boolean).length % 2 === 1;
}

/**
 * A new lid for a channel, lying on the plate in front of it, a few millimetres clear. Only what makes the two look
 * alike comes from the channel: its texture, paint, taper, pinned sizes or being a hole stay its own.
 */
export function newUChannelLid(channel: WorkplaneShape, play: number): WorkplaneShape {
  const fields = uChannelLidFields(channel, play);
  const size = lidSize(channel, fields);
  // In front of the channel as it is turned: straight along z, the lid of a turned channel would lie across it.
  const turn = ((channel.rotation ?? 0) * Math.PI) / 180;
  const away = channel.depth / 2 + 5 + size.depth / 2;
  return withNameOf(channel, {
    ...fields,
    ...size,
    id: createLocalId("u-channel-lid"),
    name: channel.name,
    kind: "bentTube",
    color: channel.color,
    rotation: channel.rotation,
    elevation: 0,
    x: channel.x + Math.sin(turn) * away,
    z: channel.z + Math.cos(turn) * away,
    ...(mirrored(channel) ? { mirrorX: true } : {}),
    ...(channel.finish !== undefined ? { finish: channel.finish } : {}),
    ...(channel.transparent !== undefined ? { transparent: channel.transparent } : {}),
    ...(channel.listFolder !== undefined ? { listFolder: channel.listFolder } : {}),
  });
}

/** How far a shape's box reaches below its middle as it is turned: a tilted lid stays on the plate by it. */
function reachBelowMiddle(shape: WorkplaneShape, size: { width: number; depth: number; height: number }) {
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0), THREE.MathUtils.degToRad(shape.rotation ?? 0), THREE.MathUtils.degToRad(shape.rotationZ ?? 0), "XYZ",
  )).elements;
  return (Math.abs(turn[1]) * size.width + Math.abs(turn[5]) * size.height + Math.abs(turn[9]) * size.depth) / 2;
}

/** Whether the lid has the settings the channel asks for. */
function lidHasFields(lid: WorkplaneShape, fields: BentTubeShapeFields) {
  const now = normalizedBentTubeFields(lid);
  return now.bentTubeProfile === fields.bentTubeProfile
    && now.bentTubeSize === fields.bentTubeSize
    && now.bentTubeProfileWidth === fields.bentTubeProfileWidth
    && now.bentTubeWall === fields.bentTubeWall
    && now.bentTubeQuality === fields.bentTubeQuality
    && now.bentTubeInnerProfile === fields.bentTubeInnerProfile
    && now.channelBranch === fields.channelBranch
    && now.channelBranchLength === fields.channelBranchLength
    && JSON.stringify(now.bentTubeSegments) === JSON.stringify(fields.bentTubeSegments);
}

/** Whether the lid already is what the channel asks for, so a move of either leaves it alone. */
function lidMatches(lid: WorkplaneShape, fields: BentTubeShapeFields, size: ReturnType<typeof lidSize>) {
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
  return near(lid.width, size.width) && near(lid.depth, size.depth) && near(lid.height, size.height) && lidHasFields(lid, fields);
}

/**
 * The shapes after a channel changed: its lid (if any) takes the channel's settings again, keeping where it lies.
 * The same array when nothing needed to change. A locked lid stays as it is, and one whose edges were worked on, which
 * cannot be built again, is a body of its own once the channel's settings change.
 */
export function withUChannelLidFollowing(shapes: WorkplaneShape[], changedId: string): WorkplaneShape[] {
  // A lid pulled or stretched on its own goes back to its channel's measure: another one would not fit.
  const changed = shapes.find((shape) => shape.id === changedId);
  if (changed?.bentTubeLid?.own) return shapes;
  const channelId = changed?.bentTubeLid?.of ?? changedId;
  const channel = tubeOf(shapes.find((shape) => shape.id === channelId));
  if (!channel) return shapes;
  const follows = (shape: WorkplaneShape) => shape.bentTubeLid?.of === channelId && lidFollows(shape) && !bodyLocked(shape);
  if (!shapes.some(follows)) return shapes;
  // Turned into another profile, the channel has no lid any more: the lid goes.
  if (channel.bentTubeProfile !== "uChannel") return shapes.filter((shape) => !follows(shape));
  let moved = false;
  const next = shapes.map((shape) => {
    if (!follows(shape)) return shape;
    const fields = uChannelLidFields(channel, shape.bentTubeLid!.play);
    const size = lidSize(channel, fields);
    if (!tubeOf(shape)) {
      if (channelId !== changedId || lidHasFields(shape, fields)) return shape;
      moved = true;
      return { ...shape, bentTubeLid: { play: shape.bentTubeLid!.play } };
    }
    const turnedOver = mirrored(shape) !== mirrored(channel);
    if (!turnedOver && lidMatches(shape, fields, size)) return shape;
    moved = true;
    const lid = turnedOver ? { ...shape, mirrorX: shape.mirrorX ? undefined : true } : shape;
    const patch = bentTubeParameterPatch(lid, fields, size);
    // It stays lying where it lay: on its floor, also when tilted, not lifted to keep its start's height.
    const elevation = lid.rotationX || lid.rotationZ
      ? (lid.elevation ?? 0) + (lid.height - size.height) / 2 + reachBelowMiddle(lid, size) - reachBelowMiddle(lid, lid)
      : lid.elevation;
    return { ...lid, ...patch, ...fields, ...size, elevation, color: lid.color } as WorkplaneShape;
  });
  return moved ? next : shapes;
}

/** What makes a lid one of its own when it is changed without a channel. Not its size: scaled with the group its channel is in, it still fits. */
const OWN_LID_SETTINGS = ["bentTubeSize", "bentTubeProfileWidth", "bentTubeWall", "bentTubeQuality",
  "channelBranch", "channelBranchLength"] as const;

function ownLidSettingChanged(was: WorkplaneShape, lid: WorkplaneShape) {
  return OWN_LID_SETTINGS.some((key) => was[key] !== lid[key])
    || !bentTubeSegmentsEqual(was.bentTubeSegments, lid.bentTubeSegments)
    || was.bentTubeLid?.play !== lid.bentTubeLid?.play;
}

/** Whether two states of a tube differ in anything a lid takes from its channel, or a channel asks of its lid. */
function tubeChanged(a: WorkplaneShape, b: WorkplaneShape) {
  return a !== b && (["kind", "width", "depth", "height", "bentTubeProfile", "bentTubeInnerProfile", "bentTubeSize", "bentTubeProfileWidth", "bentTubeWall",
    "bentTubeQuality", "bentTubeSegments", "channelBranch", "channelBranchLength", "mirrorX", "mirrorY", "mirrorZ", "locked", "shapeLocked", "edgeTreatments"] as const).some((key) => a[key] !== b[key]);
}

/**
 * The lids whose channel got another id from a group round it (grouping and ungrouping give new ones, on the same base)
 * linked to it again, or the lid would be nobody's once the group is opened. A lid on its own stays when its channel is
 * deleted: it is linked only to one that comes back in this step, not to a copy that was there. The same array when none is.
 */
function withLidsLinkedAgain(before: readonly WorkplaneShape[], shapes: WorkplaneShape[]): WorkplaneShape[] {
  const present = new Set(shapes.map((shape) => shape.id));
  if (!shapes.some((shape) => shape.bentTubeLid?.of && !present.has(shape.bentTubeLid.of))) return shapes;
  const channels = shapes.filter(isUChannel);
  let linked = false;
  const next = shapes.map((shape) => {
    const of = shape.bentTubeLid?.of;
    if (!of || present.has(of)) return shape;
    const own = channels.filter((channel) => localIdBase(channel.id) === localIdBase(of));
    if (own.length !== 1 || (shape.bentTubeLid!.own && before.some((other) => other.id === own[0].id))) return shape;
    linked = true;
    return { ...shape, bentTubeLid: { ...shape.bentTubeLid!, of: own[0].id } };
  });
  return linked ? next : shapes;
}

/**
 * The shapes of a step with every lid following its channel, whatever made the step: a field, a handle, a scale, a
 * mirror or a tool. Only a lid that changed, or whose channel did, is looked at.
 */
export function withUChannelLidsFollowing(before: readonly WorkplaneShape[], asked: WorkplaneShape[]): WorkplaneShape[] {
  if (!asked.some((shape) => shape.bentTubeLid?.of)) return asked;
  const next = withLidsLinkedAgain(before, asked);
  const lids = next.filter((shape) => lidFollows(shape));
  const wanted = new Set<string>();
  for (const lid of lids) {
    wanted.add(lid.id);
    wanted.add(lid.bentTubeLid!.of!);
  }
  const old = new Map<string, WorkplaneShape>();
  for (let index = 0; index < before.length && old.size < wanted.size; index += 1) {
    const shape = before[index];
    if (wanted.has(shape.id)) old.set(shape.id, shape);
  }
  const now = new Map<string, WorkplaneShape>();
  for (let index = 0; index < next.length && now.size < wanted.size; index += 1) {
    const shape = next[index];
    if (wanted.has(shape.id)) now.set(shape.id, shape);
  }
  const changed = (id: string) => {
    const a = old.get(id);
    const b = now.get(id);
    return Boolean(a && b && tubeChanged(a, b));
  };
  return lids.reduce((shapes, lid) => {
    const channelId = lid.bentTubeLid!.of!;
    // Changed while no channel sets it, it keeps that: back from a group, the channel does not take it away.
    const was = old.get(lid.id);
    if (!isUChannel(now.get(channelId)) && was && tubeOf(lid) && ownLidSettingChanged(was, lid)) {
      return shapes.map((shape) => (shape.id === lid.id ? { ...shape, bentTubeLid: { ...lid.bentTubeLid!, own: true as const } } : shape));
    }
    if (changed(channelId) || (!old.has(channelId) && now.has(channelId))) return withUChannelLidFollowing(shapes, channelId);
    return !old.has(lid.id) || changed(lid.id) ? withUChannelLidFollowing(shapes, lid.id) : shapes;
  }, next);
}

/** The shapes taken away by `withoutShapesAndTheirLids`, in their order: those picked and the lids that go with their channels. */
export function withTheirLids(shapes: readonly WorkplaneShape[], picked: ReadonlySet<string>): WorkplaneShape[] {
  return shapes.filter((shape) => picked.has(shape.id) || goesWithChannel(shape, shapes, picked));
}

/** A lid belongs to its channel, unless it is locked or does not follow it. */
function goesWithChannel(shape: WorkplaneShape, shapes: readonly WorkplaneShape[], removed: ReadonlySet<string>) {
  return Boolean(shape.bentTubeLid && lidFollows(shape, shapes) && shape.bentTubeLid?.of && removed.has(shape.bentTubeLid.of) && !bodyLocked(shape));
}

/** The shapes without those removed, and without the lids of the channels removed: a lid belongs to its channel, unless it is locked. */
export function withoutShapesAndTheirLids(shapes: WorkplaneShape[], removed: ReadonlySet<string>): WorkplaneShape[] {
  return shapes.filter((shape) => !removed.has(shape.id) && !goesWithChannel(shape, shapes, removed));
}

/**
 * The shapes with this channel's lid following it or not. Left alone it keeps what it is, with settings of its own;
 * following again it takes the channel's. The same array for a lid that is locked or cannot be built again.
 */
export function withLidFollowing(shapes: WorkplaneShape[], lidId: string, follow: boolean): WorkplaneShape[] {
  const lid = shapes.find((shape) => shape.id === lidId);
  const channelId = lid?.bentTubeLid?.of;
  if (!lid?.bentTubeLid || !channelId || !tubeOf(lid) || bodyLocked(lid) || lidFollows(lid) === follow || !isUChannel(shapes.find((shape) => shape.id === channelId))) return shapes;
  const { own: _own, ...linked } = lid.bentTubeLid;
  const next = shapes.map((shape) => (shape.id === lidId ? { ...shape, bentTubeLid: follow ? linked : { ...linked, own: true as const } } : shape));
  return follow ? withUChannelLidFollowing(next, channelId) : next;
}
