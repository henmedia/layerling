import {
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  DEFAULT_U_CHANNEL_LID_PLAY,
  MAX_U_CHANNEL_LID_PLAY,
  normalizedBentTubeFields,
  type BentTubeShapeFields,
} from "@/lib/bentTubeGeometry";
import { createLocalId } from "@/lib/localIds";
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

/** The bent tube a shape is, also when its tilt was worked into its mesh; null for one with rounded edges or no tube. */
function tubeOf(shape: WorkplaneShape | null | undefined): WorkplaneShape | null {
  if (!shape || shape.edgeTreatments?.length) return null;
  if (shape.kind === "bentTube") return shape;
  const source = shape.parametricSource;
  if (source?.kind !== "bentTube") return null;
  return { ...shape, kind: "bentTube", width: source.width, depth: source.depth, height: source.height, size: source.size };
}

/** Whether this is a U channel (not a lid). */
export function isUChannel(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && !shape.bentTubeLid && shape.bentTubeProfile === "uChannel" && tubeOf(shape));
}

/** The lid of this channel among the shapes, if it has one, also one that was tilted or worked on since. */
export function uChannelLidOf(channel: WorkplaneShape, shapes: readonly WorkplaneShape[]) {
  return shapes.find((shape) => shape.bentTubeLid?.of === channel.id) ?? null;
}

/** The bent-tube fields of the lid of a channel: the channel's, with the path rolled over for printing. */
export function uChannelLidFields(channel: WorkplaneShape, play: number): BentTubeShapeFields {
  const fields = normalizedBentTubeFields(channel);
  const [first, ...rest] = fields.bentTubeSegments;
  const roll = first.roll + 180;
  return {
    ...fields,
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
  const size = lidSize(tubeOf(channel) ?? channel, fields);
  // In front of the channel as it is turned: straight along z, the lid of a turned channel would lie across it.
  const turn = ((channel.rotation ?? 0) * Math.PI) / 180;
  const away = channel.depth / 2 + 5 + size.depth / 2;
  return {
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
  };
}

/** Builds a shape whose tilt was worked into its mesh again from changed settings, or null when it cannot. */
type Rebuild = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => WorkplaneShape | null;

/** Whether the lid has the settings the channel asks for. */
function lidHasFields(lid: WorkplaneShape, fields: BentTubeShapeFields) {
  const now = normalizedBentTubeFields(lid);
  return now.bentTubeProfile === fields.bentTubeProfile
    && now.bentTubeSize === fields.bentTubeSize
    && now.bentTubeProfileWidth === fields.bentTubeProfileWidth
    && now.bentTubeWall === fields.bentTubeWall
    && now.bentTubeQuality === fields.bentTubeQuality
    && now.bentTubeInnerProfile === fields.bentTubeInnerProfile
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
export function withUChannelLidFollowing(shapes: WorkplaneShape[], changedId: string, rebuild?: Rebuild): WorkplaneShape[] {
  // A lid pulled or stretched on its own goes back to its channel's measure: another one would not fit.
  const changed = shapes.find((shape) => shape.id === changedId);
  const channelId = changed?.bentTubeLid?.of ?? changedId;
  const channel = tubeOf(shapes.find((shape) => shape.id === channelId));
  if (!channel) return shapes;
  const follows = (shape: WorkplaneShape) => shape.bentTubeLid?.of === channelId && !bodyLocked(shape);
  if (!shapes.some(follows)) return shapes;
  // Turned into another profile, the channel has no lid any more: the lid goes.
  if (channel.bentTubeProfile !== "uChannel") return shapes.filter((shape) => !follows(shape));
  let moved = false;
  const next = shapes.map((shape) => {
    if (!follows(shape)) return shape;
    const fields = uChannelLidFields(channel, shape.bentTubeLid!.play);
    const size = lidSize(channel, fields);
    const tube = tubeOf(shape);
    if (!tube) {
      if (channelId !== changedId || lidHasFields(shape, fields)) return shape;
      moved = true;
      return { ...shape, bentTubeLid: { play: shape.bentTubeLid!.play } };
    }
    if (shape.kind !== "bentTube") {
      if (lidMatches(tube, fields, size)) return shape;
      const built = rebuild?.(shape, { ...fields, ...size });
      if (!built) return shape;
      moved = true;
      return built;
    }
    const turnedOver = mirrored(shape) !== mirrored(channel);
    if (!turnedOver && lidMatches(shape, fields, size)) return shape;
    moved = true;
    const lid = turnedOver ? { ...shape, mirrorX: shape.mirrorX ? undefined : true } : shape;
    const patch = bentTubeParameterPatch(lid, fields);
    // It stays lying where it lay: on its floor, not lifted to keep its start's height.
    return { ...lid, ...patch, ...fields, ...size, elevation: lid.elevation, color: lid.color } as WorkplaneShape;
  });
  return moved ? next : shapes;
}

/**
 * The shapes of a step with every lid following its channel, whatever made the step: a field, a handle, a scale, a
 * mirror or a tool. Only a lid that changed, or whose channel did, is looked at.
 */
export function withUChannelLidsFollowing(before: readonly WorkplaneShape[], next: WorkplaneShape[], rebuild?: Rebuild): WorkplaneShape[] {
  const lids = next.filter((shape) => shape.bentTubeLid?.of);
  if (!lids.length) return next;
  const old = new Map(before.map((shape) => [shape.id, shape]));
  const now = new Map(next.map((shape) => [shape.id, shape]));
  const changed = (id: string) => old.has(id) && now.has(id) && old.get(id) !== now.get(id);
  return lids.reduce((shapes, lid) => {
    const channelId = lid.bentTubeLid!.of!;
    if (changed(channelId)) return withUChannelLidFollowing(shapes, channelId, rebuild);
    return changed(lid.id) ? withUChannelLidFollowing(shapes, lid.id, rebuild) : shapes;
  }, next);
}

/** The shapes without those removed, and without the lids of the channels removed: a lid belongs to its channel, unless it is locked. */
export function withoutShapesAndTheirLids(shapes: WorkplaneShape[], removed: ReadonlySet<string>): WorkplaneShape[] {
  return shapes.filter((shape) => !removed.has(shape.id) && !(shape.bentTubeLid?.of && removed.has(shape.bentTubeLid.of) && !bodyLocked(shape)));
}
