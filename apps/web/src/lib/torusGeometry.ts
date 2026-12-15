import * as THREE from "three";
import { torusSectionPoints } from "@/lib/torusShape";

/**
 * The torus about the y axis, before it is brought to its width, depth and height. A tube wider than
 * the ring would run through the axis and the surface through itself, so then only the part of the
 * tube outside the axis is turned (a spindle torus, #2187): each end of it meets the axis in one point,
 * the dimple's tip, where the triangles of all sides close up.
 */
export function torusBaseGeometry(majorRadius: number, tubeRadius: number, tubeSteps: number, ringSides: number) {
  const section = torusSectionPoints(majorRadius, tubeRadius, tubeSteps);
  if (!section) {
    const geometry = new THREE.TorusGeometry(majorRadius, tubeRadius, tubeSteps, ringSides);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const at = (index: number, side: number) => {
    const angle = (side / ringSides) * Math.PI * 2;
    const { r, y } = section[index];
    return [Math.cos(angle) * r, y, -Math.sin(angle) * r];
  };
  // The normal of the tube's circle about the ring at that height and side.
  const normalAt = (index: number, side: number) => {
    const angle = (side / ringSides) * Math.PI * 2;
    const { r, y } = section[index];
    const radial = r - majorRadius;
    const length = Math.hypot(radial, y) || 1;
    return [Math.cos(angle) * radial / length, y / length, -Math.sin(angle) * radial / length];
  };
  const push = (index: number, side: number) => {
    positions.push(...at(index, side));
    normals.push(...normalAt(index, side));
  };
  const last = section.length - 1;
  for (let side = 0; side < ringSides; side += 1) {
    const next = side + 1;
    for (let index = 0; index < last; index += 1) {
      // Outward, seen with y up: the section runs up the outside, the sides turn anticlockwise from above.
      if (index > 0) {
        push(index, side);
        push(index, next);
        push(index + 1, side);
      }
      if (index + 1 < last) {
        push(index, next);
        push(index + 1, next);
        push(index + 1, side);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

type SectionVertex = { r: number; y: number; normal: { r: number; y: number } };
type SectionEdge = { from: SectionVertex; to: SectionVertex };

/** Points along an arc of the tube's cut about (R, 0), from `start` by `sweep` (radians; negative runs clockwise). */
function arcPoints(majorRadius: number, radius: number, start: number, sweep: number, steps: number, outward: 1 | -1) {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = start + (sweep * index) / steps;
    const r = majorRadius + radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    return { r, y, normal: { r: outward * Math.cos(angle), y: outward * Math.sin(angle) } };
  });
}

/** The edges of a straight side from `a` to `b`, its normal turned away from the inside (the section runs clockwise). */
function straightEdge(a: { r: number; y: number }, b: { r: number; y: number }): SectionEdge {
  const length = Math.hypot(b.r - a.r, b.y - a.y) || 1;
  const normal = { r: -(b.y - a.y) / length, y: (b.r - a.r) / length };
  return { from: { r: a.r, y: a.y, normal }, to: { r: b.r, y: b.y, normal } };
}

function arcEdges(points: SectionVertex[]): SectionEdge[] {
  return points.slice(1).map((point, index) => ({ from: points[index], to: point }));
}

/** Where an edge crosses the axis (r = 0), with the normal taken along. */
function axisCrossing(a: SectionVertex, b: SectionVertex): SectionVertex {
  const t = a.r / (a.r - b.r);
  const normal = { r: a.normal.r + (b.normal.r - a.normal.r) * t, y: a.normal.y + (b.normal.y - a.normal.y) * t };
  const length = Math.hypot(normal.r, normal.y) || 1;
  return { r: 0, y: a.y + (b.y - a.y) * t, normal: { r: normal.r / length, y: normal.y / length } };
}

/** Keeps a closed section on the outside of the axis (r >= 0), splitting into separate runs when it crosses the axis more than once. */
function clipAtAxis(edges: SectionEdge[]): SectionEdge[][] {
  const runs: SectionEdge[][] = [];
  let current: SectionEdge[] = [];
  const flush = () => {
    if (current.length > 0) {
      runs.push(current);
      current = [];
    }
  };
  for (const edge of edges) {
    // A corner on the axis within rounding is on it: the tangent point and the ring of nothing would otherwise leave a zero-length edge.
    const snap = (v: SectionVertex): SectionVertex => (Math.abs(v.r) < 1e-9 ? { ...v, r: 0 } : v);
    const from = snap(edge.from);
    const to = snap(edge.to);
    // An edge along the axis, or on its far side, turns into nothing and ends the current run.
    if (from.r <= 0 && to.r <= 0) {
      flush();
      continue;
    }
    if (from.r >= 0 && to.r >= 0) {
      if (current.length > 0) {
        const prev = current[current.length - 1].to;
        if (Math.abs(prev.r - from.r) > 1e-9 || Math.abs(prev.y - from.y) > 1e-9) flush();
      }
      current.push({ from, to });
    } else if (from.r > 0) {
      current.push({ from, to: axisCrossing(from, to) });
      flush();
    } else {
      flush();
      current.push({ from: axisCrossing(from, to), to });
    }
  }
  flush();
  if (runs.length > 1) {
    const first = runs[0][0].from;
    const last = runs[runs.length - 1][runs[runs.length - 1].length - 1].to;
    if (first.r > 1e-9 && Math.abs(last.r - first.r) <= 1e-9 && Math.abs(last.y - first.y) <= 1e-9) {
      runs[0] = [...runs.pop()!, ...runs[0]];
    }
  }
  // The side along the axis turns into a line when turned round: it needs no surface.
  return runs;
}

/**
 * The tube's cut for a torus that is only part of a tube (the angle) and/or hollow, as loops of edges to
 * turn round the axis. The cut is centred on the bottom of the tube and grows up both sides evenly, so the
 * gap opens at the top: at 180 degrees it is the lower half with a flat top. Solid, a straight chord closes it from its end back to its start;
 * hollow, it is a band of the wall, cut off straight towards the tube's middle at both ends. A whole
 * hollow tube is two loops, the wall and the hollow.
 */
export function torusSectionLoops(majorRadius: number, tubeRadius: number, cavityRadius: number, angleDegrees: number, tubeSteps: number): SectionEdge[][] {
  const safeMajor = Number.isFinite(majorRadius) ? Math.max(0, majorRadius) : 10;
  const safeTube = Number.isFinite(tubeRadius) ? Math.max(0.1, tubeRadius) : 2;
  const safeCavity = Number.isFinite(cavityRadius) ? Math.max(0, Math.min(safeTube - 0.01, cavityRadius)) : 0;
  const safeAngle = Number.isFinite(angleDegrees) ? angleDegrees : 360;
  const safeSteps = Number.isFinite(tubeSteps) ? tubeSteps : 16;
  const sweep = (Math.min(360, Math.max(1, safeAngle)) * Math.PI) / 180;
  const whole = safeAngle >= 360;
  // Even, so the middle of the arc (the bottom) is a point of it; at least 8, so a thin sliver is still round.
  const steps = 2 * Math.max(4, Math.ceil((Math.max(6, safeSteps) * sweep) / (Math.PI * 4)));
  // Clockwise in (r, y) from half the sweep before the bottom (-pi/2) to half the sweep after it: the gap is at the top.
  const start = -Math.PI / 2 + sweep / 2;
  const outer = arcPoints(safeMajor, safeTube, start, -sweep, steps, 1);
  const loops: SectionEdge[][] = [];
  if (safeCavity <= 0) {
    loops.push([...arcEdges(outer), ...(whole ? [] : [straightEdge(outer[outer.length - 1], outer[0])])]);
  } else if (whole) {
    loops.push(arcEdges(outer));
    loops.push(arcEdges(arcPoints(safeMajor, safeCavity, start - sweep, sweep, steps, -1)));
  } else {
    const inner = arcPoints(safeMajor, safeCavity, start - sweep, sweep, steps, -1);
    loops.push([
      ...arcEdges(outer),
      straightEdge(outer[outer.length - 1], inner[0]),
      ...arcEdges(inner),
      straightEdge(inner[inner.length - 1], outer[0]),
    ]);
  }
  // The loops above run clockwise in (r, y) (the hollow anticlockwise); the normals already face away from the solid.
  return safeMajor < safeTube ? loops.flatMap(clipAtAxis) : loops;
}

/** A loop's corners, the side along the axis (left out of a clipped loop) closing it again. */
function loopPoints(loop: SectionEdge[]) {
  const points: { r: number; y: number }[] = [];
  loop.forEach((edge, index) => {
    points.push(edge.from);
    const next = loop[(index + 1) % loop.length].from;
    if (Math.abs(next.r - edge.to.r) > 1e-9 || Math.abs(next.y - edge.to.y) > 1e-9) points.push(edge.to);
  });
  return points;
}

/** Turns a clipped loop so it starts just after its side along the axis and ends just before it. */
function fromAxis(points: { r: number; y: number }[]) {
  const gap = points.findIndex((point, index) => point.r < 1e-9 && points[(index + 1) % points.length].r < 1e-9);
  return gap < 0 ? points : [...points.slice(gap + 1), ...points.slice(0, gap + 1)];
}

/** Twice the signed area of a 2D loop in (r, y): negative for clockwise (outer), positive for counter-clockwise (hole). */
function loopArea2(points: { r: number; y: number }[]) {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += points[j].r * points[i].y - points[i].r * points[j].y;
  }
  return area;
}

/**
 * The flat cuts at each end of a piece of the ring: each disconnected region as an outline with its holes. Where a
 * spindle's hollow reaches the axis too, wall and hollow meet along the axis and make one outline.
 */
function capShapes(loops: SectionEdge[][]): Array<{ contour: { r: number; y: number }[]; holes: { r: number; y: number }[][] }> {
  const polygons = loops.map(loopPoints).filter((points) => points.length >= 3);
  if (polygons.length === 0) return [];
  const outer = polygons.filter((points) => loopArea2(points) <= 0);
  const holes = polygons.filter((points) => loopArea2(points) > 0);
  if (outer.length === 0) return [{ contour: polygons[0], holes: polygons.slice(1) }];
  const touchesAxis = (points: { r: number; y: number }[]) => points.some((point) => point.r < 1e-9);
  // Wall and hollow only make one outline where both run along the axis for a stretch (two distinct points on it); touching it at one point is no gap.
  const hasAxisGap = (points: { r: number; y: number }[]) => points.some((point, index) => point.r < 1e-9 && points[(index + 1) % points.length].r < 1e-9);
  if (outer.length === 1 && holes.length === 1 && touchesAxis(outer[0]) && touchesAxis(holes[0]) && hasAxisGap(outer[0]) && hasAxisGap(holes[0])) {
    return [{ contour: [...fromAxis(outer[0]), ...fromAxis(holes[0])], holes: [] }];
  }
  if (outer.length === 1) return [{ contour: outer[0], holes }];
  return outer.map((contour, index) => ({ contour, holes: index === 0 ? holes : [] }));
}

/**
 * The torus made from that cut: the cut turned round the y axis, the whole way or - the ring angle - from
 * twelve o'clock clockwise seen from above, like the sector, with a flat cut at both ends. The bottom of
 * the tube is always kept, so it stays on the floor of the frame.
 */
export function torusSectionGeometry(
  majorRadius: number,
  tubeRadius: number,
  cavityRadius: number,
  angleDegrees: number,
  tubeSteps: number,
  ringSides: number,
  ringAngleDegrees = 360,
) {
  const safeMajor = Number.isFinite(majorRadius) ? Math.max(0, majorRadius) : 10;
  const safeAngle = Number.isFinite(angleDegrees) ? angleDegrees : 360;
  const safeRingAngle = Number.isFinite(ringAngleDegrees) ? ringAngleDegrees : 360;
  const safeRingSides = Number.isFinite(ringSides) ? ringSides : 24;
  const loops = torusSectionLoops(safeMajor, tubeRadius, cavityRadius, safeAngle, tubeSteps);
  const ringSweep = (Math.min(360, Math.max(1, safeRingAngle)) * Math.PI) / 180;
  const wholeRing = safeRingAngle >= 360;
  const sides = Math.max(1, Math.ceil((Math.max(3, Math.round(safeRingSides)) * ringSweep) / (Math.PI * 2)));
  const positions: number[] = [];
  const normals: number[] = [];
  // Twelve o'clock is -z, three o'clock +x.
  const point = (turn: number, v: { r: number; y: number }) => new THREE.Vector3(v.r * Math.sin(turn), v.y, -v.r * Math.cos(turn));
  const normalAt = (turn: number, v: SectionVertex) => new THREE.Vector3(v.normal.r * Math.sin(turn), v.normal.y, -v.normal.r * Math.cos(turn));
  const edgeA = new THREE.Vector3();
  const edgeB = new THREE.Vector3();
  const facing = new THREE.Vector3();
  /** A cap triangle keeps the winding the triangulation gave it (all alike), turned over at the start end: no test of a collinear one. */
  const capTriangle = (corners: THREE.Vector3[], cornerNormals: THREE.Vector3[], flip: boolean) => {
    for (const index of flip ? [0, 2, 1] : [0, 1, 2]) {
      positions.push(corners[index].x, corners[index].y, corners[index].z);
      normals.push(cornerNormals[index].x, cornerNormals[index].y, cornerNormals[index].z);
    }
  };
  const triangle = (corners: THREE.Vector3[], cornerNormals: THREE.Vector3[], outward: THREE.Vector3) => {
    edgeA.subVectors(corners[1], corners[0]);
    edgeB.subVectors(corners[2], corners[0]);
    facing.crossVectors(edgeA, edgeB);
    // A side quad on the axis collapses to a line (two corners the same) and needs no triangle; a cap triangle with
    // three distinct corners on a line still closes the T-junction of its neighbours, so it stays.
    if (facing.lengthSq() < 1e-18 && (corners[0].distanceToSquared(corners[1]) < 1e-18 || corners[1].distanceToSquared(corners[2]) < 1e-18 || corners[0].distanceToSquared(corners[2]) < 1e-18)) return;
    const order = facing.dot(outward) < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const index of order) {
      positions.push(corners[index].x, corners[index].y, corners[index].z);
      normals.push(cornerNormals[index].x, cornerNormals[index].y, cornerNormals[index].z);
    }
  };
  for (const loop of loops) {
    for (const { from, to } of loop) {
      if (from.r < 1e-9 && to.r < 1e-9) continue;
      for (let side = 0; side < sides; side += 1) {
        const a = (ringSweep * side) / sides;
        const b = (ringSweep * (side + 1)) / sides;
        const corners = [point(a, from), point(b, from), point(b, to), point(a, to)];
        const cornerNormals = [normalAt(a, from), normalAt(b, from), normalAt(b, to), normalAt(a, to)];
        const outward = cornerNormals[0].clone().add(cornerNormals[1]).add(cornerNormals[2]).add(cornerNormals[3]);
        triangle([corners[0], corners[1], corners[2]], [cornerNormals[0], cornerNormals[1], cornerNormals[2]], outward);
        triangle([corners[0], corners[2], corners[3]], [cornerNormals[0], cornerNormals[2], cornerNormals[3]], outward);
      }
    }
  }
  if (!wholeRing) {
    for (const { contour, holes } of capShapes(loops)) {
      const flat = [...contour, ...holes.flat()];
      let faces = THREE.ShapeUtils.triangulateShape(
        contour.map((p) => new THREE.Vector2(p.r, p.y)),
        holes.map((hole) => hole.map((p) => new THREE.Vector2(p.r, p.y))),
      );
      const area = (face: number[]) => {
        const [a, b, c] = face.map((index) => flat[index]);
        return (b.r - a.r) * (c.y - a.y) - (c.r - a.r) * (b.y - a.y);
      };
      const orientation = Math.sign(faces.reduce((sum, face) => sum + area(face), 0)) || 1;
      // A whole hollow tube that no axis clips is a ring of quads between two circles with as many corners: the
      // triangulation can lose a triangle on such a ring when corners lie on one line, so its quads are laid directly.
      if (safeAngle >= 360 && holes.length === 1 && holes[0].length === contour.length && contour.length >= 3) {
        const [centreR, centreY] = [safeMajor, 0];
        const byAngle = (points: { r: number; y: number }[], offset: number) =>
          points.map((p, index) => ({ index: index + offset, angle: Math.atan2(p.y - centreY, p.r - centreR) })).sort((x, y) => x.angle - y.angle).map((entry) => entry.index);
        const outer = byAngle(contour, 0);
        const inner = byAngle(holes[0], contour.length);
        const ring: number[][] = [];
        for (let k = 0; k < outer.length; k += 1) {
          const [o0, o1, i0, i1] = [outer[k], outer[(k + 1) % outer.length], inner[k], inner[(k + 1) % inner.length]];
          for (const face of [[o0, o1, i1], [o0, i1, i0]]) ring.push(Math.sign(area(face)) === orientation || area(face) === 0 ? face : [face[0], face[2], face[1]]);
        }
        if (ring.length >= faces.length) faces = ring;
      }
      for (const [turn, outward] of [
        [0, new THREE.Vector3(-1, 0, 0)],
        [ringSweep, new THREE.Vector3(Math.cos(ringSweep), 0, Math.sin(ringSweep))],
      ] as const) {
        for (const face of faces) {
          capTriangle(face.map((index) => point(turn, flat[index])), [outward, outward, outward], turn === 0);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
