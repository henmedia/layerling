import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { flareOutlineLoop } from "@/lib/cadProfileExtrusion";
import { roundSideCount } from "@/lib/roundSideCount";
import { shapeFlare, type ShapeFlare } from "@/lib/shapeFlare";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

type Point = { x: number; z: number };

/** How many rings a fillet's quarter round is drawn with; a chamfer is one straight step. */
export const FLARE_FILLET_STEPS = 8;

/**
 * The outline sampled into corners: lines as they are, each arc in steps of at most one side of a round shape of
 * `sides` corners all round, so a flared cylinder is drawn as finely as a plain one. Counter-clockwise seen from
 * above (+x right, +z towards the viewer turned to -z up), the first corner not repeated at the end.
 */
export function sampledFlareOutline(loop: CadModifierProfileLoop, sides: number): Point[] {
  const points: Point[] = [{ x: loop.x, z: loop.z }];
  for (const segment of loop.segments) {
    if (segment.kind === "arc") {
      const sweep = segment.end - segment.start;
      const steps = Math.max(1, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * Math.max(3, sides)));
      for (let step = 1; step <= steps; step += 1) {
        const angle = segment.start + (sweep * step) / steps;
        points.push({ x: segment.cx + segment.rx * Math.cos(angle), z: segment.cz + segment.rz * Math.sin(angle) });
      }
    } else {
      points.push({ x: segment.x, z: segment.z });
    }
  }
  // Drop corners that fall on the one before (an arc ending where a line starts, the loop closing on its start).
  const kept: Point[] = [];
  for (const point of points) {
    const last = kept[kept.length - 1];
    if (!last || Math.hypot(point.x - last.x, point.z - last.z) > 1e-9) kept.push(point);
  }
  while (kept.length > 1 && Math.hypot(kept[0].x - kept[kept.length - 1].x, kept[0].z - kept[kept.length - 1].z) <= 1e-9) kept.pop();
  // Counter-clockwise in x/z (positive area): the walls' outward side is then on the right of each edge.
  let area = 0;
  for (let index = 0; index < kept.length; index += 1) {
    const a = kept[index];
    const b = kept[(index + 1) % kept.length];
    area += a.x * b.z - b.x * a.z;
  }
  return area < 0 ? kept.reverse() : kept;
}

/**
 * For each corner the step outward per millimetre of flare: along the corner's two walls' outward normals, mitred, so
 * the walls each move out by exactly one millimetre and meet in a sharp corner again, as the kernel's fillet does.
 */
function mitreSteps(points: Point[]): Point[] {
  const count = points.length;
  const normals = points.map((point, index) => {
    const next = points[(index + 1) % count];
    const dx = next.x - point.x;
    const dz = next.z - point.z;
    const length = Math.hypot(dx, dz) || 1;
    // Counter-clockwise with positive area in x/z: outward is (dz, -dx).
    return { x: dz / length, z: -dx / length };
  });
  return points.map((_, index) => {
    const before = normals[(index - 1 + count) % count];
    const after = normals[index];
    const dot = before.x * after.x + before.z * after.z;
    const scale = 1 / Math.max(1e-6, 1 + dot);
    return { x: (before.x + after.x) * scale, z: (before.z + after.z) * scale };
  });
}

/** The heights the walls are drawn at and how far out each lies: from the foot up to the top. */
export function flareRings(height: number, flare: ShapeFlare): Array<{ y: number; out: number }> {
  const steps = flare.chamfer ? 1 : FLARE_FILLET_STEPS;
  const rings: Array<{ y: number; out: number }> = [];
  const quarter = (size: number, step: number) => {
    // Round the quarter circle about its middle, `size` out from the wall and `size` from the face, evenly by angle.
    const angle = (step / steps) * (Math.PI / 2);
    return flare.chamfer
      ? { along: (size * step) / steps, out: size - (size * step) / steps }
      : { along: size - size * Math.cos(angle), out: size - size * Math.sin(angle) };
  };
  if (flare.bottom > 0) {
    for (let step = 0; step <= steps; step += 1) {
      const { along, out } = quarter(flare.bottom, step);
      rings.push({ y: along, out });
    }
  } else {
    rings.push({ y: 0, out: 0 });
  }
  if (flare.top > 0) {
    for (let step = steps; step >= 0; step -= 1) {
      const { along, out } = quarter(flare.top, step);
      rings.push({ y: height - along, out });
    }
  } else {
    rings.push({ y: height, out: 0 });
  }
  // The foot's last ring and the top's first lie on the wall: where the two flares meet, they are one.
  return rings.filter((ring, index) => index === 0 || Math.abs(ring.y - rings[index - 1].y) > 1e-9 || Math.abs(ring.out - rings[index - 1].out) > 1e-9);
}

/**
 * The display and export mesh of a flared shape (shapeFlare.ts), in millimetres, standing on y = 0 and centred on the
 * outline's middle as the shape's own mesh is: the outline pushed up, run out at the foot and the top by the flare.
 * Null for a shape that has no flare.
 */
export function createFlaredShapeGeometry(shape: WorkplaneShape): THREE.BufferGeometry | null {
  const flare = shapeFlare(shape);
  const loop = flare ? flareOutlineLoop(shape) : null;
  if (!flare || !loop) return null;
  const outline = flareMeshOutline(shape, loop);
  if (outline.length < 3) return null;
  return flaredPrismGeometry(outline, shape.height, flare);
}

/**
 * The sampled outline of a flared shape. Only a cylinder or ellipse takes its own `sides` for the arcs: on a polygon
 * that number is its corners, and a triangle's rounded corner would be drawn as one straight chord.
 */
function flareMeshOutline(shape: WorkplaneShape, loop: CadModifierProfileLoop) {
  const own = shape.kind === "cylinder" || shape.kind === "ellipse" ? shape.sides : undefined;
  return sampledFlareOutline(loop, roundSideCount(own, shapeWidth(shape), shapeDepth(shape)));
}

/**
 * How far a flared shape reaches from its middle in x and z, in its own frame: its outline moved out by the larger
 * flare, mitred, so a sharp tip reaches further than the flare's size. The same both ways, so a mirrored shape is
 * held too. Null for a shape without a flare.
 */
export function flaredHalfExtents(shape: WorkplaneShape): { x: number; z: number } | null {
  const flare = shapeFlare(shape);
  const loop = flare ? flareOutlineLoop(shape) : null;
  if (!flare || !loop) return null;
  const outline = flareMeshOutline(shape, loop);
  if (outline.length < 3) return null;
  const steps = mitreSteps(outline);
  const out = Math.max(flare.bottom, flare.top);
  let x = 0;
  let z = 0;
  outline.forEach((point, index) => {
    x = Math.max(x, Math.abs(point.x + steps[index].x * out));
    z = Math.max(z, Math.abs(point.z + steps[index].z * out));
  });
  return { x, z };
}

/** The outline pushed up from y = 0 to `height` with the flare's rings, closed by a flat foot and top. */
export function flaredPrismGeometry(outline: Point[], height: number, flare: ShapeFlare): THREE.BufferGeometry {
  const steps = mitreSteps(outline);
  const rings = flareRings(height, flare);
  const count = outline.length;
  const positions: number[] = [];
  for (const ring of rings) {
    outline.forEach((point, index) => {
      positions.push(point.x + steps[index].x * ring.out, ring.y, point.z + steps[index].z * ring.out);
    });
  }
  const indices: number[] = [];
  for (let ring = 0; ring + 1 < rings.length; ring += 1) {
    const lower = ring * count;
    const upper = (ring + 1) * count;
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      // Seen from outside, counter-clockwise: lower, upper, then the next corner.
      indices.push(lower + index, upper + index, lower + next, lower + next, upper + index, upper + next);
    }
  }
  // Foot and top: fans round the outline's middle, each its own corner so the caps are flat-shaded.
  const centre = outline.reduce((sum, point) => ({ x: sum.x + point.x / count, z: sum.z + point.z / count }), { x: 0, z: 0 });
  const footCentre = positions.length / 3;
  positions.push(centre.x, rings[0].y, centre.z);
  const topCentre = positions.length / 3;
  positions.push(centre.x, rings[rings.length - 1].y, centre.z);
  const topRing = (rings.length - 1) * count;
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    indices.push(footCentre, index, next);
    indices.push(topCentre, topRing + next, topRing + index);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  // Round walls and the fillet's rings are shaded smoothly; the caps, a chamfer and real corners keep their edge.
  const shaded = toCreasedNormals(geometry, THREE.MathUtils.degToRad(25));
  if (shaded !== geometry) geometry.dispose();
  return shaded;
}
