import * as THREE from "three";
import type { SketchLoftPlace, SketchLoftSection } from "@/lib/cadSketchLoft";
import { cloneAsGroupChild } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { cadShapeFromSketchLoft } from "@/lib/editorSketchCad";
import { quaternionForShape, rotatedGeometryShapePatch, signedDegrees } from "@/lib/geometryRotation";
import { t } from "@/lib/i18n";
import { isIconLayerBody } from "@/lib/iconTag";
import { createLocalId } from "@/lib/localIds";
import { silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { keyringSketchProfile, sketchOutlineBounds } from "@/lib/sketchKeyring";
import { sketchPoseOf } from "@/lib/sketchPlacement";
import { withSharedSeeThrough } from "@/lib/selectionTransparency";
import { sketchBodyStretch, stretchedSketchProfile } from "@/lib/sketchResize";
import { strokedSketchProfile } from "@/lib/sketchStroke";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { localizedThrownError } from "@/lib/userErrors";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/**
 * Loft between sketches: two extruded sketch bodies or more - drawn here or imported from an SVG - become one body
 * whose bottom is the outline of the lowest one and whose top is the outline of the highest one, with straight
 * walls from each to the next, or, through three or more, smooth ones (Discussions #1073, #3164). It reaches from the
 * bottom of the lowest body to the top of the highest one; one between them gives its outline at half its height. The
 * bodies stay inside it as a group does, so Edit group opens them again and builds the loft anew.
 */

/** As many sketches a loft goes through at most. */
export const MAX_LOFT_SKETCHES = 12;

/** Two sketches closer than this in height, in mm, stand at the same one. */
const SAME_HEIGHT = 0.01;

/** A tenth of a degree: what many turns leave over still lies flat, a tilt somebody set does not (#3012). */
const FLAT = 0.1;

// Read where the sketch lies: an edge treatment bakes a body's turn into its exact body and keeps it in its sketch pose
// (Antigravity round 28).
const tipped = (shape: WorkplaneShape) => {
  const posed = sketchPoseOf(shape);
  // Signed: a tilt of -0.05° is kept as 359.95°.
  return Math.abs(signedDegrees(posed.rotationX ?? 0)) > FLAT || Math.abs(signedDegrees(posed.rotationZ ?? 0)) > FLAT;
};

export type SketchLoftParts = { ok: true; sections: Array<{ body: WorkplaneShape; y: number }> } | { ok: false; reason: string };

/** The bodies of a selection a loft is made of, lowest first, each with the height its outline is taken at, or why it cannot be. */
export function sketchLoftParts(shapes: readonly WorkplaneShape[]): SketchLoftParts {
  if (shapes.length < 2 || shapes.length > MAX_LOFT_SKETCHES || !shapes.every(isIconLayerBody) || shapes.some((shape) => shape.hole)) return { ok: false, reason: t("status.loftNeedsSketches") };
  if (shapes.some(tipped)) return { ok: false, reason: t("status.loftTipped") };
  const bottom = (shape: WorkplaneShape) => sketchPoseOf(shape).elevation ?? 0;
  const top = (shape: WorkplaneShape) => bottom(shape) + sketchPoseOf(shape).height;
  if (shapes.length === 2) {
    const [a, b] = shapes;
    const lowerFirst = bottom(a) < bottom(b) - 1e-6 || (Math.abs(bottom(a) - bottom(b)) <= 1e-6 && top(a) <= top(b));
    const [lower, upper] = lowerFirst ? [a, b] : [b, a];
    return { ok: true, sections: [{ body: lower, y: bottom(lower) }, { body: upper, y: top(upper) }] };
  }
  const middle = (shape: WorkplaneShape) => (bottom(shape) + top(shape)) / 2;
  const sections = [...shapes].sort((a, b) => middle(a) - middle(b)).map((body, index) => ({ body, y: index === 0 ? bottom(body) : index === shapes.length - 1 ? top(body) : middle(body) }));
  if (sections.some(({ y }, index) => index > 0 && y - sections[index - 1].y < SAME_HEIGHT)) return { ok: false, reason: t("status.loftSameHeight") };
  return { ok: true, sections };
}

/** Whether the selection can be lofted, for the button. */
export function canSketchLoft(shapes: readonly WorkplaneShape[]) {
  return sketchLoftParts(shapes).ok;
}

/**
 * The end a sketch body gives the loft, as the body shows it: stretched, without holes where it has none. A line
 * goes as it is drawn with its width, for the kernel to widen; `filled` is its area as straight pieces, which
 * also gives the middle the body stands on.
 */
async function loftSection(body: WorkplaneShape & { sketchProfile: SketchProfile }, y: number): Promise<SketchLoftSection & { filled: SketchProfile }> {
  // Placed and turned where its sketch lies, also when an edge treatment baked the turn in (Antigravity round 28).
  const shape = sketchPoseOf(body) as WorkplaneShape & { sketchProfile: SketchProfile };
  const stretch = sketchBodyStretch(shape);
  let profile = stretch ? stretchedSketchProfile(shape.sketchProfile, stretch.x, stretch.z) : shape.sketchProfile;
  if (profile.keyring) profile = keyringSketchProfile(await getManifoldRuntime(), profile) ?? profile;
  if (profile.silhouette) profile = silhouetteSketchProfile(profile);
  let filled = profile;
  if (profile.stroke) {
    const stroked = strokedSketchProfile(await getManifoldRuntime(), profile);
    if (!stroked) throw new Error(t("sketch.strokeEmpty"));
    filled = stroked;
  }
  const bounds = sketchOutlineBounds(filled);
  if (!bounds) throw new Error(t("status.loftOneOutline"));
  const { stroke, ...outline } = profile;
  const place: SketchLoftPlace = {
    centerX: (bounds.minX + bounds.maxX) / 2,
    centerZ: (bounds.minZ + bounds.maxZ) / 2,
    x: shape.x,
    z: shape.z,
    y,
    rotation: shape.rotation ?? 0,
    ...(shape.mirrorX ? { mirrorX: true } : {}),
    ...(shape.mirrorZ ? { mirrorZ: true } : {}),
  };
  // A "Wider" line is an area grown round the outline, not a wall: it goes as its area.
  return stroke && stroke.align !== "grow" ? { profile: outline, stroke, place, filled } : { profile: filled, place, filled };
}

export type SketchLoftResult = { group: WorkplaneShape; failureNotice?: undefined } | { group: null; failureNotice: string };

/** Whether a loft has the choice between straight and smooth: with two sketches there is nothing between them to be smooth through. */
export function offersSmoothLoft(shape: Pick<WorkplaneShape, "groupOperation" | "groupedShapes">) {
  return shape.groupOperation === "loft" && (shape.groupedShapes?.length ?? 0) > 2;
}

/**
 * A loft built again from its sketches, after Edit group or with other walls. A loft laid down since - a hull is built
 * standing and then turned - has its sketches standing on edge, which make no loft: they are turned back with it about
 * its middle, lofted upright, and the new body is turned as the old one was (Discussion #3164).
 */
export async function rebuildSketchLoft(original: WorkplaneShape, parts: readonly WorkplaneShape[]): Promise<SketchLoftResult> {
  const options = { smooth: original.sketchLoftSmooth };
  if (!tipped(original) || !parts.some(tipped)) return buildSketchLoftFromSelection(parts, options);
  const turn = quaternionForShape(original);
  const middle = new THREE.Vector3(original.x, (original.elevation ?? 0) + original.height / 2, original.z);
  const back = turn.clone().invert();
  const result = await buildSketchLoftFromSelection(parts.map((part) => ({ ...part, ...rotatedGeometryShapePatch(part, back, middle) })), options);
  return result.group ? { group: canonicalizeShape({ ...result.group, ...rotatedGeometryShapePatch(result.group, turn, middle) }) } : result;
}

/** The loft of sketch bodies, as a group holding them; the same for the button, Edit group and the MCP. */
export async function buildSketchLoftFromSelection(shapes: readonly WorkplaneShape[], options: { smooth?: boolean } = {}): Promise<SketchLoftResult> {
  const parts = sketchLoftParts(shapes);
  if (!parts.ok) return { group: null, failureNotice: parts.reason };
  const bodies = parts.sections.map(({ body }) => body);
  const smooth = Boolean(options.smooth) && bodies.length > 2;
  try {
    const body = await cadShapeFromSketchLoft(
      await Promise.all(parts.sections.map(({ body: part, y }) => loftSection(part as WorkplaneShape & { sketchProfile: SketchProfile }, y))),
      smooth,
    );
    const group = canonicalizeShape({
      ...body,
      id: createLocalId("loft"),
      name: t("loft.name"),
      color: bodies[0].color,
      hole: false,
      locked: false,
      hidden: false,
      groupOperation: "loft",
      ...(smooth ? { sketchLoftSmooth: true } : {}),
      groupedBaseWidth: body.width,
      groupedBaseDepth: body.depth,
      groupedBaseHeight: body.height,
      groupedShapes: bodies.map((part) => cloneAsGroupChild(part, body.x, body.z, body.elevation ?? 0)),
    });
    return { group: withSharedSeeThrough(group, bodies) };
  } catch (error) {
    return { group: null, failureNotice: localizedThrownError(error, t("status.loftFailed")) };
  }
}
