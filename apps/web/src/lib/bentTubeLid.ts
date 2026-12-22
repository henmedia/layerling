import {
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  DEFAULT_U_CHANNEL_LID_PLAY,
  MAX_U_CHANNEL_LID_PLAY,
  normalizedBentTubeFields,
  type BentTubeShapeFields,
} from "@/lib/bentTubeGeometry";
import { createLocalId } from "@/lib/localIds";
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

/** Whether this is a U channel (not a lid). */
export function isUChannel(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && shape.kind === "bentTube" && shape.bentTubeProfile === "uChannel" && !shape.bentTubeLid);
}

/** The lid of this channel among the shapes, if it has one. */
export function uChannelLidOf(channel: WorkplaneShape, shapes: readonly WorkplaneShape[]) {
  return shapes.find((shape) => shape.kind === "bentTube" && shape.bentTubeLid?.of === channel.id) ?? null;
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

/** A new lid for a channel, lying on the plate in front of it, a few millimetres clear. */
export function newUChannelLid(channel: WorkplaneShape, play: number): WorkplaneShape {
  const fields = uChannelLidFields(channel, play);
  const size = lidSize(channel, fields);
  // In front of the channel as it is turned: straight along z, the lid of a turned channel would lie across it.
  const turn = ((channel.rotation ?? 0) * Math.PI) / 180;
  const away = channel.depth / 2 + 5 + size.depth / 2;
  return {
    ...channel,
    ...fields,
    ...size,
    id: createLocalId("u-channel-lid"),
    locked: false,
    hidden: false,
    rotationX: 0,
    rotationZ: 0,
    elevation: 0,
    x: channel.x + Math.sin(turn) * away,
    z: channel.z + Math.cos(turn) * away,
    formulas: undefined,
  };
}

/**
 * The shapes after a channel changed: its lid (if any) takes the channel's settings again, keeping where it lies.
 * The same array when nothing needed to change.
 */
export function withUChannelLidFollowing(shapes: WorkplaneShape[], changedId: string): WorkplaneShape[] {
  // A lid pulled or stretched on its own goes back to its channel's measure: another one would not fit.
  const changed = shapes.find((shape) => shape.id === changedId);
  const channelId = changed?.bentTubeLid?.of ?? changedId;
  const channel = shapes.find((shape) => shape.id === channelId);
  if (!channel || channel.kind !== "bentTube") return shapes;
  const isLid = (shape: WorkplaneShape) => shape.kind === "bentTube" && shape.bentTubeLid?.of === channelId;
  if (!shapes.some(isLid)) return shapes;
  // Turned into another profile, the channel has no lid any more: the lid goes.
  if (channel.bentTubeProfile !== "uChannel") return shapes.filter((shape) => !isLid(shape));
  return shapes.map((lid) => {
    if (!isLid(lid)) return lid;
    const fields = uChannelLidFields(channel, lid.bentTubeLid!.play);
    const patch = bentTubeParameterPatch(lid, fields);
    const size = lidSize(channel, fields);
    // It stays lying where it lay: on its floor, not lifted to keep its start's height.
    return { ...lid, ...patch, ...fields, ...size, elevation: lid.elevation, color: lid.color } as WorkplaneShape;
  });
}

/** The shapes without those removed, and without the lids of the channels removed: a lid belongs to its channel. */
export function withoutShapesAndTheirLids(shapes: WorkplaneShape[], removed: ReadonlySet<string>): WorkplaneShape[] {
  return shapes.filter((shape) => !removed.has(shape.id) && !(shape.bentTubeLid?.of && removed.has(shape.bentTubeLid.of)));
}
