import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import { textLetterOffset } from "@/lib/textGeometry";
import type { TagCable, WorkplaneShape } from "@/types/layerling";

/**
 * A cable channel along the underside of a name tag (Discussion #2887): pressed onto a USB or network cable, the tag
 * holds on to it. The channel runs the whole length of the tag under the middle of its letters. Its section is a circle
 * of the cable's diameter and the printer's play, cut off at the underside where the opening is `grip` narrower than the
 * cable, so the cable snaps in through it. Above the circle the channel ends in a 45 degree point (a teardrop), so the
 * tag prints flat on its underside, letters up, without supports. The bottom layer is made as thick as the channel and
 * a roof over it need (tagCableThickness); the layers above stay as they are.
 */

/** The cable's diameter to begin with, in mm: a usual USB cable. */
export const DEFAULT_TAG_CABLE_DIAMETER = 4;
/** The thinnest and thickest cable: a thin charging cable, a Cat6A network cable. */
export const MIN_TAG_CABLE_DIAMETER = 2;
export const MAX_TAG_CABLE_DIAMETER = 10;
/** How much narrower than the cable the opening is to begin with, in mm. */
export const DEFAULT_TAG_CABLE_GRIP = 1;
/** The least grip: below it the channel's edges stand almost upright under the cable and do not hold it (a test print). */
export const MIN_TAG_CABLE_GRIP = 0.6;
/**
 * The least grip for this cable: MIN_TAG_CABLE_GRIP, or more on a thick cable, so that the channel's edges always turn in
 * under the cable by 30 degrees from upright at least (where the circle meets the underside).
 */
export function minTagCableGrip(diameter: number, play = 0) {
  const needed = diameter - Math.cos(Math.PI / 6) * (diameter + play);
  return Math.max(MIN_TAG_CABLE_GRIP, Math.ceil(needed * 10 - 1e-9) / 10);
}
/** The most grip: a third of the cable, beyond that it no longer goes in. */
export const maxTagCableGrip = (diameter: number) => Math.round((diameter / 3) * 10) / 10;
/** The material kept over the channel's point, in mm: three print layers of 0.4 mm. */
export const TAG_CABLE_ROOF = 1.2;

const round = (value: number) => Math.round(value * 1000) / 1000;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A channel as stored, with every value inside its range; null when there is none or it is broken. */
export function normalizeTagCable(value: unknown): TagCable | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<TagCable>;
  if (![raw.diameter, raw.grip, raw.play].every((entry) => typeof entry === "number" && Number.isFinite(entry))) return null;
  const diameter = clamp(raw.diameter!, MIN_TAG_CABLE_DIAMETER, MAX_TAG_CABLE_DIAMETER);
  const play = clamp(raw.play!, 0, 1);
  return { diameter: round(diameter), grip: round(clamp(raw.grip!, minTagCableGrip(diameter, play), maxTagCableGrip(diameter))), play: round(play) };
}

/** The channel's section: radius, and how high its circle's middle stands over the underside. */
function channelSection(cable: TagCable) {
  const radius = (cable.diameter + cable.play) / 2;
  const opening = Math.max(0.2, cable.diameter - cable.grip);
  const middle = Math.sqrt(Math.max(0, radius * radius - (opening / 2) ** 2));
  return { radius, opening, middle, top: middle + radius * Math.SQRT2 };
}

/** The section's numbers for the exact body (stepExport): the circle and its middle's height over the underside. */
export function tagCableCircle(cable: TagCable) {
  const { radius, middle } = channelSection(cable);
  return { radius, middle };
}

/** How thick the bottom layer has to be for the channel, its point and the roof over it, in mm; `pocket`: a flat inlay's pocket in its top. */
export function tagCableThickness(cable: TagCable, pocket = 0): number {
  return round(channelSection(cable).top + TAG_CABLE_ROOF + pocket);
}

/** The opening in the underside, in mm, as the card shows it. */
export function tagCableOpening(cable: TagCable): number {
  return round(channelSection(cable).opening);
}

/** The section as a polygon in the plane across the channel: (across, up), the underside at up = 0. */
export function tagCableOutline(cable: TagCable, segments = 48): [number, number][] {
  const { radius, middle } = channelSection(cable);
  const points: [number, number][] = [];
  // From the point at the top round the circle and back: the 45 degree sides meet the circle at 45 degrees from its top.
  points.push([0, middle + radius * Math.SQRT2]);
  for (let step = 0; step <= segments; step += 1) {
    const angle = Math.PI * 0.75 + (step / segments) * Math.PI * 1.5;
    points.push([radius * Math.cos(angle), middle + radius * Math.sin(angle)]);
  }
  // Below the underside: cut away under it, so the opening is clean (the cutter reaches 1 mm below).
  const clipped = points.map(([x, y]) => [x, Math.max(y, -1)] as [number, number]);
  return clipped.reverse();
}

/** A closed geometry as the kernel's solid; null when it is not one. */
function solidOf(runtime: ManifoldToplevel, geometry: THREE.BufferGeometry) {
  const plain = new THREE.BufferGeometry();
  plain.setAttribute("position", geometry.getAttribute("position").clone());
  if (geometry.getIndex()) plain.setIndex(geometry.getIndex()!.clone());
  const merged = mergeVertices(plain, 1e-5);
  plain.dispose();
  const position = merged.getAttribute("position");
  const index = merged.getIndex();
  const vertProperties = new Float32Array(position.count * 3);
  for (let vertex = 0; vertex < position.count; vertex += 1) {
    vertProperties[vertex * 3] = position.getX(vertex);
    vertProperties[vertex * 3 + 1] = position.getY(vertex);
    vertProperties[vertex * 3 + 2] = position.getZ(vertex);
  }
  const triVerts = index ? new Uint32Array(index.array) : Uint32Array.from({ length: position.count }, (_, vertex) => vertex);
  merged.dispose();
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  if (solid.status() !== "NoError") {
    solid.delete();
    return null;
  }
  return solid;
}

/**
 * A name tag layer's geometry (in the shape's own frame, the underside its lowest point) with the cable channel cut
 * along it, under the letters' middle. The same geometry when the shape has no channel, the kernel is not loaded or
 * the cut fails, so a tag is never lost to it.
 */
export function withTagCableChannel(runtime: ManifoldToplevel | null, shape: WorkplaneShape, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const cable = normalizeTagCable(shape.textCable);
  if (!cable || !runtime || shape.textCurved || shape.textVertical) return geometry;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const length = box.max.x - box.min.x + 2;
  const across = textLetterOffset(shape).z;
  const made: { delete: () => void }[] = [];
  try {
    const solid = solidOf(runtime, geometry);
    if (!solid) return geometry;
    made.push(solid);
    // The section lies in the kernel's x/y plane and is extruded along its z; turned a quarter round y, that is the tag's x.
    const section = new runtime.CrossSection([tagCableOutline(cable).map(([x, y]) => [-x, y] as [number, number])], "NonZero");
    made.push(section);
    const bar = section.extrude(length);
    made.push(bar);
    const turned = bar.rotate([0, 90, 0]);
    made.push(turned);
    const cutter = turned.translate([box.min.x - 1, box.min.y, across]);
    made.push(cutter);
    const cut = solid.subtract(cutter);
    made.push(cut);
    if (cut.status() !== "NoError") return geometry;
    if (cut.numTri() < 1) {
      // Back-text fill completely inside the channel opening is legitimately gone (matching STEP); do not return uncut fill.
      if (!shape.textBackFill) return geometry;
      geometry.dispose();
      const empty = new THREE.BoxGeometry(0.001, 0.001, 0.001);
      empty.computeBoundingBox();
      return empty;
    }
    const mesh = cut.getMesh();
    const positions = new Float32Array(mesh.numVert * 3);
    for (let vertex = 0; vertex < mesh.numVert; vertex += 1) {
      positions[vertex * 3] = mesh.vertProperties[vertex * mesh.numProp];
      positions[vertex * 3 + 1] = mesh.vertProperties[vertex * mesh.numProp + 1];
      positions[vertex * 3 + 2] = mesh.vertProperties[vertex * mesh.numProp + 2];
    }
    const indexed = new THREE.BufferGeometry();
    indexed.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    indexed.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
    const result = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
    indexed.dispose();
    result.computeBoundingBox();
    geometry.dispose();
    return result;
  } catch (error) {
    noteManifoldFault(error);
    return geometry;
  } finally {
    made.forEach(freeManifold);
  }
}
