import * as THREE from "three";
import { boxFrameArcSteps, createBoxFrameGeometry, type BoxFrame } from "@/lib/boxFrame";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { weldFlatScaled } from "@/lib/gridWeld";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";

/**
 * The frame of a box or Rounded box whose top or bottom is rounded (`frame.ends`) or whose openings from the front and
 * the side have rounded corners (`frame.sideRadii`): the (Rounded) box as it is drawn, less the three openings, each
 * with its corners rounded, cut with the mesh kernel (Manifold). Such surfaces cross each other, which the frame's
 * blocks (createBoxFrameGeometry) cannot draw. Until the kernel has loaded, and without either, it is the frame of
 * blocks; the drawing is built again once the kernel is there (shapeGeometrySignature counts manifoldRevision for it).
 * The exact body is the CAD kernel's (cadBoxFrame.ts). Built standing on y = 0, `width` along x, `depth` along z.
 */
export function boxFrameNeedsMeshKernel(frame: BoxFrame) {
  return Boolean(frame.ends || frame.sideRadii);
}

export function createBoxFrameWithEndsGeometry(width: number, height: number, depth: number, frame: BoxFrame, roundedBoxQuality?: number): THREE.BufferGeometry {
  if (!boxFrameNeedsMeshKernel(frame)) return createBoxFrameGeometry(width, height, depth, frame, roundedBoxQuality);
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    requestManifoldRuntime();
    return createBoxFrameGeometry(width, height, depth, frame, roundedBoxQuality);
  }
  const arcSteps = (radius: number) => boxFrameArcSteps(radius, frame, roundedBoxQuality);
  const made: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(value: T) => (made.push(value), value);
  try {
    const [top, bottom] = frame.ends ?? [0, 0];
    // A Rounded box with flat ends may have its own radius at each corner, as it is drawn.
    const base = createRoundedBoxGeometry({
      width,
      depth,
      height,
      cornerFillet: frame.radii?.[0] ?? 0,
      ...(frame.ends ? {} : { cornerFillets: frame.radii ?? [0, 0, 0, 0] }),
      topBottomFillet: top,
      bottomFillet: bottom,
      roundedBoxQuality,
    });
    let body = keep(manifoldOfGeometry(runtime, base));
    base.dispose();
    const reach = Math.max(width, depth, height) + 2;
    const middle = height / 2;
    // From above: a rounded outline pushed up where the opening's corners are rounded, else a box. The cube before it
    // is moved is a Manifold of its own and goes too (Antigravity round 20).
    if (frame.x > 0 && frame.y > 0) {
      const cutter = frame.innerRadii?.some((radius) => radius > 1e-6)
        ? roundedPrism(runtime, keep, frame.x, frame.y, frame.innerRadii, reach, arcSteps)
        : keep(keep(runtime.Manifold.cube([frame.x, reach, frame.y], true)).translate([0, middle, 0]));
      body = keep(body.subtract(cutter));
    }
    const [front, side] = frame.sideRadii ?? [0, 0];
    // From the front: x by z, along the depth; from the side: z (up) by y, along the width - each with rounded corners.
    if (frame.x > 0 && frame.z > 0) {
      const cutter = front > 1e-6
        ? keep(keep(keep(new runtime.CrossSection([sectionOf(frame.x, frame.z, [front, front, front, front], arcSteps)])).extrude(reach)).translate([0, middle, -reach / 2]))
        : keep(keep(runtime.Manifold.cube([frame.x, frame.z, reach], true)).translate([0, middle, 0]));
      body = keep(body.subtract(cutter));
    }
    if (frame.y > 0 && frame.z > 0) {
      const cutter = side > 1e-6
        ? keep(keep(keep(keep(new runtime.CrossSection([sectionOf(frame.y, frame.z, [side, side, side, side], arcSteps)])).extrude(reach)).rotate([0, 90, 0])).translate([-reach / 2, middle, 0]))
        : keep(keep(runtime.Manifold.cube([reach, frame.z, frame.y], true)).translate([0, middle, 0]));
      body = keep(body.subtract(cutter));
    }
    const mesh = body.getMesh();
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(mesh.numVert * 3);
    for (let vertex = 0; vertex < mesh.numVert; vertex += 1) {
      for (let axis = 0; axis < 3; axis += 1) positions[vertex * 3 + axis] = mesh.vertProperties[vertex * mesh.numProp + axis];
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(Array.from(mesh.triVerts));
    // Smooth along the rounds, a sharp crease at the bars' edges and the openings.
    const creased = toCreasedNormals(geometry, THREE.MathUtils.degToRad(30));
    geometry.dispose();
    return creased;
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return createBoxFrameGeometry(width, height, depth, frame, roundedBoxQuality);
  } finally {
    for (const value of made) freeManifold(value);
  }
}

type Runtime = NonNullable<ReturnType<typeof loadedManifoldRuntime>>;

/** A closed mesh as a Manifold: its corners welded on a grid of 1/100000 mm. */
function manifoldOfGeometry(runtime: Runtime, geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const source = flat.getAttribute("position");
  const positions = new Float64Array(source.count * 3);
  for (let index = 0; index < source.count; index += 1) {
    positions[index * 3] = source.getX(index);
    positions[index * 3 + 1] = source.getY(index);
    positions[index * 3 + 2] = source.getZ(index);
  }
  if (flat !== geometry) flat.dispose();
  const { ids, first } = weldFlatScaled(positions, 1e5);
  const vertProperties = new Float32Array(first.length * 3);
  for (let n = 0; n < first.length; n += 1) {
    const i = first[n] * 3;
    vertProperties[n * 3] = positions[i];
    vertProperties[n * 3 + 1] = positions[i + 1];
    vertProperties[n * 3 + 2] = positions[i + 2];
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts: new Uint32Array(ids) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/**
 * A `a` by `b` rectangle round the middle in a section's plane, counter-clockwise, its corners rounded by `radii`
 * (in the order of BoxFrame's radii, read with b for z).
 */
function sectionOf(a: number, b: number, radii: readonly number[], arcSteps: (radius: number) => number): Array<[number, number]> {
  const corners = [{ sx: -1, sz: -1, start: Math.PI }, { sx: 1, sz: -1, start: 1.5 * Math.PI }, { sx: 1, sz: 1, start: 0 }, { sx: -1, sz: 1, start: 0.5 * Math.PI }];
  const points: Array<[number, number]> = [];
  corners.forEach((corner, index) => {
    const radius = Math.max(0, Math.min(radii[index] ?? 0, Math.min(a, b) / 2));
    const px = corner.sx * a / 2;
    const pz = corner.sz * b / 2;
    if (radius <= 1e-6) {
      points.push([px, pz]);
      return;
    }
    const cx = px - corner.sx * radius;
    const cz = pz - corner.sz * radius;
    const steps = arcSteps(radius);
    for (let step = 0; step <= steps; step += 1) {
      const angle = corner.start + (step / steps) * (Math.PI / 2);
      points.push([cx + radius * Math.cos(angle), cz + radius * Math.sin(angle)]);
    }
  });
  const area = points.reduce((sum, [x0, y0], index) => {
    const [x1, y1] = points[(index + 1) % points.length];
    return sum + x0 * y1 - x1 * y0;
  }, 0);
  return area < 0 ? points.reverse() : points;
}

/** A `sx` by `sz` outline round the middle, its corners rounded by `radii` (back left first, as BoxFrame), pushed up through all. */
function roundedPrism(runtime: Runtime, keep: <V extends { delete?: () => void }>(value: V) => V, sx: number, sz: number, radii: readonly number[], reach: number, arcSteps: (radius: number) => number) {
  const corners = [{ sx: -1, sz: -1, start: Math.PI }, { sx: 1, sz: -1, start: 1.5 * Math.PI }, { sx: 1, sz: 1, start: 0 }, { sx: -1, sz: 1, start: 0.5 * Math.PI }];
  const points: Array<[number, number]> = [];
  corners.forEach((corner, index) => {
    const radius = Math.max(0, Math.min(radii[index] ?? 0, Math.min(sx, sz) / 2));
    const px = corner.sx * sx / 2;
    const pz = corner.sz * sz / 2;
    if (radius <= 1e-6) {
      points.push([px, pz]);
      return;
    }
    const cx = px - corner.sx * radius;
    const cz = pz - corner.sz * radius;
    const steps = arcSteps(radius);
    for (let step = 0; step <= steps; step += 1) {
      const angle = corner.start + (step / steps) * (Math.PI / 2);
      points.push([cx + radius * Math.cos(angle), cz + radius * Math.sin(angle)]);
    }
  });
  // In the section's own plane (x, -z), counter-clockwise; pushed up along its normal, then turned so it stands up along y.
  let section = points.map(([x, z]) => [x, -z] as [number, number]);
  const area = section.reduce((sum, [x0, y0], index) => {
    const [x1, y1] = section[(index + 1) % section.length];
    return sum + x0 * y1 - x1 * y0;
  }, 0);
  if (area < 0) section = section.reverse();
  const cross = keep(new runtime.CrossSection([section]));
  return keep(keep(keep(cross.extrude(reach)).rotate([-90, 0, 0])).translate([0, -1, 0]));
}
