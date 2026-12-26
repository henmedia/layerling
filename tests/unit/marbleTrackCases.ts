import { marbleTrackLayout, type MarbleTrackFields } from "@/lib/marbleTrack";

/** Tracks of every type, floor and turn, level and steep, short and winding: for the mesh's and the exact body's tests alike. */
export const MARBLE_TRACK_CASES: [string, MarbleTrackFields][] = [
  ["the track it starts with", {}],
  ["a straight one off the plate", { marbleTrackSolid: false }],
  ["a level straight one with a flat floor", { marbleTrackFloor: "flat", marbleTrackSlope: 0 }],
  ["a steep, wide one with a flat floor", { marbleTrackFloor: "flat", marbleTrackMarble: 32, marbleTrackSlope: 40, marbleTrackLength: 180 }],
  ["a left curve", { marbleTrackType: "curve" }],
  ["a right curve", { marbleTrackType: "curve", marbleTrackTurn: "right" }],
  ["a level curve", { marbleTrackType: "curve", marbleTrackSlope: 0, marbleTrackAngle: 60 }],
  ["a flat curve off the plate", { marbleTrackType: "curve", marbleTrackFloor: "flat", marbleTrackSolid: false, marbleTrackAngle: 135 }],
  ["a curve as tight as it goes", { marbleTrackType: "curve", marbleTrackRadius: 5, marbleTrackAngle: 180, marbleTrackTurn: "right" }],
  ["nearly a full turn on the plate", { marbleTrackType: "curve", marbleTrackAngle: 350, marbleTrackSlope: 12 }],
  ["a full turn", { marbleTrackType: "curve", marbleTrackAngle: 360 }],
  ["a spiral of three turns and a bit to the left", { marbleTrackType: "curve", marbleTrackAngle: 1115, marbleTrackSlope: 10 }],
  ["a flat spiral to the right without holes", { marbleTrackType: "curve", marbleTrackAngle: 720, marbleTrackTurn: "right", marbleTrackFloor: "flat", marbleTrackPinHole: 0 }],
];

/** The track's volume by its measures alone: its cross-section along the middle line, what it stands on, less the holes. */
export function marbleTrackVolume(fields: MarbleTrackFields) {
  const { width, sectionHeight, channel, run, drop, solid, pins, settings } = marbleTrackLayout(fields);
  const groove = settings.marbleTrackFloor === "flat" ? (channel * channel) / 2 : (Math.PI * channel * channel) / 8;
  const holes = pins ? 4 * Math.PI * pins.radius ** 2 * pins.depth : 0;
  return (width * sectionHeight - groove) * run + (solid ? (width * drop * run) / 2 : 0) - holes;
}
