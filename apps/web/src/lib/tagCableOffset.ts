import * as THREE from "three";
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles } from "@/lib/cadSolidHandles";
import { tagCableCircle } from "@/lib/tagCable";
import type { ShellEdges, TagCable } from "@/types/layerling";

/*
 * Offset of a name tag with a cable channel (Discussion #2887). The CAD kernel's own offset does not come to an end on
 * most of them: letters and channel together are some eighty faces, many of them slivers. But such a tag is two straight
 * bodies laid through each other, its outline as high as it is and the section across the channel as long as it is, and
 * the offset of what two bodies share is what their offsets share. So the outline grows as that of any flat body does
 * (outlineOffset.ts), and the section across the channel is worked out here, line by line. Where a wall of the outline
 * meets the channel or the top the edge stays sharp, as the rims do there: more room than asked for, never less.
 */

/** A point of the section: `z` across the channel from its middle, `y` up from the underside of the offset body. */
type SectionPoint = { z: number; y: number };

/** The channel in the offset body, seen along its length. */
export type CableSection = {
  /** How high the offset body is. */
  height: number;
  /** Open to the underside: the outline then starts and ends there. Else a tunnel, its outline closed. */
  open: boolean;
  start: SectionPoint;
  /** Straight to `to`, or in an arc with its middle at `via`. */
  steps: { to: SectionPoint; via?: SectionPoint }[];
};

/** Where the channel lies in the body, for both kernels: along x, its middle at `z`, the underside on top if turned over. */
export type CableCut = { section: CableSection; z: number; turnedOver: boolean };

/** An opening or a tunnel narrower than twice this is closed up, in mm. */
const HAIRLINE = 0.01;
/** As far as a sharp corner may run out, times the distance (outlineOffset.ts, MITER_LIMIT). */
const MITER_LIMIT = 4;

/**
 * The section of a tag `height` high with this channel, grown or shrunk by `distance`; "gone" when the channel closes up,
 * null when it is not to be had this way: a shrunk tag whose channel would come through its top.
 *
 * The channel is a circle that a tangent on either side at 45 degrees closes to a point on top; the underside cuts it off
 * below. Grown, the circle and the tangents move inwards, and the two lips the underside leaves get an edge round them, or
 * with sharp edges run on to a point where circle and underside still meet.
 *
 * With `sideways` the body keeps its height: the same section, cut off level with the old underside and top. Shrunk that
 * way by nothing, with sharp edges, it is the channel as it is.
 */
export function offsetCableSection(cable: TagCable, height: number, distance: number, shrink: boolean, edges: ShellEdges, sideways = false): CableSection | "gone" | null {
  const { radius, middle } = tagCableCircle(cable);
  // The offset body's underside and top, over the old underside.
  const low = sideways ? 0 : shrink ? distance : -distance;
  const high = sideways ? height : shrink ? height - distance : height + distance;
  if (!(high - low > HAIRLINE) || !(distance > 0 || (distance === 0 && shrink && sideways && edges === "sharp"))) return null;
  // A channel that already reaches or breaks through the top splits the tag open there; the closed-roof section does not fit.
  if (middle + radius * Math.SQRT2 >= height - HAIRLINE) return null;
  const lifted = (point: SectionPoint): SectionPoint => ({ z: point.z, y: point.y - low });
  const mirrored = (point: SectionPoint): SectionPoint => ({ z: -point.z, y: point.y });
  const round = shrink ? radius + distance : radius - distance;
  if (round <= HAIRLINE) return "gone";
  const side = round * Math.SQRT1_2;
  const right = { z: side, y: middle + side };
  // Half way round the circle from its right 45 degree point to a point below.
  const between = (from: SectionPoint, to: SectionPoint, center: SectionPoint, size: number): SectionPoint => {
    const a = Math.atan2(from.y - center.y, from.z - center.z);
    let b = Math.atan2(to.y - center.y, to.z - center.z);
    // Always the short way: no arc here is more than half a circle.
    if (b - a > Math.PI) b -= 2 * Math.PI;
    if (a - b > Math.PI) b += 2 * Math.PI;
    return { z: center.z + size * Math.cos((a + b) / 2), y: center.y + size * Math.sin((a + b) / 2) };
  };
  const center = { z: 0, y: middle };
  // From the top down the right side: the point, or for a shrunk body with round edges the arc over it.
  const down: { to: SectionPoint; via?: SectionPoint }[] = [];
  let top: SectionPoint = { z: 0, y: middle + round * Math.SQRT2 };
  if (shrink && edges !== "sharp") {
    const tip = { z: 0, y: middle + radius * Math.SQRT2 };
    top = { z: 0, y: tip.y + distance };
    const from = { z: distance * Math.SQRT1_2, y: tip.y + distance * Math.SQRT1_2 };
    down.push({ to: from, via: between(top, from, tip, distance) });
  }
  if (top.y > high - HAIRLINE) return null;
  down.push({ to: right });
  let open = true;
  if (shrink) {
    if (low >= right.y - HAIRLINE) return null;
    const foot = { z: Math.sqrt(Math.max(0, round * round - (middle - low) ** 2)), y: low };
    if (!(foot.z > HAIRLINE)) return null;
    down.push({ to: foot, via: between(right, foot, center, round) });
  } else {
    const lip = { z: Math.sqrt(Math.max(0, radius * radius - middle * middle)), y: 0 };
    const reach = round * round - (middle + distance) ** 2;
    const sharp = reach > 0 ? Math.sqrt(reach) : 0;
    if (edges === "sharp" && sharp > HAIRLINE && Math.hypot(lip.z - sharp, distance) <= MITER_LIMIT * distance) {
      // The channel's side runs on down to the new underside.
      const foot = { z: Math.sqrt(Math.max(0, round * round - (middle - low) ** 2)), y: low };
      down.push({ to: foot, via: between(right, foot, center, round) });
    } else {
      // The circle ends beside the lip, and an arc round the lip goes on from there.
      const beside = { z: (lip.z * round) / radius, y: (middle * distance) / radius };
      down.push({ to: beside, via: between(right, beside, center, round) });
      open = lip.z - distance > HAIRLINE;
      if (open) {
        const foot = sideways ? { z: lip.z - distance, y: low } : { z: lip.z, y: low };
        down.push({ to: foot, via: between(beside, foot, lip, distance) });
      } else {
        // The arcs round the two lips meet under the channel, in a point; a hair apart where they would run along each other.
        const z = distance - lip.z > 0.05 ? 0 : HAIRLINE;
        const meeting = { z, y: Math.sqrt(Math.max(0, distance * distance - (lip.z - z) ** 2)) };
        // The tunnel would touch the underside, with nothing under it.
        if (meeting.y - low <= HAIRLINE) return null;
        down.push({ to: meeting, via: between(beside, meeting, lip, distance) });
      }
    }
  }
  // Up the left side, over the top and down the right one.
  const last = down[down.length - 1].to;
  const up: CableSection["steps"] = [];
  for (let index = down.length - 1; index >= 0; index -= 1) {
    const to = index > 0 ? down[index - 1].to : top;
    const via = down[index].via;
    up.push({ to: lifted(mirrored(to)), ...(via ? { via: lifted(mirrored(via)) } : {}) });
  }
  const steps = [...up, ...down.map(({ to, via }) => ({ to: lifted(to), ...(via ? { via: lifted(via) } : {}) }))];
  return { height: high - low, open, start: lifted(mirrored(last)), steps };
}

/** The steps an arc is drawn in: about 2.5 degrees each. */
const ARC_STEP = Math.PI / 72;

/** The channel's outline as points, its arcs in short straight pieces with every point on the arc. */
export function cableSectionRing(section: CableSection): [number, number][] {
  const ring: [number, number][] = [[section.start.z, section.start.y]];
  let from = section.start;
  for (const { to, via } of section.steps) {
    if (via) {
      // The circle through the three points.
      const ax = via.z - from.z, ay = via.y - from.y, bx = to.z - from.z, by = to.y - from.y;
      const cross = 2 * (ax * by - ay * bx);
      const aa = ax * ax + ay * ay;
      const bb = bx * bx + by * by;
      const cz = from.z + (by * aa - ay * bb) / cross;
      const cy = from.y + (ax * bb - bx * aa) / cross;
      const size = Math.hypot(from.z - cz, from.y - cy);
      const first = Math.atan2(from.y - cy, from.z - cz);
      const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
      const half = turn(Math.atan2(via.y - cy, via.z - cz) - first);
      const whole = 2 * half;
      const count = Math.max(2, Math.ceil(Math.abs(whole) / ARC_STEP));
      for (let index = 1; index < count; index += 1) ring.push([cz + size * Math.cos(first + (whole * index) / count), cy + size * Math.sin(first + (whole * index) / count)]);
    }
    ring.push([to.z, to.y]);
    from = to;
  }
  // The point where a tunnel's outline closes is there twice.
  if (!section.open && Math.hypot(ring[0][0] - from.z, ring[0][1] - from.y) <= 1e-6) ring.pop();
  // Open to the underside it reaches past it, so the cut goes clean through.
  if (section.open) ring.push([from.z, -1], [section.start.z, -1]);
  return ring;
}

/**
 * The offset outline's prism of the mesh kernel less the channel: the prism lies as `CrossSection.extrude` makes it, the
 * body's z along the kernel's y and its height along the kernel's z. Everything made is handed to `keep`.
 */
export function cutCableFromPrism(runtime: ManifoldToplevel, keep: <T extends { delete(): void }>(item: T) => T, prism: ReturnType<CrossSection["extrude"]>, cut: CableCut, minX: number, maxX: number) {
  const { section, z, turnedOver } = cut;
  const ring = cableSectionRing(section).map(([across, up]) => [across, turnedOver ? section.height - up : up] as [number, number]);
  const area = ring.reduce((sum, [ax, ay], index) => {
    const [bx, by] = ring[(index + 1) % ring.length];
    return sum + ax * by - ay * bx;
  }, 0);
  const across = keep(new runtime.CrossSection([area > 0 ? ring : [...ring].reverse()], "Positive"));
  const bar = keep(across.extrude(maxX - minX + 2));
  // Its length along x, across along y, up along z.
  const laid = keep(bar.transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, minX - 1, z, 0, 1]));
  return keep(prism.subtract(laid));
}

/**
 * Whether the grown tag reaches further from the old one than its corners run out, near the channel. Where a wall of the
 * outline runs along inside the channel, as the bar of a bare letter does, both grow towards each other over a place
 * where the old body has nothing, and a fin is left standing there. `old` are the old body's triangles and `grown` the
 * new one's corners, both with the old underside's channel middle at `z`.
 */
export function growsPastItsCorners(old: ArrayLike<number>, grown: ArrayLike<number>, z: number, reach: number, limit: number): boolean {
  const triangle = new THREE.Triangle();
  const point = new THREE.Vector3();
  const nearest = new THREE.Vector3();
  const { boxes, items, starts, sliceAt } = trianglesNear(old, z, reach, limit);
  for (let at = 0; at + 2 < grown.length; at += 3) {
    if (Math.abs(grown[at + 2] - z) > reach) continue;
    point.set(grown[at], grown[at + 1], grown[at + 2]);
    const slice = sliceAt(grown[at]);
    let found = false;
    for (let entry = starts[slice]; entry < starts[slice + 1] && !found; entry += 1) {
      const box = items[entry] * 6;
      if (
        boxes[box] - grown[at] > limit || grown[at] - boxes[box + 3] > limit ||
        boxes[box + 1] - grown[at + 1] > limit || grown[at + 1] - boxes[box + 4] > limit ||
        boxes[box + 2] - grown[at + 2] > limit || grown[at + 2] - boxes[box + 5] > limit
      ) continue;
      const from = items[entry] * 9;
      triangle.a.fromArray(old, from);
      triangle.b.fromArray(old, from + 3);
      triangle.c.fromArray(old, from + 6);
      found = triangle.closestPointToPoint(point, nearest).distanceTo(point) <= limit;
    }
    if (!found) return true;
  }
  return false;
}

/** At most so many slices along the body: a triangle as long as the body is listed in each. */
const MAX_SLICES = 256;

/**
 * The triangles by slices along x, each listed in all it is within `limit` of, and none that lies further than `limit`
 * from the strip `reach` either side of `z`. A slice only leaves out what the test of the boxes would (a hair more is
 * kept, for the rounding), so asking the triangles of a corner's slice gives the answer that asking all of them does.
 */
function trianglesNear(old: ArrayLike<number>, z: number, reach: number, limit: number) {
  const count = Math.floor(old.length / 9);
  const boxes = new Float64Array(count * 6);
  let low = Infinity;
  let high = -Infinity;
  for (let index = 0; index < count; index += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      const a = old[index * 9 + axis], b = old[index * 9 + 3 + axis], c = old[index * 9 + 6 + axis];
      boxes[index * 6 + axis] = Math.min(a, b, c);
      boxes[index * 6 + 3 + axis] = Math.max(a, b, c);
    }
    low = Math.min(low, boxes[index * 6]);
    high = Math.max(high, boxes[index * 6 + 3]);
  }
  const wide = limit + 1e-6 * (1 + Math.abs(z) + reach + limit + (high > low ? high - low + Math.abs(low) : 0));
  const slices = high > low ? Math.min(MAX_SLICES, Math.max(1, Math.ceil((high - low) / limit) || 1)) : 1;
  // Numbers that are none fall into the first slice.
  const sliceAt = (x: number) => Math.min(slices - 1, Math.max(0, Math.floor(((x - low) / (high - low)) * slices))) || 0;
  const inStrip = (index: number) => !(boxes[index * 6 + 2] - (z + reach) > wide || z - reach - boxes[index * 6 + 5] > wide);
  const starts = new Uint32Array(slices + 1);
  for (let index = 0; index < count; index += 1) {
    if (!inStrip(index)) continue;
    for (let slice = sliceAt(boxes[index * 6] - wide), last = sliceAt(boxes[index * 6 + 3] + wide); slice <= last; slice += 1) starts[slice] += 1;
  }
  for (let slice = 1; slice <= slices; slice += 1) starts[slice] += starts[slice - 1];
  const items = new Uint32Array(starts[slices]);
  // Each slice is filled from its end down, which leaves `starts` where it begins.
  for (let index = count - 1; index >= 0; index -= 1) {
    if (!inStrip(index)) continue;
    for (let slice = sliceAt(boxes[index * 6] - wide), last = sliceAt(boxes[index * 6 + 3] + wide); slice <= last; slice += 1) items[(starts[slice] -= 1)] = index;
  }
  return { boxes, items, starts, sliceAt };
}

/** How much higher than the body the outline is pulled up at either end for cableTagSolid. */
export const CABLE_OVERHANG = 1;

/**
 * The same in the exact kernel, y up. `build` pulls the offset outline up from 0 to a height. With the channel open to the
 * underside the outline is pulled up past both ends and cut with the whole section, underside and top included: the round
 * lips run into the underside there without a seam, which a cut along that plane would have to find again.
 */
export function cableTagSolid(cad: OcctKernel, build: (height: number) => ShapeHandle, cut: CableCut, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): ShapeHandle {
  const { section, z, turnedOver } = cut;
  const x = bounds.minX - 1;
  const at = (point: SectionPoint) => ({ x, y: turnedOver ? section.height - point.y : point.y, z: z + point.z });
  return withSolidHandles(cad, (own) => {
    const edges: ShapeHandle[] = [];
    let from = section.start;
    for (const { to, via } of section.steps) {
      edges.push(own(via ? cad.makeArcEdge(at(from), at(via), at(to)) : cad.makeLineEdge(at(from), at(to))));
      from = to;
    }
    const line = (a: SectionPoint, b: SectionPoint) => edges.push(own(cad.makeLineEdge(at(a), at(b))));
    if (section.open) {
      const left = bounds.minZ - z - 1;
      const right = bounds.maxZ - z + 1;
      const corners = [from, { z: right, y: 0 }, { z: right, y: section.height }, { z: left, y: section.height }, { z: left, y: 0 }, section.start];
      corners.slice(1).forEach((corner, index) => line(corners[index], corner));
    } else {
      if (Math.hypot(from.z - section.start.z, from.y - section.start.y) > 1e-6) line(from, section.start);
    }
    const bar = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), bounds.maxX - bounds.minX + 2, 0, 0));
    let result: ShapeHandle;
    if (section.open) {
      const tall = own(cad.translate(own(build(section.height + 2 * CABLE_OVERHANG)), 0, -CABLE_OVERHANG, 0));
      result = own(cad.common(tall, bar));
    } else {
      result = own(cad.cut(own(build(section.height)), bar));
    }
    const solids = cad.isSolid(result) ? 1 : cad.subShapeCount(result, "solid");
    if (solids < 1 || !cad.isValid(result) || !(cad.getVolume(result) > 0)) throw new Error("the channel could not be cut");
    return result;
  });
}
