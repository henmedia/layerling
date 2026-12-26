import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { marbleTrackLayout, marbleTrackPoint, type MarbleTrackFields, type MarbleTrackLayout } from "@/lib/marbleTrack";

/*
 * The marble track's display mesh, a closed surface in one piece: the cross-section at every step along the track,
 * joined to the next, and the two end faces with the pins' holes let into them.
 */

type Section = { u: number; v: number };
type Point = [number, number, number];

/** How far a chord may lie off its arc, in millimetres. */
const CHORD_ERROR = 0.02;
const PIN_SEGMENTS = 24;

/** The even number of steps that turns `angle` of a circle within the chord error. */
function arcSteps(radius: number, angle: number, least: number, most: number) {
  const step = 2 * Math.acos(Math.max(0, 1 - CHORD_ERROR / radius));
  return Math.min(most, Math.max(least, 2 * Math.ceil(angle / step / 2)));
}

/** The cross-section, counterclockwise with u to the side and v up, its underside's two corners first. */
export function marbleTrackSection(layout: MarbleTrackLayout): Section[] {
  const { width, sectionHeight: top, channel, settings } = layout;
  const half = width / 2;
  const c = channel / 2;
  const groove: Section[] = [];
  if (settings.marbleTrackFloor === "flat") {
    groove.push({ u: c, v: top }, { u: c, v: settings.marbleTrackWall }, { u: -c, v: settings.marbleTrackWall }, { u: -c, v: top });
  } else {
    const steps = arcSteps(c, Math.PI, 16, 48);
    for (let i = 0; i <= steps; i += 1) {
      const turn = (Math.PI * i) / steps;
      groove.push(i === 0 ? { u: c, v: top } : i === steps ? { u: -c, v: top } : { u: c * Math.cos(turn), v: top - c * Math.sin(turn) });
    }
  }
  return [{ u: -half, v: 0 }, { u: half, v: 0 }, { u: half, v: top }, ...groove, { u: -half, v: top }];
}

/** The steps along the track, from its upper end: millimetres on a straight one, radians round a curve, with every quarter turn among them. */
function stationsOf(layout: MarbleTrackLayout) {
  if (!layout.curved) return [0, layout.run];
  const perQuarter = arcSteps(layout.radius + layout.width / 2, Math.PI / 2, 12, 48);
  const step = Math.PI / 2 / perQuarter;
  const stations = [0];
  for (let i = 1; i * step < layout.angle - step * 1e-3; i += 1) stations.push(i * step);
  stations.push(layout.angle);
  return stations;
}

type Sized = MarbleTrackFields & { width?: number; depth?: number; height?: number; size?: number };

/** The track's triangles in the shape's frame, nine numbers each: standing on y = 0, centred in x and z. */
export function marbleTrackTriangles(shape: Sized): Float32Array {
  const layout = marbleTrackLayout(shape);
  const { drop, curved, radius, slope, solid, pins, bounds, sectionHeight } = layout;
  const section = marbleTrackSection(layout);
  const stations = stationsOf(layout);
  const n = section.length;
  // Sideways is outwards on a curve. On a left turn that is the runner's right, as on a straight track; on a right turn it is their left.
  const mirrored = curved && layout.settings.marbleTrackTurn === "right";
  const floorAt = (at: number) => (at === stations[stations.length - 1] ? 0 : drop - slope * (curved ? radius * at : at));
  const place = (at: number, { u, v }: Section): Point => {
    const { x, z } = marbleTrackPoint(layout, at, u);
    return [x, floorAt(at) + v, z];
  };
  const rings = stations.map((at) => section.map((point, index): Point => {
    const placed = place(at, point);
    return solid && index < 2 ? [placed[0], 0, placed[2]] : placed;
  }));
  const middle = { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 };
  const natural = { width: bounds.maxX - bounds.minX, depth: bounds.maxZ - bounds.minZ, height: drop + sectionHeight };
  const ratio = (box: number | undefined, own: number) => (typeof box === "number" && Number.isFinite(box) && box > 0 ? box / own : 1);
  const scale = [ratio(shape.width ?? shape.size, natural.width), ratio(shape.height, natural.height), ratio(shape.depth ?? shape.size, natural.depth)];
  const out: number[] = [];
  const put = ([x, y, z]: Point) => out.push((x - middle.x) * scale[0], y * scale[1], (z - middle.z) * scale[2]);
  const triangle = (a: Point, b: Point, c: Point) => {
    put(a);
    if (mirrored) {
      put(c);
      put(b);
    } else {
      put(b);
      put(c);
    }
  };
  for (let ring = 0; ring + 1 < rings.length; ring += 1) {
    const [from, to] = [rings[ring], rings[ring + 1]];
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      // A sloping curve's strips are twisted: the floor and the underside are split along the same diagonal, or the floor between them comes out thinner.
      if (section[j].u < section[i].u) {
        triangle(from[i], to[i], from[j]);
        triangle(to[i], to[j], from[j]);
      } else {
        triangle(from[i], to[j], from[j]);
        triangle(from[i], to[i], to[j]);
      }
    }
  }
  for (const upper of [true, false]) {
    const at = upper ? 0 : stations[stations.length - 1];
    const ring = rings[upper ? 0 : rings.length - 1];
    const floor = floorAt(at);
    const outline = section.map(({ u, v }, index) => new THREE.Vector2(u, solid && index < 2 ? -floor : v));
    // Seen from outside the upper end, the section runs clockwise.
    const cap = (a: Point, b: Point, c: Point) => (upper ? triangle(a, b, c) : triangle(a, c, b));
    const holes = pins
      ? [-pins.offset, pins.offset].map((offset) => Array.from({ length: PIN_SEGMENTS }, (_, i) => {
          const turn = (-2 * Math.PI * i) / PIN_SEGMENTS;
          return new THREE.Vector2(offset + pins.radius * Math.cos(turn), pins.height + pins.radius * Math.sin(turn));
        }))
      : [];
    const mouths = holes.map((hole) => hole.map(({ x, y }) => place(at, { u: x, v: y })));
    const points = [ring, ...mouths].flat();
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, holes)) cap(points[a], points[b], points[c]);
    if (!pins) continue;
    // Straight into the piece, square to its end.
    const heading = curved ? at : 0;
    const inwards = upper ? pins.depth : -pins.depth;
    const step = { x: Math.cos(heading) * inwards, z: Math.sin(heading) * inwards * (curved && !mirrored ? -1 : 1) };
    for (const mouth of mouths) {
      const bottom = mouth.map(([x, y, z]): Point => [x + step.x, y, z + step.z]);
      for (let i = 0; i < PIN_SEGMENTS; i += 1) {
        const j = (i + 1) % PIN_SEGMENTS;
        cap(mouth[j], mouth[i], bottom[i]);
        cap(mouth[j], bottom[i], bottom[j]);
        if (i > 0 && j > 0) cap(bottom[0], bottom[j], bottom[i]);
      }
    }
  }
  return Float32Array.from(out);
}

/** The track as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createMarbleTrackGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(marbleTrackTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
