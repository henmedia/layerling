import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { MAX_SKETCH_REVOLVE_PITCH } from "@/lib/sketchRevolve";
import { MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_EDGE, MIN_SKETCH_STROKE_WIDTH, sampledPath } from "@/lib/sketchStroke";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { SketchProfile, SketchRevolveSettings, SketchStroke, WorkplaneShape } from "@/types/layerling";

/*
 * A body extruded from a sketch carries its exact CAD body as it was built.
 * Resized afterwards, only its mesh followed; the stored body was stretched on
 * demand, and stretching curved sides unevenly gives the kernel an invalid
 * solid ("The stored CAD feature could not be restored", #115). So a resized
 * sketch body is built again from its sketch, stretched to the new size -
 * lines and Bézier curves stay exactly what they were when stretched - and the
 * sketch keeps the size the body has, for the next time it is edited.
 */

/**
 * How much wider and deeper the sketch's outlines reach than the body that was built from them. A sketch built as a line
 * reaches less far than its body, by what the line stands out: below 0. Its open lines are built too.
 */
function sketchMargin(profile: SketchProfile, frame: { width: number; depth: number }) {
  const stroked = Boolean(profile.stroke) && !profile.inset;
  const paths = orderedCadSketchPaths(profile);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const path of paths) {
    if (!path.closed && !stroked) continue;
    for (const point of sampledPath(path)) {
      if (point.x < minX) minX = point.x;
      if (point.x > maxX) maxX = point.x;
      if (point.z < minZ) minZ = point.z;
      if (point.z > maxZ) maxZ = point.z;
    }
  }
  if (!Number.isFinite(minX)) return { x: 0, z: 0 };
  const beyond = (outline: number, body: number) => {
    const margin = outline - body;
    if (margin >= 0 || !stroked) return Math.max(0, margin);
    // A round side's facets fall short by a hair: that is no line standing out. Along a line without length nothing stretches.
    return margin > -0.01 || outline < 0.001 ? 0 : margin;
  };
  return { x: beyond(maxX - minX, frame.width), z: beyond(maxZ - minZ, frame.depth) };
}

/** How much the body was stretched since its exact body was built, or null when it was not. */
export function sketchBodyStretch(shape: WorkplaneShape) {
  // A body from before `sketchOperation` was kept tells its kind by its revolve settings.
  const kind = shape.sketchOperation ?? (shape.sketchRevolve ? "revolve" : "extrude");
  if (!shape.sketchProfile || kind === "revolve" || kind === "sweep" || !shape.cadBrep || !shape.cadBrepFrame) return null;
  if (shape.groupedShapes?.length || shape.edgeTreatments?.length || shape.locked || shape.shapeLocked) return null;
  const frame = shape.cadBrepFrame;
  const width = shape.width;
  const depth = shape.depth;
  const changed = Math.abs(width - frame.width) > 0.005 || Math.abs(depth - frame.depth) > 0.005 || Math.abs(shape.height - frame.height) > 0.005;
  if (!changed) return null;
  // A body set in from its sketch (the face tool) is narrower than the sketch by what the inset took off,
  // which depends on its corners: the sketch stretches so that the body, set in again, takes the new size.
  // A sketch built as a line keeps the line's width: only what lies between stretches, or a 20 mm body with a line of
  // 5 mm all round came out 30 mm wide where 40 were asked for (GP34).
  // Not an area widened all round ("grow"): the layers of an icon or a text are the same area, each wider by its own
  // amount, and pulled together they lie over each other only while all stretch alike.
  const { inset, stroke } = shape.sketchProfile;
  const margin = inset || (stroke && stroke.align !== "grow") ? sketchMargin(shape.sketchProfile, frame) : { x: 0, z: 0 };
  // Asked for less than the line itself takes, there is nothing left to stretch: as a plain outline then.
  const share = (size: number, built: number, beyond: number) => (size + beyond > 0.001 ? (size + beyond) / Math.max(0.001, built + beyond) : size / Math.max(0.001, built));
  return {
    x: share(width, frame.width, margin.x),
    z: share(depth, frame.depth, margin.z),
    height: shape.height,
  };
}

function clampValue(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function mappedSketchProfile(
  profile: SketchProfile,
  map: (point: { x: number; z: number }) => { x: number; z: number },
  scaleX: number,
  scaleZ: number,
  stroke?: SketchStroke,
): SketchProfile {
  return {
    points: profile.points.map((point) => ({
      ...point,
      ...map(point),
      handleIn: point.handleIn ? map(point.handleIn) : undefined,
      handleOut: point.handleOut ? map(point.handleOut) : undefined,
    })),
    segments: profile.segments.map((segment) => ({ ...segment })),
    // A picture traced in the sketch stays under the lines drawn on it: its middle moves as a point there, and
    // each of its sides takes the length it is stretched to. It keeps its angle - a picture cannot lean, so one
    // lying slanted only follows a sketch stretched unevenly as well as a rectangle can.
    images: (profile.images ?? []).map((image) => {
      const radians = ((image.rotation ?? 0) * Math.PI) / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      return {
        ...image,
        ...map(image),
        width: image.width * Math.hypot(scaleX * cos, scaleZ * sin),
        depth: image.depth * Math.hypot(scaleX * sin, scaleZ * cos),
      };
    }),
    // The stroke keeps its width on an extrusion; a revolve scales it when resized uniformly.
    ...(stroke ? { stroke } : {}),
    ...(profile.silhouette ? { silhouette: true } : {}),
    // The hole keeps its size and moves with the outline it sits beside.
    ...(profile.keyring ? { keyring: { ...profile.keyring, ...map(profile.keyring) } } : {}),
    // A layer laid in flush (#215) keeps its depth; its pocket follows the outline.
    ...(profile.flush ? { flush: { ...profile.flush, ...(profile.flush.pocket ? { pocket: { ...profile.flush.pocket } } : {}) } } : {}),
    // The inset keeps its distance and radius.
    ...(profile.inset ? { inset: { ...profile.inset } } : {}),
    // Text on a tag's back keeps its letter size and stays centred (tagBack.ts).
    ...(profile.back ? { back: { ...profile.back } } : {}),
    ...(profile.backFill ? { backFill: true } : {}),
    // What a sweep reads stays for the day the body is made one again.
    ...(profile.sweepAnchor && profile.sweepAnchor !== "center" ? { sweepAnchor: profile.sweepAnchor } : {}),
    ...(profile.sweepEndSize !== undefined && profile.sweepEndSize !== 100 ? { sweepEndSize: profile.sweepEndSize } : {}),
    // A note stays at the place of the outline it was put at.
    ...(profile.notes ? { notes: profile.notes.map((note) => ({ ...note, ...map(note) })) } : {}),
  };
}

/** The midpoint of the sketch's points, about which `stretchedSketchProfile` scales it. */
function sketchPointsMidpoint(profile: SketchProfile) {
  if (!profile.points.length) return { x: 0, z: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const point of profile.points) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
}

/** A point in the sketch moved by the same stretch `stretchedSketchProfile` applies. */
export function stretchedSketchPoint(profile: SketchProfile, point: { x: number; z: number }, x: number, z: number) {
  const center = sketchPointsMidpoint(profile);
  return { x: center.x + (point.x - center.x) * x, z: center.z + (point.z - center.z) * z };
}

/** The sketch stretched about the middle of its points by `x` across and `z` along. */
export function stretchedSketchProfile(profile: SketchProfile, x: number, z: number): SketchProfile {
  const center = sketchPointsMidpoint(profile);
  const map = (point: { x: number; z: number }) => ({ x: center.x + (point.x - center.x) * x, z: center.z + (point.z - center.z) * z });
  return mappedSketchProfile(profile, map, x, z, profile.stroke ? { ...profile.stroke } : undefined);
}

/** How a revolved sketch body was resized since it was built, or null when it still matches its profile. */
export type RevolveBodyStretch =
  | { kind: "round"; radiusScale: number; heightScale: number }
  | { kind: "unmatched"; scaleX: number; scaleZ: number; heightScale: number };

/** How much a revolved sketch body was scaled in 3D since it was built, or null when unscaled or ineligible. */
export function revolveBodyStretch(shape: WorkplaneShape, options?: { allowTreated?: boolean }): RevolveBodyStretch | null {
  if (!shape.sketchProfile || (shape.sketchOperation ?? (shape.sketchRevolve ? "revolve" : "extrude")) !== "revolve" || shape.groupedShapes?.length) return null;
  if (shape.shapeLocked) return null;
  if (!options?.allowTreated && (
    shape.edgeTreatments?.length
    || shape.locked
    || shape.surfaceTexture
    || shape.surfaceTextureLayers?.length
    || shape.paint?.length
    || shapeHasShapeDeform(shape)
  )) {
    return null;
  }
  const baseWidth = shape.cadBrep && shape.cadBrepFrame ? shape.cadBrepFrame.width : shape.importedMesh?.baseWidth;
  const baseDepth = shape.cadBrep && shape.cadBrepFrame ? shape.cadBrepFrame.depth : shape.importedMesh?.baseDepth;
  const baseHeight = shape.cadBrep && shape.cadBrepFrame ? shape.cadBrepFrame.height : shape.importedMesh?.baseHeight;
  if (!baseWidth || !baseDepth || !baseHeight || baseWidth <= 0.001 || baseDepth <= 0.001 || baseHeight <= 0.001) return null;
  const changed = Math.abs(shape.width - baseWidth) > 0.005
    || Math.abs(shape.depth - baseDepth) > 0.005
    || Math.abs(shape.height - baseHeight) > 0.005;
  if (!changed) return null;

  const scaleX = shape.width / baseWidth;
  const scaleZ = shape.depth / baseDepth;
  const heightScale = shape.height / baseHeight;
  if (Math.abs(scaleX - scaleZ) / Math.max(scaleX, scaleZ) > 0.005) {
    return { kind: "unmatched", scaleX, scaleZ, heightScale };
  }

  const radiusScale = (scaleX + scaleZ) / 2;
  if (shape.sketchProfile.stroke) {
    const uniform = Math.abs(radiusScale - heightScale) / Math.max(radiusScale, heightScale) <= 0.005;
    const nextWidth = shape.sketchProfile.stroke.width * radiusScale;
    if (!uniform || nextWidth < MIN_SKETCH_STROKE_WIDTH || nextWidth > MAX_SKETCH_STROKE_WIDTH) {
      return { kind: "unmatched", scaleX, scaleZ, heightScale };
    }
  }

  const pitch = shape.sketchRevolve?.pitch ?? 0;
  if (pitch > 0 && pitch * heightScale > MAX_SKETCH_REVOLVE_PITCH) {
    return { kind: "unmatched", scaleX, scaleZ, heightScale };
  }

  return { kind: "round", radiusScale, heightScale };
}

/**
 * The revolved sketch scaled about the revolution axis (x = 0) radially and its bottom (anchorZ / maxZ) vertically,
 * so inner/outer radii and upright elevation stay exact when opened or rebuilt.
 */
export function scaledRevolveSketchProfile(
  profile: SketchProfile,
  radiusScale: number,
  heightScale: number,
  anchorZ?: number,
): SketchProfile {
  let maxZ = -Infinity;
  for (const point of profile.points) {
    if (point.z > maxZ) maxZ = point.z;
  }
  const z0 = anchorZ !== undefined && Number.isFinite(anchorZ)
    ? anchorZ
    : Number.isFinite(maxZ)
      ? maxZ + (profile.stroke ? profile.stroke.width / 2 : 0)
      : 0;
  const map = (point: { x: number; z: number }) => ({
    x: point.x * radiusScale,
    z: z0 + (point.z - z0) * heightScale,
  });
  const stroke: SketchStroke | undefined = profile.stroke
    ? {
        ...profile.stroke,
        width: clampValue(profile.stroke.width * radiusScale, MIN_SKETCH_STROKE_WIDTH, MAX_SKETCH_STROKE_WIDTH),
        ...(profile.stroke.edge !== undefined
          ? { edge: clampValue(profile.stroke.edge * radiusScale, MIN_SKETCH_STROKE_EDGE, MAX_SKETCH_STROKE_WIDTH) }
          : {}),
      }
    : undefined;
  return mappedSketchProfile(profile, map, radiusScale, heightScale, stroke);
}

/** Helical revolve pitch scaled along the revolution height, keeping non-helical settings unchanged. */
export function scaledRevolveSettings(
  settings: SketchRevolveSettings | undefined,
  heightScale: number,
): SketchRevolveSettings | undefined {
  if (!settings?.pitch) return settings;
  return {
    ...settings,
    pitch: Math.min(MAX_SKETCH_REVOLVE_PITCH, settings.pitch * heightScale),
  };
}
