import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import { loftEaseShare, LOFT_SMOOTH_SECTIONS } from "@/lib/loftEase";
import { JoinType, type OcctKernel, type ShapeHandle } from "occt-wasm";
import type { CadModifierProfileLoop, CadModifierProfilePart, CadModifierProfileSegment, CadModifierSweepPiece } from "@/lib/cadModifierTypes";
import { flaredSolid } from "@/lib/cadFlare";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/*
 * Exact solids for catalog shapes that are an outline pushed straight up
 * (star, heart, crescent, slot, polygon, honeycomb, spur gear, text, the
 * ellipse, tube and round roof) or a section turned around an axis (bores,
 * the half sphere, the stretched sphere and cone). The
 * outline arrives as lines, circular or elliptical arcs and Bezier curves; the
 * kernel gets real curves and flat caps, so a star is 22 faces instead of one
 * face per display triangle, and fillets and chamfers on it cost milliseconds
 * instead of seconds.
 *
 * No three.js here: the CAD worker and the kernel tests import this file.
 */

type ProfileArc = Extract<CadModifierProfileSegment, { kind: "arc" }>;
type Point = { x: number; z: number };

const UP = { x: 0, y: 1, z: 0 };
const DOWN = { x: 0, y: -1, z: 0 };
const ORIGIN = { x: 0, y: 0, z: 0 };
const TWO_PI = Math.PI * 2;

export function profileArcPoint(arc: Pick<ProfileArc, "cx" | "cz" | "rx" | "rz">, angle: number): Point {
  return { x: arc.cx + arc.rx * Math.cos(angle), z: arc.cz + arc.rz * Math.sin(angle) };
}

/** Axis-aligned bounds [minX, minZ, maxX, maxZ] of a loop, arcs by their true extent. */
export function profileLoopBounds(loop: CadModifierProfileLoop) {
  let minX = loop.x;
  let maxX = loop.x;
  let minZ = loop.z;
  let maxZ = loop.z;
  const add = (point: Point) => {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  };
  loop.segments.forEach((segment) => {
    add(segment);
    // A Bezier curve stays inside the hull of its control points.
    if (segment.kind === "bezier") segment.controls.forEach(add);
    if (segment.kind !== "arc") return;
    const low = Math.min(segment.start, segment.end);
    const high = Math.max(segment.start, segment.end);
    for (let quarter = Math.ceil(low / (Math.PI / 2)); quarter * (Math.PI / 2) <= high; quarter += 1) {
      add(profileArcPoint(segment, quarter * (Math.PI / 2)));
    }
  });
  return [minX, minZ, maxX, maxZ];
}

/** Points along a segment from `from`, its end included; curves sampled finely. */
function segmentPoints(from: Point, segment: CadModifierProfileSegment): Point[] {
  if (segment.kind === "line") return [{ x: segment.x, z: segment.z }];
  const steps = 64;
  const points: Point[] = [];
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps;
    if (segment.kind === "arc") {
      points.push(profileArcPoint(segment, segment.start + (segment.end - segment.start) * t));
    } else {
      let row: Point[] = [from, ...segment.controls, { x: segment.x, z: segment.z }];
      while (row.length > 1) row = row.slice(1).map((point, index) => ({ x: row[index].x + (point.x - row[index].x) * t, z: row[index].z + (point.z - row[index].z) * t }));
      points.push(row[0]);
    }
  }
  return points;
}

/** Area inside a profile - outer loop minus holes - from finely sampled outlines. */
export function profileArea(profile: CadModifierProfilePart) {
  const loopArea = (loop: CadModifierProfileLoop) => {
    let twice = 0;
    let current: Point = { x: loop.x, z: loop.z };
    loop.segments.forEach((segment) => {
      segmentPoints(current, segment).forEach((point) => {
        twice += current.x * point.z - point.x * current.z;
        current = point;
      });
    });
    return Math.abs(twice) / 2;
  };
  const [outer, ...holes] = profile.loops;
  return loopArea(outer) - holes.reduce((total, hole) => total + loopArea(hole), 0);
}

function profileExtent(profile: CadModifierProfilePart) {
  if (profile.kind === "polyhedron" && profile.faces?.length) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const face of profile.faces) {
      for (const point of face) {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
        minZ = Math.min(minZ, point.z);
        maxZ = Math.max(maxZ, point.z);
      }
    }
    return Math.max(maxX - minX, maxY - minY, maxZ - minZ, profile.height, 1e-3);
  }
  const bounds = profileLoopBounds(profile.loops[0]);
  return Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1], profile.height, 1e-3);
}

function samePoint(a: Point, b: Point, tolerance: number) {
  return Math.hypot(a.x - b.x, a.z - b.z) <= tolerance;
}

function sameRadius(a: number, b: number) {
  return Math.abs(a - b) <= 1e-9 * Math.max(a, b);
}

/** An arc once round: a loop of its own, a circle or ellipse in one closed edge. */
export function isWholeEllipse(segment: CadModifierProfileSegment) {
  return segment.kind === "arc" && Math.abs(Math.abs(segment.end - segment.start) - TWO_PI) <= 1e-9;
}

/** Throws unless every number is finite, every loop closes and every arc ends where it says. */
export function validateCadProfile(profile: CadModifierProfilePart) {
  if (profile.kind !== "extrusion" && profile.kind !== "revolution" && profile.kind !== "sweep" && profile.kind !== "loft" && profile.kind !== "polyhedron") throw new Error(`Unsupported CAD profile: ${String((profile as { kind: unknown }).kind)}`);
  if (!Number.isFinite(profile.height) || profile.height <= 0) throw new Error("The profile has no height");
  if (profile.kind === "polyhedron") {
    const faces = profile.faces ?? [];
    if (faces.length < 4) throw new Error("The polyhedron needs at least four faces");
    for (const face of faces) {
      if (face.length < 3) throw new Error("A polyhedron face needs at least three corners");
      for (const point of face) {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.z)) {
          throw new Error("A polyhedron face has an invalid corner");
        }
      }
    }
    return;
  }
  if (!profile.loops.length) throw new Error("The profile has no outline");
  if (profile.kind === "sweep") validateSweepPath(profile.path);
  if (profile.kind === "loft" && profile.apex) {
    // A loft to a point: one outline of straight lines below it, and no top section.
    if (!Number.isFinite(profile.apex.x) || !Number.isFinite(profile.apex.z)) throw new Error("The loft's point is not a number");
    if (profile.topLoops || profile.loops.length !== 1 || profile.loops[0].segments.some((segment) => segment.kind !== "line")) {
      throw new Error("A loft to a point needs one straight-sided outline and no top");
    }
    // Its sides are built flat, so nothing may turn, tilt, smooth or chamfer them.
    const tilted = Math.abs(profile.tilt?.x ?? 0) > 1e-9 || Math.abs(profile.tilt?.z ?? 0) > 1e-9;
    if (Math.abs(profile.twist ?? 0) > 1e-9 || tilted || (profile.smooth ?? 0) > 1e-9 || (profile.capChamfer?.size ?? 0) > 1e-4) {
      throw new Error("A loft to a point cannot be turned, tilted, smoothed or chamfered");
    }
  } else if (profile.kind === "loft") {
    // The top has to be the bottom's partner piece for piece: the loft joins them in that order.
    // A piece may face one of another kind - a side of a square a quarter of a circle (#188).
    const top = profile.topLoops ?? [];
    const sameShape = top.length === profile.loops.length && top.every((loop, index) => (
      loop.segments.length === profile.loops[index].segments.length
    ));
    if (!sameShape) throw new Error("The loft's top does not match its bottom");
    validateLoops({ ...profile, kind: "extrusion", loops: top });
    (profile.through ?? []).forEach((section) => {
      const alike = Number.isFinite(section.y) && section.loops.length === profile.loops.length && section.loops.every((loop, index) => loop.segments.length === profile.loops[index].segments.length);
      if (!alike) throw new Error("A section of the loft does not match its bottom");
      validateLoops({ ...profile, kind: "extrusion", loops: section.loops });
    });
    if (profile.bottomLip !== undefined && (!Number.isFinite(profile.bottomLip) || profile.bottomLip < 0)) {
      throw new Error("The loft's bottom lip is not valid");
    }
    if (profile.topLip !== undefined && (!Number.isFinite(profile.topLip) || profile.topLip < 0)) {
      throw new Error("The loft's top lip is not valid");
    }
  }
  validateLoops(profile);
  if (profile.layers !== undefined) {
    if (profile.kind !== "extrusion" || !Array.isArray(profile.layers) || profile.layers.length === 0) {
      throw new Error("Profile layers require an extrusion with at least one layer");
    }
    for (const layer of profile.layers) {
      if (!Number.isFinite(layer.bottom) || !Number.isFinite(layer.top) || !(layer.top > layer.bottom) || !layer.loops.length) {
        throw new Error("A profile layer has invalid bounds or no outline");
      }
      validateLoops({ ...profile, kind: "extrusion", loops: layer.loops });
    }
  }
}

function validateLoops(profile: CadModifierProfilePart) {
  const tolerance = profileExtent(profile) * 1e-7;
  profile.loops.forEach((loop) => {
    // A loop of one segment is only a whole ellipse, and only where it is not turned around an axis (an extrusion, a loft or a sweep's round tube).
    const whole = profile.kind !== "revolution" && loop.segments.length === 1 && isWholeEllipse(loop.segments[0]);
    if (!Number.isFinite(loop.x) || !Number.isFinite(loop.z) || (loop.segments.length < 2 && !whole)) {
      throw new Error("The profile outline is incomplete");
    }
    let current: Point = loop;
    loop.segments.forEach((segment) => {
      const values = segment.kind === "arc"
        ? [segment.x, segment.z, segment.cx, segment.cz, segment.rx, segment.rz, segment.start, segment.end]
        : segment.kind === "bezier"
          ? [segment.x, segment.z, ...segment.controls.flatMap((control) => [control.x, control.z])]
          : [segment.x, segment.z];
      if (!values.every(Number.isFinite)) throw new Error("The profile outline has an invalid point");
      if (segment.kind === "arc") {
        const sweep = Math.abs(segment.end - segment.start);
        if (segment.rx <= 0 || segment.rz <= 0 || sweep <= 1e-9 || (sweep > TWO_PI - 1e-9 && !whole)) {
          throw new Error("The profile outline has an invalid arc");
        }
        if (!samePoint(profileArcPoint(segment, segment.start), current, tolerance) || !samePoint(profileArcPoint(segment, segment.end), segment, tolerance)) {
          throw new Error("A profile arc does not meet its neighbours");
        }
      } else if (segment.kind === "bezier") {
        if (segment.controls.length < 1 || segment.controls.length > 2) throw new Error("The profile outline has an invalid curve");
        if ([segment, ...segment.controls].every((point) => samePoint(current, point, tolerance))) {
          throw new Error("The profile outline has a zero-length curve");
        }
      } else if (samePoint(current, segment, tolerance)) {
        throw new Error("The profile outline has a zero-length line");
      }
      current = segment;
    });
    if (!samePoint(current, loop, tolerance)) throw new Error("The profile outline is not closed");
  });
}

/** A sweep's centre line: at least one piece, every number finite, every frame a rigid placement. */
function validateSweepPath(path: CadModifierProfilePart["path"]) {
  if (!Array.isArray(path) || path.length === 0) throw new Error("The sweep has no centre line");
  path.forEach((piece) => {
    const frame = piece.frame;
    if (!Array.isArray(frame) || frame.length !== 12 || !frame.every(Number.isFinite)) throw new Error("A sweep piece has an invalid frame");
    // Columns of the 3x3 part: unit length, square to each other, right-handed.
    const column = (index: number) => [frame[index], frame[4 + index], frame[8 + index]];
    const [a, b, c] = [column(0), column(1), column(2)];
    const dotOf = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const determinant = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    if ([dotOf(a, a), dotOf(b, b), dotOf(c, c)].some((value) => Math.abs(value - 1) > 1e-6)
      || [dotOf(a, b), dotOf(b, c), dotOf(a, c)].some((value) => Math.abs(value) > 1e-6)
      || Math.abs(determinant - 1) > 1e-6) {
      throw new Error("A sweep piece frame is not a rigid placement");
    }
    if (piece.kind === "straight") {
      if (!Number.isFinite(piece.length) || piece.length <= 0) throw new Error("A straight sweep piece has no length");
    } else if (piece.kind === "revolved") {
      if (!Number.isFinite(piece.length) || piece.length <= 0) throw new Error("A revolved sweep piece has no length");
      if (!Array.isArray(piece.outer) || piece.outer.length < 2) throw new Error("A revolved sweep piece has an invalid outer profile");
    } else if (piece.kind === "faces") {
      if (!Number.isFinite(piece.length) || piece.length <= 0) throw new Error("A faced sweep piece has no length");
      if (!Array.isArray(piece.faces) || piece.faces.length < 3 || !piece.faces.every((face) => face.length >= 3 && face.every((point) => point.length === 3 && point.every(Number.isFinite)))) {
        throw new Error("A faced sweep piece has an invalid face");
      }
    } else if (piece.kind === "bend") {
      if (![...piece.center, ...piece.axis, piece.angle].every(Number.isFinite) || piece.angle <= 0 || piece.angle > TWO_PI) throw new Error("A sweep bend is invalid");
      if (Math.abs(Math.hypot(...piece.axis) - 1) > 1e-6) throw new Error("A sweep bend axis is not a unit vector");
    } else {
      throw new Error("Unknown sweep piece");
    }
  });
}

type V3 = [number, number, number];

/** Rodrigues rotation of v about a unit axis. */
function turned(v: V3, axis: V3, angle: number): V3 {
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  const d = (axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]) * (1 - c);
  const k: V3 = [axis[1] * v[2] - axis[2] * v[1], axis[2] * v[0] - axis[0] * v[2], axis[0] * v[1] - axis[1] * v[0]];
  return [v[0] * c + k[0] * sn + axis[0] * d, v[1] * c + k[1] * sn + axis[1] * d, v[2] * c + k[2] * sn + axis[2] * d];
}

/** The section planes a piece starts and ends in: a point on each and its normal (the running direction). */
function pieceEnds(piece: NonNullable<CadModifierProfilePart["path"]>[number]) {
  const start: V3 = [piece.frame[3], piece.frame[7], piece.frame[11]];
  const tangent: V3 = [piece.frame[1], piece.frame[5], piece.frame[9]];
  if (piece.kind !== "bend") {
    return { start: { point: start, normal: tangent }, end: { point: [start[0] + tangent[0] * piece.length, start[1] + tangent[1] * piece.length, start[2] + tangent[2] * piece.length] as V3, normal: tangent } };
  }
  const offset = turned([start[0] - piece.center[0], start[1] - piece.center[1], start[2] - piece.center[2]], piece.axis, piece.angle);
  return {
    start: { point: start, normal: tangent },
    end: { point: [piece.center[0] + offset[0], piece.center[1] + offset[1], piece.center[2] + offset[2]] as V3, normal: turned(tangent, piece.axis, piece.angle) },
  };
}

/**
 * The section pushed along each straight piece and turned through each bend,
 * then joined into one body: every piece's faces except the section faces
 * where two pieces meet (found by lying in that section's plane, within the
 * section's reach of the centre line), sewn into one closed shell and merged where faces
 * continue each other. A round tube becomes cylinders and tori, a polygonal
 * one planes and cones - analytic faces only.
 *
 * Not a boolean union: the pieces only touch at those section faces, and
 * fusing them could run for minutes - a twelve-segment square tube that does
 * not touch itself was still running after four minutes at its sixteenth
 * piece, while sewing takes well under a second. A tube that runs into itself
 * would need the union, so it never comes here (bentTubeSweep keeps it on the
 * display mesh).
 */
function sweptSolid(cad: OcctKernel, face: ShapeHandle, profile: CadModifierProfilePart, extent: number) {
  return withSolidHandles(cad, (own) => {
    const path = profile.path ?? [];
    const tolerance = Math.max(1e-7, extent * 1e-7);
    // How far the section reaches from the centre line. A 180 degree bend ends in
    // the plane it starts in, on the other side of the bend: a section face has
    // to lie in the plane and near the plane's point on the centre line.
    const [minX, minZ, maxX, maxZ] = profileLoopBounds(profile.loops[0]);
    let maxPieceR = Math.hypot(Math.max(Math.abs(minX), Math.abs(maxX)), Math.max(Math.abs(minZ), Math.abs(maxZ)));
    for (const piece of path) {
      if (piece.kind === "revolved") {
        for (const pt of piece.outer) maxPieceR = Math.max(maxPieceR, pt.r);
      }
    }
    const reach = maxPieceR * (1 + 1e-6) + tolerance;
    const makeRevolvedPiece = (piece: Extract<CadModifierSweepPiece, { kind: "revolved" }>) => {
      const origin = { x: piece.frame[3], y: piece.frame[7], z: piece.frame[11] };
      const axis = { x: piece.frame[1], y: piece.frame[5], z: piece.frame[9] };
      const radial = { x: piece.frame[0], y: piece.frame[4], z: piece.frame[8] };
      const rawSection = piece.inner && piece.inner.length >= 2
        ? [...piece.outer, ...[...piece.inner].reverse()]
        : [{ s: 0, r: 0 }, ...piece.outer, { s: piece.length, r: 0 }];
      const section = rawSection.filter((pt, i, all) => {
        const prev = all[(i + all.length - 1) % all.length];
        return Math.abs(prev.s - pt.s) > 1e-6 || Math.abs(prev.r - pt.r) > 1e-6;
      });
      const pts = section.map(({ s, r }) => ({
        x: origin.x + axis.x * s + radial.x * r,
        y: origin.y + axis.y * s + radial.y * r,
        z: origin.z + axis.z * s + radial.z * r,
      }));
      const edges = pts.map((a, i) => own(cad.makeLineEdge(a, pts[(i + 1) % pts.length])));
      const revFace = own(cad.makeFace(own(cad.makeWire(edges))));
      return own(cad.revolve(revFace, { point: origin, direction: axis }, TWO_PI));
    };
    if (path.length === 1 && path[0].kind === "revolved") {
      const single = makeRevolvedPiece(path[0]);
      const oriented = cad.getVolume(single) < 0 ? own(cad.reverseShape(single)) : single;
      try {
        const merged = own(cad.unifySameDomain(oriented));
        if (cad.isValid(merged)) return merged;
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
      }
      return oriented;
    }
    const kept: ShapeHandle[] = [];
    path.forEach((piece, index) => {
      if (piece.kind === "faces") {
        // Already without the section it goes on from: its flat faces are sewn on as they are.
        const at = ([x, y, z]: V3) => ({ x, y, z });
        piece.faces.forEach((corners, face) => {
          const points = corners.map(at);
          kept.push(own(cad.makeFace(own(cad.makeWire(points.map((point, corner) => {
            const next = points[(corner + 1) % points.length];
            const middle = piece.arcs?.[face]?.[corner];
            return own(middle ? cad.makeArcEdge(point, at(middle), next) : cad.makeLineEdge(point, next));
          }))))));
        });
        piece.turned?.forEach(({ a, b, center, axis, angle }) => {
          kept.push(own(cad.revolve(own(cad.makeLineEdge(at(a), at(b))), { point: at(center), direction: at(axis) }, angle)));
        });
        return;
      }
      let solid: ShapeHandle;
      if (piece.kind === "revolved") {
        solid = makeRevolvedPiece(piece);
      } else {
        const placed = own(cad.transform(face, piece.frame));
        solid = own(piece.kind === "straight"
          // The running direction is the frame's local +Y (its second column).
          ? cad.extrude(placed, piece.frame[1] * piece.length, piece.frame[5] * piece.length, piece.frame[9] * piece.length)
          : cad.revolve(placed, {
            point: { x: piece.center[0], y: piece.center[1], z: piece.center[2] },
            direction: { x: piece.axis[0], y: piece.axis[1], z: piece.axis[2] },
          }, piece.angle));
      }
      const ends = pieceEnds(piece);
      // A section face lies in its plane along every edge - sampled at both ends and the middle, so a
      // side face of a 180 degree bend (corners in the same plane, arcs not) is not taken for one.
      const inPlane = (candidate: ShapeHandle, plane: { point: V3; normal: V3 }) => cad.surfaceType(candidate) === "plane"
        && cad.getSubShapes(candidate, "edge").map(own).every((edge) => {
          const range = cad.curveParameters(edge) as { first: number; last: number };
          return [range.first, (range.first + range.last) / 2, range.last].every((parameter) => {
            const point = cad.curvePointAtParam(edge, parameter);
            const offset = [point.x - plane.point[0], point.y - plane.point[1], point.z - plane.point[2]];
            return Math.abs(offset[0] * plane.normal[0] + offset[1] * plane.normal[1] + offset[2] * plane.normal[2]) <= tolerance * 10
              && Math.hypot(offset[0], offset[1], offset[2]) <= reach;
          });
        });
      cad.getSubShapes(solid, "face").map(own).forEach((candidate) => {
        const inner = (index > 0 && inPlane(candidate, ends.start)) || (index < path.length - 1 && inPlane(candidate, ends.end));
        if (!inner) kept.push(candidate);
      });
    });
    const sewn = own(cad.sew(kept, tolerance * 100));
    const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
    if (shells.length !== 1) throw new Error(`The swept pieces did not close into one shell (${shells.length})`);
    const rawSolid = own(cad.makeSolid(shells[0]));
    const solid = cad.getVolume(rawSolid) < 0 ? own(cad.reverseShape(rawSolid)) : rawSolid;
    // Merging faces that continue each other (a square tube's flat sides along
    // a bend in their plane) is a nicety: where the kernel refuses the merge or
    // it comes out invalid, the solid stays as sewn. A memory fault goes on to
    // the worker (occt-wasm 5.4.0 trapped here on a hexagon tube with bends at
    // 1.01 times the minimum radius; 5.18.4 merges it).
    try {
      const merged = own(cad.unifySameDomain(solid));
      if (cad.isValid(merged)) return merged;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      // Keep the sewn solid.
    }
    return solid;
  });
}

function vec(point: Point) {
  return { x: point.x, y: 0, z: point.z };
}

/*
 * Measured on occt-wasm 5.3.5: makeEllipseArc with the normal +Y lays the
 * major axis along +Z and the minor axis along +X, parameter growing from +Z
 * towards +X. The arc is built around the origin in that frame and then turned
 * and moved rigidly into place, which keeps it an analytic ellipse. The ends
 * are checked afterwards, so a kernel that lays the axes out differently is
 * caught here instead of producing a wrong body.
 *
 * `turnedForStep`: the arc is turned round the axis x = 0 for a STEP file. One of an ellipse wider than high whose later
 * end is on the axis (the lower half of a wide egg) comes back from the file as a broken surface (measured on
 * occt-wasm 5.29.0); drawn from the other side, the same arc comes back whole. Only for the file: the way an arc runs
 * gives the order of a body's edges, which saved fillets name.
 */
function ellipseArcEdge(cad: OcctKernel, from: Point, arc: ProfileArc, tolerance: number, turnedForStep: boolean) {
  const majorAlongZ = arc.rz >= arc.rx;
  const first = majorAlongZ ? Math.PI / 2 - arc.start : -arc.start;
  const last = majorAlongZ ? Math.PI / 2 - arc.end : -arc.end;
  const [low, high] = [Math.min(first, last), Math.max(first, last)];
  const onAxis = (parameter: number) => Math.abs(arc.cx + arc.rx * Math.cos(parameter)) <= tolerance;
  const raw = majorAlongZ
    ? cad.makeEllipseArc(ORIGIN, UP, arc.rz, arc.rx, low, high)
    : turnedForStep && onAxis(high) && !onAxis(low)
      ? cad.makeEllipseArc(ORIGIN, DOWN, arc.rx, arc.rz, Math.PI - high, Math.PI - low)
      : cad.makeEllipseArc(ORIGIN, UP, arc.rx, arc.rz, low, high);
  const placement = majorAlongZ
    ? [1, 0, 0, arc.cx, 0, 1, 0, 0, 0, 0, 1, arc.cz]
    : [0, 0, 1, arc.cx, 0, 1, 0, 0, -1, 0, 0, arc.cz];
  return withSolidHandles(cad, (own) => {
    const edge = own(cad.transform(own(raw), placement));
    const ends = cad.getSubShapes(edge, "vertex").map(own).map((vertex) => cad.vertexPosition(vertex));
    const touches = (point: Point) => ends.some((end) => Math.abs(end.y) <= tolerance && samePoint({ x: end.x, z: end.z }, point, tolerance));
    const parameters = cad.curveParameters(edge) as { first: number; last: number };
    const middle = cad.curvePointAtParam(edge, (parameters.first + parameters.last) / 2);
    if (!touches(from) || !touches(arc) || !samePoint({ x: middle.x, z: middle.z }, profileArcPoint(arc, (arc.start + arc.end) / 2), tolerance)) {
      throw new Error("The kernel laid out an elliptical arc differently than expected");
    }
    return edge;
  });
}

/** A whole ellipse round (cx, 0, cz), semi-axes rx along X and rz along Z, as one closed edge. */
function wholeEllipseEdge(cad: OcctKernel, arc: ProfileArc) {
  const center = { x: arc.cx, y: 0, z: arc.cz };
  if (sameRadius(arc.rx, arc.rz)) return cad.makeCircleEdge(center, UP, arc.rx);
  // With the normal +Y the major axis lies along +Z (see above); a wider one is turned a quarter.
  if (arc.rz > arc.rx) return cad.makeEllipseEdge(center, UP, arc.rz, arc.rx);
  const raw = cad.makeEllipseEdge(ORIGIN, UP, arc.rx, arc.rz);
  const edge = cad.transform(raw, [0, 0, 1, arc.cx, 0, 1, 0, 0, -1, 0, 0, arc.cz]);
  cad.release(raw);
  return edge;
}

function segmentEdge(cad: OcctKernel, from: Point, segment: CadModifierProfileSegment, tolerance: number, turnedForStep = false) {
  if (segment.kind === "line") return cad.makeLineEdge(vec(from), vec(segment));
  if (segment.kind === "bezier") return cad.makeBezierEdge([vec(from), ...segment.controls.map(vec), vec(segment)]);
  if (isWholeEllipse(segment)) return wholeEllipseEdge(cad, segment);
  if (Math.abs(segment.rx - segment.rz) <= 1e-9 * Math.max(segment.rx, segment.rz)) {
    return cad.makeArcEdge(vec(from), vec(profileArcPoint(segment, (segment.start + segment.end) / 2)), vec(segment));
  }
  return ellipseArcEdge(cad, from, segment, tolerance, turnedForStep);
}

/** `turnedForStep`: see ellipseArcEdge. */
function loopWire(cad: OcctKernel, loop: CadModifierProfileLoop, tolerance: number, turnedForStep = false) {
  return withSolidHandles(cad, (own) => {
    const edges: ShapeHandle[] = [];
    let current: Point = loop;
    loop.segments.forEach((segment) => {
      edges.push(own(segmentEdge(cad, current, segment, tolerance, turnedForStep)));
      current = segment;
    });
    return own(cad.makeWire(edges));
  });
}

/**
 * The exact body of a profile in the shape's local frame: outline in the X/Z
 * plane at y = 0, pushed up to y = height. Throws when anything about it is
 * off - the caller falls back to the display mesh.
 */
type P3 = { x: number; y: number; z: number };

/** The corners of a straight-sided loop, at height y. */
function loopCorners(loop: CadModifierProfileLoop, y: number): P3[] {
  return [loop, ...loop.segments.slice(0, -1)].map((point) => ({ x: point.x, y, z: point.z }));
}

/** Whether every side between a straight-sided bottom and its top is flat: its four corners in one plane. */
function sidesAreFlat(profile: CadModifierProfilePart, tolerance: number) {
  const top = profile.topLoops ?? [];
  return profile.loops.every((loop, index) => {
    const lower = loopCorners(loop, 0);
    const upper = loopCorners(top[index], profile.height);
    return lower.every((a, corner) => {
      const next = (corner + 1) % lower.length;
      const [b, c, d] = [lower[next], upper[next], upper[corner]];
      const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
      const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
      const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
      const length = Math.hypot(n.x, n.y, n.z);
      return length > 0 && Math.abs((d.x - a.x) * n.x + (d.y - a.y) * n.y + (d.z - a.z) * n.z) / length <= tolerance;
    });
  });
}

/**
 * A tapered or leaning prism whose sides all stay flat (a box, or a polygon
 * scaled evenly), built face by face so that every side is a plane - a
 * lofted side comes out as a B-spline even when it is flat. A loft to a point
 * (a pyramid) has no top: each side is the triangle from a bottom edge to the point.
 */
function flatLoftSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  return withSolidHandles(cad, (own) => {
    const top = profile.topLoops ?? [];
    const ring = (points: P3[]) => own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
    const faces: ShapeHandle[] = [];
    const cap = (loops: CadModifierProfileLoop[], y: number) => {
      let face = own(cad.makeFace(ring(loopCorners(loops[0], y))));
      if (loops.length > 1) face = own(cad.addHolesInFace(face, loops.slice(1).map((loop) => ring(loopCorners(loop, y)))));
      faces.push(face);
    };
    cap(profile.loops, 0);
    const apex = profile.apex ? { x: profile.apex.x, y: profile.height, z: profile.apex.z } : null;
    if (!apex) cap(top, profile.height);
    profile.loops.forEach((loop, index) => {
      const lower = loopCorners(loop, 0);
      const upper = apex ? [] : loopCorners(top[index], profile.height);
      lower.forEach((a, corner) => {
        const next = (corner + 1) % lower.length;
        faces.push(own(cad.makeFace(ring(apex ? [a, lower[next], apex] : [a, lower[next], upper[next], upper[corner]]))));
      });
    });
    const sewn = own(cad.sew(faces, tolerance * 100));
    const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
    if (shells.length !== 1) throw new Error(`The tapered sides did not close into one shell (${shells.length})`);
    // An outline running the other way round sews into a shell facing inwards; made a solid the other way, it faces out.
    const solid = [shells[0], own(cad.reverseShape(shells[0]))].map((shell) => own(cad.makeSolid(shell)))
      .find((candidate) => cad.isValid(candidate) && cad.getVolume(candidate) > 0);
    if (!solid) throw new Error("The tapered sides did not make a valid solid");
    return solid;
  });
}

/**
 * A tapered or leaning extrusion: every loop of the bottom joined to its
 * partner at the top by straight lines, the openings cut out of the outer
 * body. A ruled loft between two copies of the same outline, scaled and
 * shifted, is exactly the body the display's taper and lean draw. A
 * straight-sided outline whose sides all stay flat is built face by face
 * instead (flatLoftSolid), so that its sides are planes. A side that does not
 * stay flat (a slanted edge tapered more across than along) is the ruled
 * surface between its bottom and top edge - here the loft's own.
 */
/** Two partner loops mixed: every number in them taken that far from the bottom to the top. */
function mixLoops<T>(bottom: T, top: T, t: number): T {
  if (typeof bottom === "number" && typeof top === "number") return (bottom + (top - bottom) * t) as T;
  if (Array.isArray(bottom) && Array.isArray(top)) return bottom.map((entry, index) => mixLoops(entry, top[index], t)) as T;
  if (bottom && top && typeof bottom === "object" && typeof top === "object") {
    const mixed: Record<string, unknown> = {};
    for (const key of Object.keys(bottom)) {
      mixed[key] = mixLoops((bottom as Record<string, unknown>)[key], (top as Record<string, unknown>)[key], t);
    }
    return mixed as T;
  }
  return bottom;
}

/** Degrees between two sections of a twisted loft: close enough that the smooth loft stays within 0.05 % of the true twist. */
export const TWIST_SECTION_STEP = 7.5;

/** The fewest sections a twisted outline lofted piece by piece gets, where it needs more than two (see twistedLoftSolid). */
const PIECEWISE_TWIST_SECTIONS = 6;

/** A whole circle or ellipse (a loop of one closed edge) as four quarter arcs from its start; any other loop as it is. */
function quarteredEllipse(loop: CadModifierProfileLoop): CadModifierProfileLoop {
  const whole = loop.segments[0];
  if (loop.segments.length !== 1 || whole.kind !== "arc" || !isWholeEllipse(whole)) return loop;
  const at = (quarter: number) => whole.start + ((whole.end - whole.start) * quarter) / 4;
  return {
    ...profileArcPoint(whole, whole.start),
    segments: [1, 2, 3, 4].map((quarter) => ({ ...whole, ...profileArcPoint(whole, at(quarter)), start: at(quarter - 1), end: at(quarter) })),
  };
}

/**
 * Whether an outline runs round without a corner and without a straight piece: a circle, an ellipse, an oval of
 * curves. The direction each piece leaves in has to be the one the piece before it arrives in.
 */
function roundAllTheWay(loop: CadModifierProfileLoop, tolerance: number) {
  const ends: Array<{ start: Point; end: Point }> = [];
  let from: Point = loop;
  for (const segment of loop.segments) {
    if (segment.kind === "line") return false;
    if (segment.kind === "arc") {
      const sign = Math.sign(segment.end - segment.start);
      const along = (angle: number) => ({ x: -segment.rx * Math.sin(angle) * sign, z: segment.rz * Math.cos(angle) * sign });
      ends.push({ start: along(segment.start), end: along(segment.end) });
    } else {
      const points = [from, ...segment.controls, segment];
      const chord = { x: segment.x - from.x, z: segment.z - from.z };
      const start = from;
      // A curve whose control points lie on its chord is a straight piece.
      if (segment.controls.every((control) => Math.abs((control.x - start.x) * chord.z - (control.z - start.z) * chord.x) <= tolerance * Math.hypot(chord.x, chord.z))) return false;
      const leaving = points.find((point) => !samePoint(point, start, tolerance)) ?? segment;
      const arriving = [...points].reverse().find((point) => !samePoint(point, segment, tolerance)) ?? start;
      ends.push({ start: { x: leaving.x - start.x, z: leaving.z - start.z }, end: { x: segment.x - arriving.x, z: segment.z - arriving.z } });
    }
    from = segment;
  }
  return ends.every((piece, index) => {
    const before = ends[(index + ends.length - 1) % ends.length].end;
    const size = Math.hypot(before.x, before.z) * Math.hypot(piece.start.x, piece.start.z);
    // Within a twentieth of a degree: no corner.
    return size > 0 && before.x * piece.start.x + before.z * piece.start.z > 0 && Math.abs(before.x * piece.start.z - before.z * piece.start.x) <= 1e-3 * size;
  });
}

/**
 * A twisted extrusion (#184): the section, scaled and shifted as for a taper and a lean, turned
 * a little further at every step up, and a smooth loft through all of them. Measured against the
 * true twist, a corner between two sections lies within 0.05 % of where it belongs, and the
 * volume comes out exact - a twist only turns each slice.
 */
function twistedLoftSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  const top = profile.topLoops ?? [];
  const twist = profile.twist ?? 0;
  const center = profile.twistCenter ?? { x: 0, z: 0 };
  const lean = profile.twistLean ?? { x: 0, z: 0 };
  const tilt = profile.tilt ?? { x: 0, z: 0 };
  const turnSections = Math.max(2, Math.ceil(Math.max(Math.abs(twist), Math.abs(tilt.x), Math.abs(tilt.z)) / (profile.twistStep ?? TWIST_SECTION_STEP)) + 1);
  const sections = (profile.smooth ?? 0) > 1e-9 ? Math.max(turnSections, LOFT_SMOOTH_SECTIONS) : turnSections;
  /** Where the section at `t` of the way up (its outlines mixed `share` of the way) stands. */
  const sectionMatrix = (t: number, share: number) => {
    const angle = (twist * t * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // The lean shifts the whole section, so the turn goes around the section's own middle, shifted with it.
    const cx = center.x + lean.x * share;
    const cz = center.z + lean.z * share;
    // Turned about the vertical through (cx, cz): x' = (x - cx)cos - (z - cz)sin, z' = (x - cx)sin + (z - cz)cos;
    // then tilted about x (y = z sin a, z = z cos a) and about z (x = x cos b - y sin b, y = x sin b + y cos b);
    // then put back on (cx, cz) and lifted - as loftGeometry's placeTurned draws it.
    const a = (tilt.x * t * Math.PI) / 180;
    const b = (tilt.z * t * Math.PI) / 180;
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    // Rows of the 3x3 turn applied to (x - cx, y, z - cz); y is 0 on a section.
    const r = [
      [cb * cos - sb * sa * sin, -sb * ca, -cb * sin - sb * sa * cos],
      [sb * cos + cb * sa * sin, cb * ca, -sb * sin + cb * sa * cos],
      [ca * sin, -sa, ca * cos],
    ];
    return [
      r[0][0], r[0][1], r[0][2], cx - r[0][0] * cx - r[0][2] * cz,
      r[1][0], r[1][1], r[1][2], profile.height * t - r[1][0] * cx - r[1][2] * cz,
      r[2][0], r[2][1], r[2][2], cz - r[2][0] * cx - r[2][2] * cz,
    ];
  };
  /*
   * A closed outline that runs round without a corner - a circle, an ellipse, an oval of curves - has nothing the
   * kernel's loft through closed sections could hold on to: it lets each section's start slide along the outline.
   * Measured on occt-wasm 5.22.1: an ellipse 20 x 10 x 30 twisted 30 degrees came out with 1035 instead of 4712 mm³
   * (still a valid solid), twisted 180 degrees the loft failed, as did an oval transition twisted 90 degrees. Such an
   * outline (still with 5.29.0: the ellipse fails at 90 and 180 degrees, and a circle 30 to a circle 20 twisted 90
   * degrees has 715 instead of 14927 mm³) is lofted piece by piece instead: each piece of every section as an open
   * wire, whose ends stay where they are, the two flat ends added and all of it sewn into one solid. A whole circle or
   * ellipse is cut into quarters for it.
   *
   * Two neighbouring pieces each run their own curve up through the corners they share, and with few sections of a
   * tapered, leaning outline the two curves part further than the sewing closes. Through three sections 32 of 400
   * random ellipses and ovals twisted 7.6 to 15 degrees did not close, through four 2, through six none: more than
   * two sections (two are joined by straight lines, which agree) are made six at least.
   */
  const pieceSections = sections > 2 ? Math.max(sections, PIECEWISE_TWIST_SECTIONS) : sections;
  const piecewiseSolid = (lower: CadModifierProfileLoop, upper: CadModifierProfileLoop) => {
    const count = lower.segments.length;
    return withSolidHandles(cad, (keep) => {
      const pieceWires: ShapeHandle[][] = Array.from({ length: count }, () => []);
      const rims: ShapeHandle[][] = [[], []];
      for (let step = 0; step < pieceSections; step += 1) {
        const t = step / (pieceSections - 1);
        const share = loftEaseShare(t, profile.smooth ?? 0);
        const loop = mixLoops(lower, upper, share);
        const matrix = sectionMatrix(t, share);
        let current: Point = loop;
        loop.segments.forEach((segment, piece) => {
          const raw = keep(segmentEdge(cad, current, segment, tolerance));
          const edge = keep(cad.transform(raw, matrix));
          if (step === 0) rims[0].push(edge);
          if (step === pieceSections - 1) rims[1].push(edge);
          pieceWires[piece].push(keep(cad.makeWire([edge])));
          current = segment;
        });
      }
      const faces = [
        ...rims.map((edges) => keep(cad.makeFace(keep(cad.makeWire(edges))))),
        ...pieceWires.map((wires) => keep(cad.loft(wires, false, false))),
      ];
      const sewn = keep(cad.sew(faces, tolerance * 100));
      const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(keep);
      if (shells.length !== 1) throw new Error(`A twisted loft did not close into one shell (${shells.length})`);
      // Sewn, the shell may face inwards; made a solid the other way, it faces out.
      for (const shell of [shells[0], keep(cad.reverseShape(shells[0]))]) {
        const solid = keep(cad.makeSolid(shell));
        if (cad.isValid(solid) && cad.getVolume(solid) > 0) return solid;
      }
      throw new Error("A twisted loft did not make a valid solid");
    });
  };
  const solidOf = (index: number) => {
    if (Math.abs(twist) > 1e-9) {
      const lower = quarteredEllipse(profile.loops[index]);
      const upper = quarteredEllipse(top[index]);
      if (roundAllTheWay(lower, tolerance) && roundAllTheWay(upper, tolerance)) {
        try {
          return piecewiseSolid(lower, upper);
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
          // Where the pieces do not close, the loft through the whole outline below is left to try.
        }
      }
    }
    return withSolidHandles(cad, (keep) => {
      const wires: ShapeHandle[] = [];
      for (let step = 0; step < sections; step += 1) {
        const t = step / (sections - 1);
        // A smooth transition (#271) mixes the two ends along an S-curve; the turn and the height stay even.
        const share = loftEaseShare(t, profile.smooth ?? 0);
        const loop = mixLoops(profile.loops[index], top[index], share);
        wires.push(keep(cad.transform(keep(loopWire(cad, loop, tolerance)), sectionMatrix(t, share))));
      }
      const lofted = keep(cad.loft(wires, true, false));
      const solids = cad.isSolid(lofted) ? [lofted] : cad.getSubShapes(lofted, "solid").map(keep);
      if (solids.length !== 1) throw new Error("A twisted loft did not become one solid");
      return cad.getVolume(solids[0]) < 0 ? keep(cad.reverseShape(solids[0])) : solids[0];
    });
  };
  return withSolidHandles(cad, (own) => {
    let solid = own(solidOf(0));
    for (let index = 1; index < profile.loops.length; index += 1) {
      solid = own(cad.cut(solid, own(solidOf(index))));
    }
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The twisted loft with its openings did not become one solid");
    return solids[0];
  });
}

/** Whether four corners a, b, c, d (in this order round a side) lie in one plane. */
function pieceIsFlat([a, b, c, d]: P3[], tolerance: number) {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
  const length = Math.hypot(n.x, n.y, n.z);
  return length > 0 && Math.abs((d.x - a.x) * n.x + (d.y - a.y) * n.y + (d.z - a.z) * n.z) / length <= tolerance;
}

/**
 * Whether a tapered outline of straight sides and arcs (a rounded box, a slot) can be built piece by piece: the
 * top is the bottom's partner in kind, and every straight side stays flat - its four corners in one plane.
 */
function piecewiseLoftPossible(profile: CadModifierProfilePart, tolerance: number) {
  const top = profile.topLoops ?? [];
  return profile.loops.every((loop, index) => {
    const upper = top[index];
    if (!upper || loop.segments.length < 3 || loop.segments.length !== upper.segments.length) return false;
    let a: Point = loop;
    let c: Point = upper;
    return loop.segments.every((segment, piece) => {
      const partner = upper.segments[piece];
      const ok = segment.kind === partner.kind && (segment.kind === "line" || (segment.kind === "arc" && !isWholeEllipse(segment)))
        && (segment.kind !== "line" || pieceIsFlat([{ x: a.x, y: 0, z: a.z }, { x: segment.x, y: 0, z: segment.z }, { x: partner.x, y: profile.height, z: partner.z }, { x: c.x, y: profile.height, z: c.z }], tolerance));
      a = segment;
      c = partner;
      return ok;
    });
  });
}

/**
 * A tapered or leaning prism whose outline has straight sides and arcs, built piece by piece: every straight side
 * a plane, every arc corner the ruled surface between its two arcs. A loft through the whole wire gives a B-spline
 * for the flat sides too, and a chamfer or fillet along such a side then comes out curved (#612).
 */
function piecewiseLoftSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  return withSolidHandles(cad, (own) => {
    const top = profile.topLoops ?? [];
    const lift = [1, 0, 0, 0, 0, 1, 0, profile.height, 0, 0, 1, 0];
    const faces: ShapeHandle[] = [];
    const cap = (loops: CadModifierProfileLoop[], raised: boolean) => {
      const wires = loops.map((loop) => {
        const wire = own(loopWire(cad, loop, tolerance));
        return raised ? own(cad.transform(wire, lift)) : wire;
      });
      let face = own(cad.makeFace(wires[0]));
      if (wires.length > 1) face = own(cad.addHolesInFace(face, wires.slice(1)));
      faces.push(face);
    };
    cap(profile.loops, false);
    cap(top, true);
    profile.loops.forEach((loop, index) => {
      const upper = top[index];
      let from: Point = loop;
      let fromTop: Point = upper;
      loop.segments.forEach((segment, piece) => {
        const partner = upper.segments[piece];
        if (segment.kind === "line") {
          const a = { x: from.x, y: 0, z: from.z };
          const b = { x: segment.x, y: 0, z: segment.z };
          const c = { x: partner.x, y: profile.height, z: partner.z };
          const d = { x: fromTop.x, y: profile.height, z: fromTop.z };
          faces.push(own(cad.makeFace(own(cad.makeWire([own(cad.makeLineEdge(a, b)), own(cad.makeLineEdge(b, c)), own(cad.makeLineEdge(c, d)), own(cad.makeLineEdge(d, a))])))));
        } else {
          const lower = own(cad.makeWire([own(segmentEdge(cad, from, segment, tolerance))]));
          const raised = own(cad.transform(own(cad.makeWire([own(segmentEdge(cad, fromTop, partner, tolerance))])), lift));
          faces.push(own(cad.loft([lower, raised], false, true)));
        }
        from = segment;
        fromTop = partner;
      });
    });
    const sewn = own(cad.sew(faces, tolerance * 100));
    const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
    if (shells.length !== 1) throw new Error(`The tapered pieces did not close into one shell (${shells.length})`);
    const solid = [shells[0], own(cad.reverseShape(shells[0]))].map((shell) => own(cad.makeSolid(shell)))
      .find((candidate) => cad.isValid(candidate) && cad.getVolume(candidate) > 0);
    if (!solid) throw new Error("The tapered pieces did not make a valid solid");
    return solid;
  });
}

/** A loop scaled by `sx` across (x) and `sz` in height (z) about the origin. */
function loopScaled(loop: CadModifierProfileLoop, sx: number, sz: number): CadModifierProfileLoop {
  return {
    x: loop.x * sx,
    z: loop.z * sz,
    segments: loop.segments.map((segment): CadModifierProfileSegment => {
      if (segment.kind === "line") return { ...segment, x: segment.x * sx, z: segment.z * sz };
      if (segment.kind === "bezier") return { ...segment, x: segment.x * sx, z: segment.z * sz, controls: segment.controls.map((control) => ({ x: control.x * sx, z: control.z * sz })) };
      return { ...segment, x: segment.x * sx, z: segment.z * sz, cx: segment.cx * sx, cz: segment.cz * sz, rx: segment.rx * sx, rz: segment.rz * sz };
    }),
  };
}

/**
 * A loft through the bottom section scaled step by step (slope and narrowing along, `sections`):
 * split at its corners into runs, each run ruled between two sections or smooth through more,
 * the runs fused into one body.
 */
function sectionedLoftSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  return withSolidHandles(cad, (own) => {
    const sections = profile.sections ?? [];
    const runs: Array<typeof sections> = [];
    let run: typeof sections = [];
    sections.forEach((section, index) => {
      run.push(section);
      if (index > 0 && (section.corner || index === sections.length - 1)) {
        runs.push(run);
        run = [section];
      }
    });
    // `loops` is the first section already: the others are scaled relative to it.
    const first = sections[0];
    const runSolid = (index: number, part: typeof sections) => {
      const wires = part.map((section) => own(cad.transform(own(loopWire(cad, loopScaled(profile.loops[index], section.sx / first.sx, section.sz / first.sz), tolerance)), [1, 0, 0, 0, 0, 1, 0, profile.height * section.t, 0, 0, 1, 0])));
      const lofted = own(cad.loft(wires, true, part.length === 2));
      const solids = cad.isSolid(lofted) ? [lofted] : cad.getSubShapes(lofted, "solid").map(own);
      if (solids.length !== 1) throw new Error("A sectioned loft did not become one solid");
      return cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
    };
    const solidOf = (index: number) => runs.slice(1).reduce((body, part) => own(cad.fuse(body, runSolid(index, part))), runSolid(index, runs[0]));
    let solid = solidOf(0);
    for (let index = 1; index < profile.loops.length; index += 1) solid = own(cad.cut(solid, solidOf(index)));
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The sectioned loft did not become one solid");
    return solids[0];
  });
}

/**
 * A loft through more sections (#1034): the wires of every section at its height, lofted in one go - ruled
 * between neighbours, or smoothly through all of them; the opening lofted the same way and taken away.
 */
function throughLoftSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  return withSolidHandles(cad, (own) => {
    const sections = profile.through ?? [];
    const solidOf = (index: number) => {
      const wires = sections.map((section) => own(cad.transform(own(loopWire(cad, section.loops[index], tolerance)), [1, 0, 0, 0, 0, 1, 0, section.y, 0, 0, 1, 0])));
      const lofted = own(cad.loft(wires, true, profile.throughRuled === true));
      const solids = cad.isSolid(lofted) ? [lofted] : cad.getSubShapes(lofted, "solid").map(own);
      if (solids.length !== 1) throw new Error("A loft through its sections did not become one solid");
      return cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
    };
    let solid = solidOf(0);
    for (let index = 1; index < profile.loops.length; index += 1) solid = own(cad.cut(solid, solidOf(index)));
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The loft through its sections with its opening did not become one solid");
    return solids[0];
  });
}

/**
 * A loft with straight collars ("lips") at one or both ends (Discussion #2666): each lip is an exact prism
 * of its end outline (the top lip carried with the top end's twist and tilt), fused with the transition solid;
 * for a hollow loft, the opening is built the same way and cut away so both ends stay open.
 */
function loftSolidWithLips(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  const bottomLip = Math.max(0, profile.bottomLip ?? 0);
  const topLip = Math.max(0, profile.topLip ?? 0);
  const transProfile: CadModifierProfilePart = { ...profile, bottomLip: undefined, topLip: undefined };
  const topLipMatrix = () => {
    const twist = profile.twist ?? 0;
    const tilt = profile.tilt ?? { x: 0, z: 0 };
    if (Math.abs(twist) <= 1e-9 && Math.abs(tilt.x) <= 1e-9 && Math.abs(tilt.z) <= 1e-9) {
      return [1, 0, 0, 0, 0, 1, 0, bottomLip + profile.height, 0, 0, 1, 0];
    }
    const center = profile.twistCenter ?? { x: 0, z: 0 };
    const lean = profile.twistLean ?? { x: 0, z: 0 };
    const angle = (twist * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const cx = center.x + lean.x;
    const cz = center.z + lean.z;
    const a = (tilt.x * Math.PI) / 180;
    const b = (tilt.z * Math.PI) / 180;
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const r = [
      [cb * cos - sb * sa * sin, -sb * ca, -cb * sin - sb * sa * cos],
      [sb * cos + cb * sa * sin, cb * ca, -sb * sin + cb * sa * cos],
      [ca * sin, -sa, ca * cos],
    ];
    return [
      r[0][0], r[0][1], r[0][2], cx - r[0][0] * cx - r[0][2] * cz,
      r[1][0], r[1][1], r[1][2], bottomLip + profile.height - r[1][0] * cx - r[1][2] * cz,
      r[2][0], r[2][1], r[2][2], cz - r[2][0] * cx - r[2][2] * cz,
    ];
  };
  const topMatrix = topLip > 1e-6 ? topLipMatrix() : null;
  const solidForLoop = (index: number, isHole: boolean) => {
    return withSolidHandles(cad, (own) => {
      const singleTrans: CadModifierProfilePart = {
        ...transProfile,
        loops: [transProfile.loops[index]],
        topLoops: transProfile.topLoops ? [transProfile.topLoops[index]] : undefined,
        through: transProfile.through ? transProfile.through.map((s) => ({ y: s.y, loops: [s.loops[index]] })) : undefined,
      };
      let trans = own(loftSolid(cad, singleTrans, tolerance));
      if (bottomLip > 1e-6) {
        trans = own(cad.transform(trans, [1, 0, 0, 0, 0, 1, 0, bottomLip, 0, 0, 1, 0]));
      }
      const parts: ShapeHandle[] = [];
      if (bottomLip > 1e-6) {
        const face = own(cad.makeFace(own(loopWire(cad, profile.loops[index], tolerance))));
        const overshoot = isHole ? 0.1 : 0;
        let lip = own(cad.extrude(face, 0, bottomLip + overshoot, 0));
        if (overshoot > 0) lip = own(cad.transform(lip, [1, 0, 0, 0, 0, 1, 0, -overshoot, 0, 0, 1, 0]));
        parts.push(lip);
      }
      parts.push(trans);
      if (topLip > 1e-6 && topMatrix) {
        const topLoop = (profile.topLoops ?? profile.loops)[index];
        const face = own(cad.makeFace(own(loopWire(cad, topLoop, tolerance))));
        const overshoot = isHole ? 0.1 : 0;
        parts.push(own(cad.transform(own(cad.extrude(face, 0, topLip + overshoot, 0)), topMatrix)));
      }
      let fused = parts[0];
      for (let k = 1; k < parts.length; k += 1) fused = own(cad.fuse(fused, parts[k]));
      const solids = cad.isSolid(fused) ? [fused] : cad.getSubShapes(fused, "solid").map(own);
      if (solids.length !== 1) throw new Error("A loft with straight lips did not become one solid");
      return cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
    });
  };
  return withSolidHandles(cad, (own) => {
    let solid = own(solidForLoop(0, false));
    for (let index = 1; index < profile.loops.length; index += 1) solid = own(cad.cut(solid, own(solidForLoop(index, true))));
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The loft with straight lips and opening did not become one solid");
    return solids[0];
  });
}

function loftSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  // A triangle is always flat.
  if (profile.apex) return flatLoftSolid(cad, profile, tolerance);
  if ((profile.bottomLip ?? 0) > 1e-6 || (profile.topLip ?? 0) > 1e-6) return loftSolidWithLips(cad, profile, tolerance);
  const top = profile.topLoops ?? [];
  if ((profile.through?.length ?? 0) > 2) return throughLoftSolid(cad, profile, tolerance);
  if ((profile.sections?.length ?? 0) > 2) return sectionedLoftSolid(cad, profile, tolerance);
  if (Math.abs(profile.twist ?? 0) > 1e-9 || Math.abs(profile.tilt?.x ?? 0) > 1e-9 || Math.abs(profile.tilt?.z ?? 0) > 1e-9 || (profile.smooth ?? 0) > 1e-9) {
    return twistedLoftSolid(cad, profile, tolerance);
  }
  if ([...profile.loops, ...top].every((loop) => loop.segments.every((segment) => segment.kind === "line")) && sidesAreFlat(profile, tolerance)) {
    return flatLoftSolid(cad, profile, tolerance);
  }
  if (piecewiseLoftPossible(profile, tolerance)) {
    try {
      return piecewiseLoftSolid(cad, profile, tolerance);
    } catch (error) {
      // A kernel out of memory cannot go on to the loft below (Antigravity round 37).
      if (isKernelMemoryFault(error)) throw error;
      // Whatever the pieces do not close into: the loft through the whole wire below builds it.
    }
  }
  const lift = [1, 0, 0, 0, 0, 1, 0, profile.height, 0, 0, 1, 0];
  /*
   * A whole circle or ellipse is one closed edge, and the kernel starts it
   * where its major axis points - along x for one end, along z for the other
   * when the taper turns a wide oval into a narrow one. The ruled loft joins
   * the two edges start to start, so it would twist a quarter turn. Then both
   * are split into two halves from the angle 0 and pi: both ends start at
   * the same point of the outline and every ruling joins a point to its own
   * partner. Ends built the same way stay one edge each - one rim to pick.
   * Still needed with occt-wasm 5.29.0, which lines up a loft's sections itself: without the halves the thin rod
   * flattening into a blade (cadTaperedBodies) came out twisted, 1.24 instead of 2.06 mm³ (checked 27.12.2026).
   */
  const halves = (loop: CadModifierProfileLoop): CadModifierProfileLoop => {
    if (loop.segments.length !== 1 || !isWholeEllipse(loop.segments[0])) return loop;
    const whole = loop.segments[0] as ProfileArc;
    const at = (angle: number) => profileArcPoint(whole, angle);
    const first = whole.start;
    const middle = whole.start + (whole.end - whole.start) / 2;
    return {
      ...at(first),
      segments: [
        { ...whole, ...at(middle), start: first, end: middle },
        { ...whole, ...at(whole.end), start: middle, end: whole.end },
      ],
    };
  };
  // wholeEllipseEdge builds a circle, an ellipse long along z and one long
  // along x three ways; two ends built the same way start at the same point.
  const build = (loop: CadModifierProfileLoop) => {
    const arc = loop.segments[0] as ProfileArc;
    return sameRadius(arc.rx, arc.rz) ? "circle" : arc.rz > arc.rx ? "along z" : "along x";
  };
  return withSolidHandles(cad, (own) => {
    const solidOf = (index: number) => {
      const [lower, upper] = [profile.loops[index], top[index]];
      // A straight-sided loop whose sides stay flat is built face by face even
      // beside a round one (a bevel gear round its bore): planes, not B-splines.
      const single: CadModifierProfilePart = { ...profile, loops: [lower], topLoops: [upper] };
      if ([lower, upper].every((loop) => loop.segments.every((segment) => segment.kind === "line")) && sidesAreFlat(single, tolerance)) {
        return own(flatLoftSolid(cad, single, tolerance));
      }
      const split = lower.segments.length === 1 && isWholeEllipse(lower.segments[0]) && build(lower) !== build(upper);
      const bottomWire = own(loopWire(cad, split ? halves(lower) : lower, tolerance));
      const raw = own(loopWire(cad, split ? halves(upper) : upper, tolerance));
      const topWire = own(cad.transform(raw, lift));
      const lofted = own(cad.loft([bottomWire, topWire], true, true));
      const solids = cad.isSolid(lofted) ? [lofted] : cad.getSubShapes(lofted, "solid").map(own);
      if (solids.length !== 1) throw new Error("A loft did not become one solid");
      // A loop running clockwise lofts inside out; turned the right way it is the same body.
      return cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
    };
    let solid = solidOf(0);
    for (let index = 1; index < profile.loops.length; index += 1) {
      solid = own(cad.cut(solid, solidOf(index)));
    }
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The loft with its openings did not become one solid");
    return solids[0];
  });
}

/** Round corners. */
const JOIN_ARC = JoinType.Arc;

/**
 * A flat face pushed up `height` from y = 0, whichever way round the kernel built the face: a face
 * looking down makes an inside-out prism going up, which is pushed down and lifted back instead.
 */
function faceSolid(cad: OcctKernel, face: ShapeHandle, height: number) {
  return withSolidHandles(cad, (own) => {
    const up = own(cad.extrude(face, 0, height, 0));
    if (cad.isValid(up) && cad.getVolume(up) > 0) return up;
    return own(cad.translate(own(cad.extrude(face, 0, -height, 0)), 0, height, 0));
  });
}

/**
 * The one face a shape the kernel made from moved outlines consists of, valid: such a result can
 * come out with tiny overlaps that the kernel's own repair closes, which is kept only where it did
 * not change the area. Throws when it is not one face, or stays invalid.
 */
function validFace(cad: OcctKernel, shape: ShapeHandle, own: OwnShape) {
  const single = (candidate: ShapeHandle) => {
    const faces = cad.isFace(candidate) ? [candidate] : cad.getSubShapes(candidate, "face").map(own);
    return faces.length === 1 ? faces[0] : null;
  };
  const face = single(shape);
  if (face && cad.isValid(face)) return face;
  const area = cad.getSurfaceArea(shape);
  const repaired = single(own(cad.fixShape(shape)));
  if (!repaired || !cad.isValid(repaired) || !(Math.abs(cad.getSurfaceArea(repaired) - area) <= 0.01 * area)) throw new Error("The moved outlines are not a valid face");
  return repaired;
}

/**
 * The faces an outline's offset encloses: `delta` out (wider) or in, whichever way round the kernel
 * counts it. Moved out, `faces` is the one face and `pockets` the voids that close up inside it, as
 * at the mouth of an "e"; moved in, `faces` has a face for each piece the outline falls into. Null
 * when it comes back no wider (narrower) than the outline - an inward offset that has closed up, say.
 */
function offsetFaces(cad: OcctKernel, wire: ShapeHandle, delta: number, wider: boolean, own: OwnShape): { faces: ShapeHandle[]; pockets: ShapeHandle[] } | null {
  const base = own(cad.makeFace(wire));
  const baseArea = cad.getSurfaceArea(base);
  const baseBox = cad.getBoundingBox(base);
  for (const signed of [delta, -delta]) {
    let pieces: Array<{ face: ShapeHandle; area: number }>;
    try {
      const moved = own(cad.offsetWire2D(wire, signed, JOIN_ARC));
      const wires = cad.isWire(moved) ? [moved] : cad.getSubShapes(moved, "wire").map(own);
      pieces = wires.map((piece) => {
        const face = validFace(cad, own(cad.makeFace(piece)), own);
        return { face, area: cad.getSurfaceArea(face) };
      }).sort((a, b) => b.area - a.area);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      continue;
    }
    if (!pieces.length) continue;
    const faces = wider ? [pieces[0].face] : pieces.map((piece) => piece.face);
    const pockets = wider ? pieces.slice(1).map((piece) => piece.face) : [];
    const area = (wider ? pieces[0].area - pieces.slice(1).reduce((sum, piece) => sum + piece.area, 0) : pieces.reduce((sum, piece) => sum + piece.area, 0));
    if (!(area > 1e-9) || (wider ? area <= baseArea : area >= baseArea)) continue;
    // Moved in, it has to stay inside where it started.
    const outside = !wider && faces.some((face) => {
      const box = cad.getBoundingBox(face);
      return box.xmin < baseBox.xmin - 1e-6 || box.xmax > baseBox.xmax + 1e-6 || box.zmin < baseBox.zmin - 1e-6 || box.zmax > baseBox.zmax + 1e-6;
    });
    if (outside) continue;
    return { faces, pockets };
  }
  return null;
}

/** A turn smaller than this at the joint of two segments is a font's small kink, not a corner (3.5 degrees). */
const SMOOTH_TURN = 0.061;

/**
 * An outline of a font with the small kinks at the joints of its curves taken out: where two
 * segments meet at a turn of a few degrees at most, their end directions are made one (the curves'
 * control points turned a little about the joint, a straight neighbour keeps its direction). A
 * font draws many such joints - the kernel then puts a round corner of the offset's radius on each
 * one when it moves the outline out, an edge a hundredth of a millimetre long that no fillet will
 * go over. Straight lines stay as they are, corners too.
 */
function smoothedLoop(loop: CadModifierProfileLoop): CadModifierProfileLoop {
  type Pt = { x: number; z: number };
  // A quadratic curve's one control point serves both ends: as a cubic each end has its own.
  let from: Pt = { x: loop.x, z: loop.z };
  const segments = loop.segments.map((segment) => {
    const start = from;
    from = segment;
    if (segment.kind !== "bezier") return { ...segment };
    if (segment.controls.length !== 1) return { ...segment, controls: segment.controls.map((control) => ({ ...control })) };
    const [control] = segment.controls;
    const third = (a: Pt, b: Pt) => ({ x: a.x + (2 / 3) * (b.x - a.x), z: a.z + (2 / 3) * (b.z - a.z) });
    return { ...segment, controls: [third(start, control), third({ x: segment.x, z: segment.z }, control)] };
  });
  const count = segments.length;
  const point = (index: number): Pt => (index < 0 ? { x: loop.x, z: loop.z } : segments[index]);
  // The direction a segment arrives in, and leaves in.
  const arrival = (index: number): Pt => {
    const segment = segments[index];
    const before = segment.kind === "bezier" ? segment.controls[segment.controls.length - 1] : point(index - 1);
    return { x: segment.x - before.x, z: segment.z - before.z };
  };
  const departure = (index: number): Pt => {
    const segment = segments[index];
    const origin = point(index - 1);
    const after = segment.kind === "bezier" ? segment.controls[0] : segment;
    return { x: after.x - origin.x, z: after.z - origin.z };
  };
  const turnOf = (a: Pt, b: Pt) => {
    const turn = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z);
    return turn;
  };
  const rotate = (center: Pt, target: Pt, angle: number): Pt => {
    const dx = target.x - center.x;
    const dz = target.z - center.z;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: center.x + dx * cos - dz * sin, z: center.z + dx * sin + dz * cos };
  };
  for (let index = 0; index < count; index += 1) {
    const before = (index + count - 1) % count;
    const turn = turnOf(arrival(before), departure(index));
    if (Math.abs(turn) < 1e-12 || Math.abs(turn) > SMOOTH_TURN) continue;
    const joint = segments[before];
    const arriving = segments[before];
    const leaving = segments[index];
    // A straight neighbour keeps its direction; between two curves each turns half way.
    const turnArriving = leaving.kind === "line" ? turn : arriving.kind === "line" ? 0 : turn / 2;
    const turnLeaving = arriving.kind === "line" ? -turn : leaving.kind === "line" ? 0 : -turn / 2;
    if (arriving.kind === "line" && leaving.kind === "line") continue;
    if (arriving.kind === "bezier" && turnArriving !== 0) {
      const last = arriving.controls.length - 1;
      arriving.controls[last] = rotate(joint, arriving.controls[last], turnArriving);
    }
    if (leaving.kind === "bezier" && turnLeaving !== 0) leaving.controls[0] = rotate(joint, leaving.controls[0], turnLeaving);
  }
  return { x: loop.x, z: loop.z, segments };
}

/** A side face narrower than this (mm) is a leftover of the kernel's offset, not part of a letter. */
const SLIVER_WIDTH = 0.05;

/**
 * The solid without the slivers its sides can carry: where the kernel moves an outline out past a
 * sharp inside corner it leaves a side face a hundredth of a millimetre wide, and a fillet will not
 * go over it. The faces beside it are carried on to meet, which the kernel does for removing small
 * features. The solid as it is when that does not work out.
 */
function withoutSlivers(cad: OcctKernel, solid: ShapeHandle, height: number) {
  return withSolidHandles(cad, (own) => {
    const slivers = cad.getSubShapes(solid, "face").map(own).filter((face) => {
      const box = cad.getBoundingBox(face);
      // A side face: not one of the flat ends.
      return !(Math.abs(box.ymax - box.ymin) < 1e-9) && cad.getSurfaceArea(face) < height * SLIVER_WIDTH;
    });
    if (!slivers.length) return solid;
    try {
      const volume = cad.getVolume(solid);
      const cleaned = own(cad.defeature(solid, slivers, 0));
      const solids = cad.isSolid(cleaned) ? [cleaned] : cad.getSubShapes(cleaned, "solid").map(own);
      if (solids.length === 1 && cad.isValid(solids[0]) && Math.abs(cad.getVolume(solids[0]) - volume) <= 1e-3 * volume) return solids[0];
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
    return solid;
  });
}

/**
 * `forStep`: the body goes into a STEP file, where a widened text's moved curves have to be curves of their own
 * (withoutOffsetCurves). The edge tool keeps the kernel's offset curves: their walls take a fillet on the top edge,
 * the splines' do not (cadTextGrow.e2e.ts).
 */
export type ProfileSolidOptions = { forStep?: boolean };

/**
 * An edge's curve as a B-spline through points of it, leaving and arriving in the curve's own directions, so it
 * meets its neighbours as the curve did. The kernel has no B-spline of an offset curve to hand out (a moved font
 * curve has none that is exact), so the points are doubled until the spline is as long as the curve to a millionth:
 * a spline that strays from the curve between its points is longer. Throws when it does not get there.
 */
function splineOfEdge(cad: OcctKernel, edge: ShapeHandle) {
  return withSolidHandles(cad, (own) => {
    const { first, last } = cad.curveParameters(edge);
    const length = cad.curveLength(edge);
    for (let spans = 8; spans <= 128; spans *= 2) {
      const points = Array.from({ length: spans + 1 }, (_, index) => cad.curvePointAtParam(edge, first + ((last - first) * index) / spans));
      const spline = own(cad.interpolatePointsWithTangents(points, cad.curveTangent(edge, first), cad.curveTangent(edge, last)));
      if (Math.abs(cad.curveLength(spline) - length) <= 1e-6 * length + 1e-9) return spline;
    }
    throw new Error("A moved curve of the widened text has no spline close enough");
  });
}

/**
 * A flat face with its moved curves as curves of their own (Issue #2128): the kernel moves a letter's curve out as
 * an offset curve - the font's curve and a distance - and a wall pushed up from one is a surface the STEP writer
 * leaves without its curve, so the file read back without that wall (OrcaSlicer: hundreds of non-manifold edges and
 * most of the layer gone). Each such edge is replaced by a B-spline along it (splineOfEdge); lines and arcs stay.
 * Throws when the face does not come back the same - the caller then builds the outline of straight pieces.
 */
function withoutOffsetCurves(cad: OcctKernel, face: ShapeHandle) {
  return withSolidHandles(cad, (own) => {
    let replaced = 0;
    const rebuilt = (wire: ShapeHandle) => own(cad.makeWire(cad.getSubShapes(wire, "edge").map(own).map((edge) => {
      if (cad.curveType(edge) !== "offset") return edge;
      replaced += 1;
      return own(splineOfEdge(cad, edge));
    })));
    const outer = own(cad.outerWire(face));
    const outerWire = rebuilt(outer);
    const holes = cad.getSubShapes(face, "wire").map(own).filter((wire) => !cad.isSame(wire, outer)).map(rebuilt);
    if (replaced === 0) return face;
    let plain = own(cad.makeFace(outerWire));
    if (holes.length > 0) plain = own(cad.addHolesInFace(plain, holes));
    plain = validFace(cad, plain, own);
    const area = cad.getSurfaceArea(face);
    if (!(Math.abs(cad.getSurfaceArea(plain) - area) <= 1e-4 * area)) throw new Error("The widened text's curves did not keep its outline");
    return plain;
  });
}

/**
 * A widened text (profile.grow) as one exact solid: every letter's outline moved out by the kernel,
 * its counters moved in (and gone where they close up), the letters joined as flat faces - the
 * joining of flat faces is robust where that of the curved walls of two prisms is not - and the
 * face pushed up once. Throws when anything is off - the caller then builds `profile.loops`, the
 * polygon outline of the same body.
 */
export function grownProfileSolid(cad: OcctKernel, profile: CadModifierProfilePart, options: ProfileSolidOptions = {}) {
  return withSolidHandles(cad, (own) => {
    const grow = profile.grow!;
    const tolerance = profileExtent(profile) * 1e-6;
    const height = profile.height;
    let joined: ShapeHandle | null = null;
    for (const region of grow.regions) {
      const outerWire = own(loopWire(cad, smoothedLoop(region.outer), tolerance));
      let face: ShapeHandle;
      const cutAway = (hole: ShapeHandle) => {
        face = validFace(cad, own(cad.cut(face, hole)), own);
      };
      if (grow.width > 0) {
        const wider = offsetFaces(cad, outerWire, grow.width, true, own);
        if (!wider) throw new Error("A letter could not be widened by the kernel");
        face = wider.faces[0];
        // The voids that close up inside it are holes in the letters, except in a silhouette.
        if (!grow.silhouette) wider.pockets.forEach(cutAway);
      } else {
        face = validFace(cad, own(cad.makeFace(outerWire)), own);
      }
      for (const hole of grow.silhouette ? [] : region.holes) {
        const wire = own(loopWire(cad, smoothedLoop(hole), tolerance));
        // A counter that the widening has closed leaves nothing to cut.
        const smaller = grow.width > 0 ? offsetFaces(cad, wire, -grow.width, false, own)?.faces : [validFace(cad, own(cad.makeFace(wire)), own)];
        (smaller ?? []).forEach(cutAway);
      }
      joined = joined ? own(cad.fuse(joined, face)) : face;
    }
    if (!joined) throw new Error("The widened text has no letters");
    let face = validFace(cad, own(cad.unifySameDomain(joined)), own);
    // Letters that run together once wider can close a pocket between them; a silhouette has none.
    if (grow.silhouette && cad.getSubShapes(face, "wire").map(own).length > 1) face = validFace(cad, own(cad.makeFace(own(cad.outerWire(face)))), own);
    if (options.forStep) face = own(withoutOffsetCurves(cad, face));
    let solid = own(withoutSlivers(cad, own(faceSolid(cad, face, height)), height));
    if (!cad.isSolid(solid) || !cad.isValid(solid)) throw new Error("The widened text is not a valid solid");
    const volume = cad.getVolume(solid);
    const expected = grow.area * height;
    if (!(Math.abs(volume - expected) <= 0.05 * expected)) throw new Error("The widened text does not keep the outline's volume");
    return solid;
  });
}

/**
 * A slotted screw hole (Discussion #1531): the half-section turned whole at each end of the slot, and the whole
 * section - the half-section and its mirror image across the axis - pushed along the slot from one end to the
 * other, fused into one body and its faces that continue each other merged, so each half cone or half cylinder
 * at an end meets the flat side along the slot in one tangent seam. The slot runs along y, or along x with
 * `alongX`; the profile's transform then stands it in the shape.
 */
function slottedRevolutionSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  return withSolidHandles(cad, (own) => {
    const slot = profile.slot;
    const loop = profile.loops[0];
    if (!slot || profile.loops.length !== 1 || loop.segments.some((segment) => segment.kind !== "line")) throw new Error("A slotted hole needs one section of straight lines");
    const points = [{ x: loop.x, z: loop.z }, ...loop.segments.map((segment) => ({ x: segment.x, z: segment.z }))];
    // The section's corners off the axis, bottom to top; the mirror image runs back down on the other side.
    const side = points.filter((point) => point.x > tolerance);
    if (side.length < 2) throw new Error("A slotted hole's section has no width");
    const whole = [...side, ...side.slice().reverse().map((point) => ({ x: -point.x, z: point.z }))];
    const wholeLoop: CadModifierProfileLoop = { x: whole[0].x, z: whole[0].z, segments: [...whole.slice(1), whole[0]].map((point) => ({ kind: "line" as const, x: point.x, z: point.z })) };
    const turned = own(cad.revolve(own(cad.makeFace(own(loopWire(cad, loop, tolerance)))), { point: ORIGIN, direction: { x: 0, y: 0, z: 1 } }, TWO_PI));
    const half = slot.length / 2;
    const middle = own(cad.translate(own(faceSolid(cad, own(cad.makeFace(own(loopWire(cad, wholeLoop, tolerance)))), slot.length)), 0, -half, 0));
    const fused = own(cad.fuse(own(cad.fuse(own(cad.translate(turned, 0, half, 0)), middle)), own(cad.translate(turned, 0, -half, 0))));
    let solid = own(cad.unifySameDomain(fused));
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The slotted hole did not become one solid");
    // Along x: a quarter turn about the axis takes the slot from y to x.
    solid = slot.alongX ? own(cad.transform(solids[0], [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0])) : solids[0];
    if (!cad.isValid(solid) || !(cad.getVolume(solid) > 0)) throw new Error("The slotted hole is not a valid solid");
    return solid;
  });
}

/**
 * A sloped rounded box's ends rounded after its top was cut (Discussion #1544): the bottom's edges lie in y = 0,
 * the top's are every other edge but the upright lines where the walls meet their rounded corners.
 */
function roundedTrimmedEnds(cad: OcctKernel, solid: ShapeHandle, top: number, bottom: number): ShapeHandle {
  if (!(top > 1e-4) && !(bottom > 1e-4)) return solid;
  return withSolidHandles(cad, (own) => {
    const atBottom = (edge: ShapeHandle) => {
      const box = cad.getBoundingBox(edge);
      return Math.abs(box.ymax) < 1e-6 && Math.abs(box.ymin) < 1e-6;
    };
    const round = (body: ShapeHandle, edges: ShapeHandle[], radius: number) => {
      if (edges.length === 0) throw new Error("The sloped profile solid has no edges to round");
      const rounded = own(cad.fillet(body, edges, radius));
      if (!cad.isSolid(rounded) || !cad.isValid(rounded) || !(cad.getVolume(rounded) > 0)) throw new Error("The rounded ends of the sloped profile solid are not valid");
      return rounded;
    };
    const edges = cad.getSubShapes(solid, "edge").map(own);
    const bottomEdges: ShapeHandle[] = [];
    const topEdges: ShapeHandle[] = [];
    for (const edge of edges) {
      const box = cad.getBoundingBox(edge);
      if (Math.abs(box.ymax) < 1e-6 && Math.abs(box.ymin) < 1e-6) {
        bottomEdges.push(edge);
      } else if (!(Math.abs(box.xmax - box.xmin) < 1e-6 && Math.abs(box.zmax - box.zmin) < 1e-6)) {
        topEdges.push(edge);
      }
    }
    if (Math.abs(top - bottom) < 1e-9) return round(solid, [...topEdges, ...bottomEdges], top);
    let rounded = top > 1e-4 ? round(solid, topEdges, top) : solid;
    if (bottom > 1e-4) rounded = round(rounded, cad.getSubShapes(rounded, "edge").map(own).filter(atBottom), bottom);
    return rounded;
  });
}

/**
 * A closed polyhedron of planar faces (such as the trapezohedron), built face by face
 * so every face is an exact plane and sewn into one outward-facing valid solid.
 */
function polyhedronSolid(cad: OcctKernel, profile: CadModifierProfilePart, tolerance: number) {
  return withSolidHandles(cad, (own) => buildPolyhedronSolid(cad, own, profile, tolerance));
}

function buildPolyhedronSolid(cad: OcctKernel, own: OwnShape, profile: CadModifierProfilePart, tolerance: number) {
  const polygons = profile.faces ?? [];
  const faces = polygons.map((points) => {
    const edges = points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])));
    return own(cad.makeFace(own(cad.makeWire(edges))));
  });
  const sewn = own(cad.sew(faces, tolerance * 100));
  const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
  if (shells.length !== 1) throw new Error(`The polyhedron faces did not close into one shell (${shells.length})`);
  let solid = own(cad.makeSolid(shells[0]));
  if (!(cad.getVolume(solid) > 0)) solid = own(cad.makeSolid(own(cad.reverseShape(shells[0]))));
  if (!cad.isValid(solid) || !(cad.getVolume(solid) > 0)) throw new Error("The polyhedron faces did not make a valid solid");
  return solid;
}

export function profileExtrusionSolid(cad: OcctKernel, profile: CadModifierProfilePart, options: ProfileSolidOptions = {}): ShapeHandle {
  if (profile.trim && profile.kind === "extrusion") {
    return withSolidHandles(cad, (own) => {
      // Slope along: the plain body, and what of it lies inside the side outline pushed across.
      // A rounded box's rounded ends are rounded after the cut, so the top's round follows the slope (Discussion #1544).
      const base = own(profileExtrusionSolid(cad, { ...profile, trim: undefined, capFillet: undefined, capFilletBottom: undefined }));
      const trim = profile.trim!;
      const face = own(cad.makeFace(own(loopWire(cad, trim.loops[0], profileExtent(profile) * 1e-6))));
      const prism = own(cad.transform(own(cad.extrude(face, 0, trim.height, 0)), trim.frame));
      const kept = own(cad.common(base, prism));
      const solids = cad.isSolid(kept) ? [kept] : cad.getSubShapes(kept, "solid").map(own);
      if (solids.length !== 1 || !cad.isValid(solids[0]) || !(cad.getVolume(solids[0]) > 0)) throw new Error("The trimmed profile solid is not valid");
      return own(roundedTrimmedEnds(cad, solids[0], profile.capFillet ?? 0, profile.capFilletBottom ?? profile.capFillet ?? 0));
    });
  }
  validateCadProfile(profile);
  if (profile.kind === "extrusion" && profile.pulley) return pulleySolid(cad, profile, profile.pulley);
  if (profile.kind === "extrusion" && profile.layers?.length) return layeredExtrusionSolid(cad, profile, profile.layers);
  if (profile.kind === "extrusion" && profile.grow) {
    try {
      return grownProfileSolid(cad, profile, options);
    } catch (error) {
      // A kernel that has run out of room is for the caller to reset; anything else the outline of straight pieces answers.
      if (isKernelMemoryFault(error)) throw error;
    }
  }
  const tolerance = profileExtent(profile) * 1e-6;
  if (profile.kind === "polyhedron") return polyhedronSolid(cad, profile, tolerance);
  if (profile.kind === "loft") {
    return withSolidHandles(cad, (own) => {
      const solid = own(loftSolid(cad, profile, tolerance));
      if (!cad.isSolid(solid) || !cad.isValid(solid)) throw new Error("The lofted profile solid is not valid");
      if (!(cad.getVolume(solid) > 0)) throw new Error("The lofted profile solid is inside out");
      return profile.capChamfer && profile.capChamfer.size > 1e-4 ? own(chamferedLoft(cad, solid, profile)) : solid;
    });
  }
  if (profile.kind === "revolution" && profile.slot && profile.slot.length > 0) {
    if (!profile.separateParts || profile.loops.length < 2) return slottedRevolutionSolid(cad, profile, tolerance);
    // A slotted hole in two bodies (a counterbore's bridge layer, Discussion #3327): each along the slot on its own.
    return withSolidHandles(cad, (own) => own(cad.makeCompound(profile.loops.map((loop) => own(slottedRevolutionSolid(cad, { ...profile, loops: [loop] }, tolerance))))));
  }
  if (profile.kind === "revolution" && profile.separateParts) {
    return withSolidHandles(cad, (own) => {
      const parts: ShapeHandle[] = [];
      for (const loop of profile.loops) {
        const face = own(cad.makeFace(own(loopWire(cad, loop, tolerance, options.forStep))));
        const turned = own(cad.revolve(face, { point: ORIGIN, direction: { x: 0, y: 0, z: 1 } }, TWO_PI));
        const solids = cad.isSolid(turned) ? [turned] : cad.getSubShapes(turned, "solid").map(own);
        if (solids.length !== 1 || !cad.isValid(solids[0]) || !(cad.getVolume(solids[0]) > 0)) {
          throw new Error("A revolved part of the profile solid is not valid");
        }
        parts.push(solids[0]);
      }
      return parts.length === 1 ? parts[0] : own(cad.makeCompound(parts));
    });
  }
  return withSolidHandles(cad, (own) => {
    const [outer, ...holes] = profile.loops;
    let face = own(cad.makeFace(own(loopWire(cad, outer, tolerance, options.forStep && profile.kind === "revolution"))));
    if (holes.length > 0) face = own(cad.addHolesInFace(face, holes.map((hole) => own(loopWire(cad, hole, tolerance)))));
    // A revolution turns its half-section once around the Z axis; the result stands along Z.
    let solid = own(profile.kind === "revolution"
      ? cad.revolve(face, { point: ORIGIN, direction: { x: 0, y: 0, z: 1 } }, TWO_PI)
      : profile.kind === "sweep"
        ? sweptSolid(cad, face, profile, profileExtent(profile))
        : cad.extrude(face, 0, profile.height, 0));
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The profile did not become one solid");
    solid = solids[0];
    const isValid = (candidate: ShapeHandle) => {
      try {
        return Boolean(cad.isValid(candidate));
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        return false;
      }
    };
    const solidValid = isValid(solid);
    if (!solidValid && profile.kind !== "extrusion") throw new Error("The turned or swept profile solid is not valid");
    if (!solidValid) {
      // Some font outlines (the "1" of the Rounded face, for one) come out of
      // the face builder flagged invalid, and the kernel's own repair fixes
      // them. It is only kept when it did not change the body: its volume has to
      // match the outline's area times the height - elsewhere the repair can
      // throw away most of a glyph and still call the rest valid.
      const repaired = own(cad.fixShape(solid));
      const repairedSolids = cad.isSolid(repaired) ? [repaired] : cad.getSubShapes(repaired, "solid").map(own);
      if (repairedSolids.length !== 1 || !isValid(repairedSolids[0])) throw new Error("The profile solid is not valid");
      const expectedVolume = profileArea(profile) * profile.height;
      if (!(Math.abs(cad.getVolume(repairedSolids[0]) - expectedVolume) <= 0.005 * expectedVolume)) {
        throw new Error("The repaired profile solid does not keep the outline's volume");
      }
      solid = repairedSolids[0];
    }
    if (!(cad.getVolume(solid) > 0)) throw new Error("The profile solid is inside out");
    // A flare at the foot or top (shapeFlare.ts) runs out from the walls of the plain extrusion.
    if (profile.flare && profile.kind === "extrusion") return own(flaredSolid(cad, solid, profile.height, profile.flare));
    const topFillet = profile.capFillet ?? 0;
    const bottomFillet = profile.capFilletBottom ?? topFillet;
    if ((topFillet > 1e-4 || bottomFillet > 1e-4) && profile.kind === "extrusion") {
      // The flat ends of the extrusion: every edge lying in the plane y = 0 (the bottom) or y = height (the top).
      const endEdges = (body: typeof solid, atTop: boolean) => cad.getSubShapes(body, "edge").map(own).filter((edge) => {
        const box = cad.getBoundingBox(edge);
        return Math.abs(box.ymax - box.ymin) < 1e-6 && Math.abs(box.ymin - (atTop ? profile.height : 0)) < 1e-6;
      });
      const roundEnd = (body: typeof solid, atTop: boolean, radius: number) => {
        const rounded = own(cad.fillet(body, endEdges(body, atTop), radius));
        if (!cad.isSolid(rounded) || !isValid(rounded) || !(cad.getVolume(rounded) > 0)) throw new Error("The rounded ends of the profile solid are not valid");
        return rounded;
      };
      const roundBoth = (topRadius: number, bottomRadius: number) => {
        // One radius at both ends is one fillet; two radii are two, each end on its own and the other end left as it was.
        if (Math.abs(topRadius - bottomRadius) < 1e-9) {
          const topEnd: ShapeHandle[] = [];
          const bottomEnd: ShapeHandle[] = [];
          for (const edge of cad.getSubShapes(solid, "edge").map(own)) {
            const box = cad.getBoundingBox(edge);
            if (Math.abs(box.ymax - box.ymin) >= 1e-6) continue;
            if (Math.abs(box.ymin - profile.height) < 1e-6) topEnd.push(edge);
            if (Math.abs(box.ymin) < 1e-6) bottomEnd.push(edge);
          }
          const rounded = own(cad.fillet(solid, [...topEnd, ...bottomEnd], topRadius));
          if (!cad.isSolid(rounded) || !isValid(rounded) || !(cad.getVolume(rounded) > 0)) throw new Error("The rounded ends of the profile solid are not valid");
          return rounded;
        }
        let rounded = solid;
        if (topRadius > 1e-4) rounded = roundEnd(rounded, true, topRadius);
        if (bottomRadius > 1e-4) rounded = roundEnd(rounded, false, bottomRadius);
        return rounded;
      };
      try {
        return roundBoth(topFillet, bottomFillet);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        // The two ends rounded so far that they meet in the middle (the slider at its end: 20 × 20 × 10 with 5 mm, or
        // 3 and 7 mm) leave no side wall, and the kernel refuses. 0.01 mm less on each end is the first step it takes,
        // so the radii are trimmed together to 0.02 mm short of the height, far below what a printer shows.
        // An end rounded to exactly half the narrower side leaves no flat cap either: 0.01 mm less is the first radius
        // the kernel takes (Antigravity, PR #2443).
        const solidBox = cad.getBoundingBox(solid);
        const cap = Math.min(solidBox.xmax - solidBox.xmin, solidBox.zmax - solidBox.zmin) / 2 - 0.01;
        let [topRadius, bottomRadius] = [topFillet, bottomFillet];
        let trimmed = false;
        if (cap > 0.02 && (topRadius > cap || bottomRadius > cap)) {
          topRadius = Math.min(topRadius, cap);
          bottomRadius = Math.min(bottomRadius, cap);
          trimmed = true;
        }
        const sum = topRadius + bottomRadius;
        const limit = profile.height - 0.02;
        if (sum > limit && limit > 0.02) {
          const scale = limit / sum;
          topRadius *= scale;
          bottomRadius *= scale;
          trimmed = true;
        }
        if (trimmed) return roundBoth(topRadius, bottomRadius);
        throw error;
      }
    }
    if (profile.capChamfer && profile.capChamfer.size > 1e-4 && profile.kind === "extrusion") {
      // A turned bound: the axis on y, a cone at 45 degrees at each end and
      // room to spare in between; what the extrusion has in common with it.
      const { radius, size } = profile.capChamfer;
      const h = profile.height;
      // The cones run on past the full radius, but stop short of the middle: on
      // a short grip a millimetre more would bring the two together or across.
      const gap = h / 2 - size;
      if (!(gap > 1e-4)) throw new Error("The chamfered ends of the profile solid are not valid");
      const spare = radius + Math.min(1, gap / 2);
      const section = [
        { x: 0, y: 0 }, { x: radius - size, y: 0 }, { x: spare, y: spare - radius + size },
        { x: spare, y: h - (spare - radius + size) }, { x: radius - size, y: h }, { x: 0, y: h },
      ].map((point) => ({ x: point.x, y: point.y, z: 0 }));
      const wire = own(cad.makeWire(section.map((point, index) => own(cad.makeLineEdge(point, section[(index + 1) % section.length])))));
      const bound = own(cad.revolve(own(cad.makeFace(wire)), { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } }, Math.PI * 2));
      const common = own(cad.common(solid, bound));
      const solids = cad.isSolid(common) ? [common] : cad.getSubShapes(common, "solid").map(own);
      if (solids.length !== 1 || !isValid(solids[0]) || !(cad.getVolume(solids[0]) > 0)) throw new Error("The chamfered ends of the profile solid are not valid");
      return solids[0];
    }
    if (profile.kind === "revolution" && profile.pulleyBore) {
      solid = own(cad.transform(solid, Z_TO_Y_UP));
      solid = own(cad.cut(solid, own(shaftBoreCutter(cad, profile.pulleyBore.radius, profile.pulleyBore.flat, profile.height))));
      const cutSolids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
      if (cutSolids.length !== 1 || !isValid(cutSolids[0]) || !(cad.getVolume(cutSolids[0]) > 0)) {
        throw new Error("The pulley body with its shaft bore is not a valid solid");
      }
      return cutSolids[0];
    }
    return solid;
  });
}

/** z up to y up: (x, y, z) -> (x, z, -y). */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/**
 * Stacked horizontal extrusions fused into one solid (e.g. a keyhole hanger's opening [0..lip] and chamber [lip..height]).
 */
function layeredExtrusionSolid(
  cad: OcctKernel,
  profile: CadModifierProfilePart,
  layers: NonNullable<CadModifierProfilePart["layers"]>,
): ShapeHandle {
  const tolerance = profileExtent(profile) * 1e-6;
  return withSolidHandles(cad, (own) => {
    const parts: ShapeHandle[] = [];
    for (const layer of layers) {
      const [outer, ...holes] = layer.loops;
      let face = own(cad.makeFace(own(loopWire(cad, outer, tolerance))));
      if (holes.length > 0) face = own(cad.addHolesInFace(face, holes.map((hole) => own(loopWire(cad, hole, tolerance)))));
      let layerSolid = own(cad.extrude(face, 0, layer.top - layer.bottom, 0));
      if (Math.abs(layer.bottom) > 1e-12) layerSolid = own(cad.translate(layerSolid, 0, layer.bottom, 0));
      const layerSolids = cad.isSolid(layerSolid) ? [layerSolid] : cad.getSubShapes(layerSolid, "solid").map(own);
      if (layerSolids.length !== 1) throw new Error("A profile layer did not become one solid");
      parts.push(layerSolids[0]);
    }
    let solid = parts[0];
    for (let i = 1; i < parts.length; i += 1) solid = own(cad.fuse(solid, parts[i]));
    if (parts.length > 1) solid = own(cad.unifySameDomain(solid));
    const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid").map(own);
    if (solids.length !== 1) throw new Error("The layered profile did not become one solid");
    if (!cad.isValid(solids[0]) || !(cad.getVolume(solids[0]) > 0)) throw new Error("The layered profile solid is not valid");
    return solids[0];
  });
}

/**
 * A GT2 pulley (Discussions #1319 and #2603): the toothed band pushed up between its two heights, the
 * thrust rings, flanges and hub as cylinders on the y axis joined to it, and the bore or stepped bearing
 * seat cut through all of it last.
 */
function pulleySolid(cad: OcctKernel, profile: CadModifierProfilePart, pulley: NonNullable<CadModifierProfilePart["pulley"]>): ShapeHandle {
  const { teethBottom, teethTop, discs, boreRadius, bearing } = pulley;
  if (!(teethTop > teethBottom && teethBottom >= 0 && boreRadius >= 0 && discs.every((disc) => disc.top > disc.bottom && disc.radius > 0))) {
    throw new Error("The pulley's measures are out of range");
  }
  return withSolidHandles(cad, (own) => {
    const one = (shape: ShapeHandle, what: string) => {
      const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
      if (solids.length !== 1) throw new Error(`The pulley ${what} came out as ${solids.length} solids`);
      return solids[0];
    };
    const cylinder = (radius: number, bottom: number, top: number) => own(cad.translate(own(cad.transform(own(cad.makeCylinder(radius, top - bottom)), Z_TO_Y_UP)), 0, bottom, 0));
    const face = own(cad.makeFace(own(loopWire(cad, profile.loops[0], profileExtent(profile) * 1e-6))));
    let solid = one(own(cad.translate(own(cad.extrude(face, 0, teethTop - teethBottom, 0)), 0, teethBottom, 0)), "teeth");
    for (const disc of discs) solid = one(own(cad.fuse(solid, cylinder(disc.radius, disc.bottom, disc.top))), "with its flanges and hub");
    if (bearing) {
      if (bearing.bothEnds) {
        solid = one(own(cad.cut(solid, cylinder(bearing.throughRadius, -1, profile.height + 1))), "with its bearing through-hole");
        solid = one(own(cad.cut(solid, cylinder(bearing.seatRadius, -1, bearing.depth))), "with its bottom bearing seat");
        solid = one(own(cad.cut(solid, cylinder(bearing.seatRadius, profile.height - bearing.depth, profile.height + 1))), "with its top bearing seat");
      } else if (bearing.hasShoulder) {
        solid = one(own(cad.cut(solid, cylinder(bearing.throughRadius, -1, profile.height + 1))), "with its bearing through-hole");
        solid = one(own(cad.cut(solid, cylinder(bearing.seatRadius, -1, bearing.depth))), "with its bearing seat");
      } else {
        solid = one(own(cad.cut(solid, cylinder(bearing.seatRadius, -1, profile.height + 1))), "with its bearing seat");
      }
    } else if (boreRadius > 0) {
      // Round, or with the flats of a motor shaft (Discussion #2436).
      solid = one(own(cad.cut(solid, own(shaftBoreCutter(cad, boreRadius, pulley.boreFlat, profile.height)))), "with its bore");
    }
    if (!cad.isValid(solid) || !(cad.getVolume(solid) > 0)) throw new Error("The pulley body is not a valid solid");
    return solid;
  });
}

/**
 * A tapered or leaning knurl (#630) with its 45 degree ends: the loft meets a
 * turned bound whose section is the straight cone the display mesh has,
 * narrowed by the taper at each height and sheared by the lean. The cone is
 * followed through three heights per end, so the narrowing does not bend it.
 */
function chamferedLoft(cad: OcctKernel, solid: ShapeHandle, profile: CadModifierProfilePart) {
  return withSolidHandles(cad, (own) => {
    const { radius, size, bottomScale = 1, topScale = 1, lean } = profile.capChamfer as NonNullable<CadModifierProfilePart["capChamfer"]>;
    const h = profile.height;
    const scaleAt = (y: number) => bottomScale + (topScale - bottomScale) * (y / h);
    const cone = (y: number) => (radius - size + Math.min(y, h - y)) * scaleAt(y);
    const wide = (radius + 2 * size) * Math.max(bottomScale, topScale);
    if (!(h / 2 - size > 1e-4)) throw new Error("The chamfered ends of the lofted profile solid are not valid");
    // Past the chamfer, but short of the middle: with a chamfer of a quarter of
    // the height or more the two ends of the bound would meet there.
    const reach = Math.min(2 * size, (size + h / 2) / 2);
    const section = [
      { x: 0, y: 0 }, { x: cone(0), y: 0 }, { x: cone(size), y: size }, { x: cone(reach), y: reach },
      { x: wide, y: reach }, { x: wide, y: h - reach },
      { x: cone(h - reach), y: h - reach }, { x: cone(h - size), y: h - size }, { x: cone(h), y: h }, { x: 0, y: h },
    ].map((point) => ({ x: point.x, y: point.y, z: 0 }));
    const wire = own(cad.makeWire(section.map((point, index) => own(cad.makeLineEdge(point, section[(index + 1) % section.length])))));
    let bound = own(cad.revolve(own(cad.makeFace(wire)), { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } }, Math.PI * 2));
    if (lean && (Math.abs(lean.x) > 1e-9 || Math.abs(lean.z) > 1e-9)) {
      bound = own(cad.generalTransform(bound, [1, lean.x / h, 0, 0, 0, 1, 0, 0, 0, lean.z / h, 1, 0]));
    }
    const common = own(cad.common(solid, bound));
    const solids = cad.isSolid(common) ? [common] : cad.getSubShapes(common, "solid").map(own);
    if (solids.length !== 1 || !cad.isValid(solids[0]) || !(cad.getVolume(solids[0]) > 0)) throw new Error("The chamfered ends of the lofted profile solid are not valid");
    return solids[0];
  });
}

function meshedBounds(cad: OcctKernel, solid: ShapeHandle, deflection: number) {
  const probe = cad.copy(solid);
  try {
    const { positions } = cad.tessellate(probe, { linearDeflection: Math.max(1e-4, deflection), angularDeflection: 0.5 });
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let index = 0; index + 2 < positions.length; index += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        bounds[axis] = Math.min(bounds[axis], positions[index + axis]);
        bounds[axis + 3] = Math.max(bounds[axis + 3], positions[index + axis]);
      }
    }
    return bounds;
  } finally {
    cad.release(probe);
  }
}

/**
 * Null when the exact body agrees with the display mesh it replaces, otherwise
 * what disagrees. The mesh only approximates the arcs, so the check is loose:
 * it catches a body in the wrong place, turned or mirrored the wrong way, or
 * missing a large part of its volume - not small differences in detail, which
 * the tests compare shape by shape.
 */
export function cadProfileSolidMismatch(cad: OcctKernel, solid: ShapeHandle, expected: CadModifierProfilePart["expected"]) {
  if (!expected || expected.bounds.length !== 6 || ![...expected.bounds, expected.volume].every(Number.isFinite)) return null;
  const box = cad.getBoundingBox(solid);
  const actual = [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax];
  const size = Math.max(
    expected.bounds[3] - expected.bounds[0],
    expected.bounds[4] - expected.bounds[1],
    expected.bounds[5] - expected.bounds[2],
  );
  const boundsTolerance = 0.05 * size + 0.05;
  const differ = (bounds: number[]) => Math.max(...bounds.map((value, index) => Math.abs(value - expected.bounds[index])));
  let worst = differ(actual);
  if (!(worst <= boundsTolerance)) {
    // The kernel's box is loose on a turned curved face - a tipped half
    // sphere measured 4 mm too big - so ask a coarse mesh of a copy (a copy,
    // so the body itself keeps no triangulation the preview would reuse).
    // Its vertices lie on the faces: that box is short of the true one by the
    // deflection at most, 0.5 % of the size - a tenth of the tolerance.
    worst = differ(meshedBounds(cad, solid, size * 5e-3));
  }
  if (!(worst <= boundsTolerance)) return `bounds differ by ${worst.toFixed(3)} mm`;
  const volume = Math.abs(cad.getVolume(solid));
  const expectedVolume = Math.abs(expected.volume);
  if (!(Math.abs(volume - expectedVolume) <= 0.15 * expectedVolume + 1e-6)) {
    return `volume ${volume.toFixed(2)} instead of ${expectedVolume.toFixed(2)} mm³`;
  }
  return null;
}
