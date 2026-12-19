import type { OcctKernel, ShapeHandle } from "occt-wasm";
import {
  brickArchOpening,
  brickAxleHoleSpots,
  brickBarPlan,
  brickGutterGroove,
  brickStepHeights,
  brickCrossOutline,
  brickFencePlan,
  brickFrameOpening,
  brickGearOutline,
  brickHingePlan,
  brickHollowGroups,
  brickIsMotionPart,
  brickWheelGroove,
  brickBodyHeight,
  brickCells,
  brickGridX,
  brickGridZ,
  brickMeasures,
  brickPinHoles,
  brickPinSpots,
  brickRoundPlan,
  brickSettings,
  brickSlopeProfile,
  brickStudCentres,
  brickTubeSpots,
  type BrickFields,
  type BrickMeasures,
  type BrickSettings,
} from "@/lib/brick";

/*
 * The building brick's exact body, so the STEP export, a hole, Hollow and the edge tools take it as they take a box. It
 * is built from the same plan as the display mesh (brick.ts, brickGeometry.ts), piece for piece, with true circles where
 * the mesh draws chords: the outline raised, the hollow underneath taken out, the tubes and pins put back, the studs on
 * top. As the mesh, it is built in the kernel's frame (z up, the plan's y = -z of the part) and turned up into the
 * shape's own frame at the end (y up, the bottom at y = 0, centred on x and z), at the size its settings give; a box
 * stretched past that size stretches the body by the shape's transform.
 */

type Vec3 = { x: number; y: number; z: number };
type Point = [number, number];

const TINY = 1e-6;
/** z up to y up: (x, y, z) -> (x, z, -y). */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/**
 * The most studs, tubes, pins and pin holes a brick's exact body is built with. Each is a piece the kernel joins to the
 * body: a 32 × 32 baseplate (1,024 studs) takes it about 2 s, as does a hollow 20 × 20 brick (761 pieces). Past this
 * many a part (a 48 × 48 baseplate) keeps its mesh, as a very dense grating does.
 */
export const BRICK_EXACT_MAX_PIECES = 1200;

/** How many round pieces the exact body joins: studs, tubes, pins, pin holes and axle holes. */
export function brickPieceCount(fields: BrickFields): number {
  const settings = brickSettings(fields);
  const m = brickMeasures(settings);
  const cells = brickCells(settings);
  const grips = settings.brickHollow && !brickIsMotionPart(settings.brickType) ? brickTubeSpots(settings, cells).length + brickPinSpots(cells).length : 0;
  const beamHoles = settings.brickType === "beam" ? 3 * settings.brickLength : 0;
  return brickStudCentres(settings).length + grips + brickPinHoles(settings, m).xs.length + brickAxleHoleSpots(settings).length + beamHoles;
}

/** A closed outline in the kernel's plan (x, y) raised from z0 to z1. Null for an outline with no area. */
function prism(cad: OcctKernel, points: Point[], z0: number, z1: number): ShapeHandle | null {
  const kept = points.filter((point, index) => {
    const before = points[(index + points.length - 1) % points.length];
    return Math.hypot(point[0] - before[0], point[1] - before[1]) > TINY;
  });
  if (kept.length < 3 || z1 - z0 <= TINY || Math.abs(area(kept)) <= TINY) return null;
  const at = (point: Point): Vec3 => ({ x: point[0], y: point[1], z: z0 });
  const face = cad.makeFace(cad.makeWire(kept.map((point, index) => cad.makeLineEdge(at(point), at(kept[(index + 1) % kept.length])))));
  return cad.extrude(face, 0, 0, z1 - z0);
}

/** An upright cylinder at (x, y) of the kernel's plan, from z0 to z1. */
function upright(cad: OcctKernel, x: number, y: number, radius: number, z0: number, z1: number): ShapeHandle {
  return cad.translate(cad.makeCylinder(radius, z1 - z0), x, y, z0);
}

/** A tube from z0 to z1: one face with the bore left out, pushed up. */
function ring(cad: OcctKernel, x: number, y: number, outer: number, inner: number, z0: number, z1: number): ShapeHandle {
  const centre = { x, y, z: z0 };
  const up = { x: 0, y: 0, z: 1 };
  const face = cad.makeFace(cad.makeWire([cad.makeCircleEdge(centre, up, outer)]));
  const holed = cad.addHolesInFace(face, [cad.makeWire([cad.makeCircleEdge(centre, up, inner)])]);
  return cad.extrude(holed, 0, 0, z1 - z0);
}

/** A cylinder across the part (along the kernel's y), centred on y0, at x and height z. */
function across(cad: OcctKernel, x: number, y0: number, z: number, radius: number, length: number): ShapeHandle {
  // The cylinder's own axis (z) turned onto y: (x, y, z) -> (x, z, -y), then moved.
  return cad.transform(cad.makeCylinder(radius, length), [1, 0, 0, x, 0, 0, 1, y0 - length / 2, 0, -1, 0, z]);
}

function area(points: Point[]) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    sum += x0 * y1 - x1 * y0;
  }
  return sum / 2;
}

/** A convex outline moved inward by d on every side (the mesh's mitred offset): each side's half-plane, clipped in turn. */
export function insetConvex(points: Point[], d: number): Point[] {
  const sign = area(points) >= 0 ? 1 : -1;
  let out = points;
  for (let i = 0; i < points.length && out.length; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    const len = Math.hypot(bx - ax, by - ay);
    if (len <= TINY) continue;
    // The inward normal: left of the side for an outline drawn anticlockwise.
    const nx = (-(by - ay) / len) * sign;
    const ny = ((bx - ax) / len) * sign;
    const inside = (p: Point) => (p[0] - ax) * nx + (p[1] - ay) * ny - d;
    const next: Point[] = [];
    for (let k = 0; k < out.length; k += 1) {
      const p = out[k];
      const q = out[(k + 1) % out.length];
      const fp = inside(p);
      const fq = inside(q);
      if (fp >= 0) next.push(p);
      if ((fp >= 0) !== (fq >= 0)) {
        const t = fp / (fp - fq);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    out = next;
  }
  return out.length >= 3 && Math.abs(area(out)) > TINY ? out : [];
}

/**
 * The outline of a set of cells in the kernel's plan, moved inward by d: a rectangle, or a corner's L (where its two arms
 * meet, the inner corner moves out as the mesh's mitred offset moves it).
 */
function cellOutline(settings: BrickSettings, m: BrickMeasures, cells: [number, number][], d: number): Point[] {
  const is = cells.map(([i]) => i);
  const js = cells.map(([, j]) => j);
  const x0 = brickGridX(settings, m, Math.min(...is)) + d;
  const x1 = brickGridX(settings, m, Math.max(...is) + 1) - d;
  const z0 = brickGridZ(settings, m, Math.min(...js)) + d;
  const z1 = brickGridZ(settings, m, Math.max(...js) + 1) - d;
  if (x1 - x0 <= TINY || z1 - z0 <= TINY) return [];
  // The plan's z (towards the front) is the kernel's -y.
  const full = (Math.max(...is) - Math.min(...is) + 1) * (Math.max(...js) - Math.min(...js) + 1);
  if (cells.length === full) return [[x0, -z0], [x1, -z0], [x1, -z1], [x0, -z1]];
  const armX = brickGridX(settings, m, settings.brickArm) - d;
  const armZ = brickGridZ(settings, m, settings.brickArm) - d;
  return [[x0, -z0], [x1, -z0], [x1, -armZ], [armX, -armZ], [armX, -z1], [x0, -z1]];
}

/** What grips the studs of the part below, for a set of cells: tubes and pins from the bottom up to `top`. */
function grips(cad: OcctKernel, settings: BrickSettings, m: BrickMeasures, cells: [number, number][], top: number): ShapeHandle[] {
  const out: ShapeHandle[] = [];
  for (const [gx, gz] of brickTubeSpots(settings, cells)) {
    const x = brickGridX(settings, m, gx);
    const y = -brickGridZ(settings, m, gz);
    // A brick with axle holes has solid tubes: the cross hole goes through them (cellBody).
    out.push(settings.brickType === "axleHole" ? upright(cad, x, y, m.tubeOuter / 2, 0, top) : ring(cad, x, y, m.tubeOuter / 2, m.tubeInner / 2, 0, top));
  }
  for (const [gx, gz] of brickPinSpots(cells)) out.push(upright(cad, brickGridX(settings, m, gx), -brickGridZ(settings, m, gz), m.pin / 2, 0, top));
  return out;
}

const fuse = (cad: OcctKernel, body: ShapeHandle, pieces: ShapeHandle[]) => (pieces.length ? cad.fuseAll([body, ...pieces]) : body);
const cut = (cad: OcctKernel, body: ShapeHandle, tools: ShapeHandle[]) => (tools.length ? cad.cutAll(body, tools) : body);

/** A block, plate, tile, baseplate, corner, pin-hole brick or arch. */
function cellBody(cad: OcctKernel, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  const cells = brickCells(settings);
  const outer = prism(cad, cellOutline(settings, m, cells, m.gap), 0, height);
  if (!outer) throw new Error("The brick has no outline");
  let body = outer;
  const top = height - m.top;
  if (settings.brickHollow) {
    // An arch and a door are hollow in their posts, a window also in its sill, as their meshes.
    for (const { cells: group, top: groupTop } of brickHollowGroups(settings, m, cells, height)) {
      if (groupTop <= TINY || !group.length) continue;
      const inner = prism(cad, cellOutline(settings, m, group, m.gap + m.wall), -1, groupTop);
      if (inner) body = cad.cut(body, inner);
      body = fuse(cad, body, grips(cad, settings, m, group, groupTop));
    }
  }
  const half = (settings.brickWidth * m.pitch) / 2;
  const { centre, xs } = brickPinHoles(settings, m);
  if (xs.length) {
    if (settings.brickHollow) {
      const pieces = xs.map((x) => across(cad, x, 0, centre, m.hole / 2 + m.wall, 2 * half - 2 * m.gap));
      // One stud long, the sleeve fills the hollow from wall to wall and would close in the room above it: that is filled.
      if (settings.brickLength === 1 && top > centre) {
        const fill = prism(cad, cellOutline(settings, m, cells, m.gap + m.wall), centre, top + 1e-3);
        if (fill) pieces.push(fill);
      }
      body = cad.common(fuse(cad, body, pieces), outer);
    }
    const holes: ShapeHandle[] = [];
    for (const x of xs) {
      holes.push(across(cad, x, 0, centre, m.hole / 2, 2 * half + 2));
      // The seat at each face, a little wider, for the pin's collar.
      for (const y of [half - m.gap, -(half - m.gap)]) holes.push(across(cad, x, y, centre, m.holeSeat / 2, 2 * m.holeSeatDepth));
    }
    body = cut(cad, body, holes);
  }
  const opening = brickArchOpening(settings, m);
  if (opening) body = cad.cut(body, archCutter(cad, opening, half));
  const frame = brickFrameOpening(settings, m);
  if (frame) body = cad.cut(body, box(cad, frame.x0, -half - 1, frame.y0, frame.x1, half + 1, frame.y1));
  // A brick with axle holes: the cross holes straight down through the top and the solid tubes, as the mesh.
  const cross = brickCrossOutline(m.crossSpan, m.crossArm);
  const axleHoles = brickAxleHoleSpots(settings).map(([gx, gz]) => {
    const x = brickGridX(settings, m, gx);
    const y = -brickGridZ(settings, m, gz);
    return prism(cad, cross.map(([u, v]) => [u + x, v + y] as Point), -1, height + 1)!;
  });
  body = cut(cad, body, axleHoles);
  const groove = brickGutterGroove(settings, m);
  if (groove) {
    // The gutter's channel along the length, its axis at the top.
    const length = settings.brickLength * m.pitch + 2;
    body = cad.cut(body, cad.transform(cad.makeCylinder(groove.radius, length), [0, 0, 1, -length / 2, 0, 1, 0, 0, -1, 0, 0, groove.top]));
  }
  const steps = brickStepHeights(settings, m);
  if (steps) {
    // Each row in front of the back one cut down to its step; the front row's cut reaches out past the front.
    const reach = settings.brickLength * m.pitch;
    const cuts = steps.flatMap((stepTop, j) => (stepTop >= height - TINY ? [] : [box(cad, -reach, -(j === steps.length - 1 ? half + 1 : brickGridZ(settings, m, j + 1)), stepTop, reach, -brickGridZ(settings, m, j), height + 1)]));
    body = cut(cad, body, cuts);
  }
  return body;
}

function box(cad: OcctKernel, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): ShapeHandle {
  return cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 });
}

/** A fence: a plate as its foot, a panel of pickets under a rail on it, as its mesh. */
function fenceBody(cad: OcctKernel, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const plan = brickFencePlan(settings, m);
  if (!plan) return cellBody(cad, { ...settings, brickType: "block" }, m);
  const foot = cellBody(cad, { ...settings, brickType: "block", brickPlates: 1 }, m);
  const height = brickBodyHeight(settings);
  const t = plan.thickness / 2;
  const panel = cut(cad, box(cad, -plan.length / 2, -t, plan.bottom, plan.length / 2, t, height), plan.gaps.map(([a, b]) => box(cad, a, -t - 1, plan.bottom, b, t + 1, plan.top)));
  return cad.fuse(foot, panel);
}

/** The cross hole of a gear or wheel, through a part this high. */
function crossHole(cad: OcctKernel, m: BrickMeasures, height: number): ShapeHandle {
  return prism(cad, brickCrossOutline(m.crossSpan, m.crossArm), -1, height + 1)!;
}

/** An axle, a pin, a gear or a wheel, as its mesh. */
function motionBody(cad: OcctKernel, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  if (settings.brickType === "axle") {
    const length = settings.brickLength * m.pitch - 2 * m.gap;
    const cross = brickCrossOutline(m.axleSpan, m.axleArm);
    const at = ([u, v]: Point): Vec3 => ({ x: -length / 2, y: u, z: v + m.axleSpan / 2 });
    const face = cad.makeFace(cad.makeWire(cross.map((point, index) => cad.makeLineEdge(at(point), at(cross[(index + 1) % cross.length])))));
    return cad.extrude(face, length, 0, 0);
  }
  if (settings.brickType === "pin") {
    return cad.fuse(upright(cad, 0, 0, m.pinShaft / 2, 0, height), upright(cad, 0, 0, m.collar / 2, height / 2 - m.collarHeight / 2, height / 2 + m.collarHeight / 2));
  }
  if (settings.brickType === "gear") {
    const gear = prism(cad, brickGearOutline(settings, m), 0, height);
    if (!gear) throw new Error("The gear has no outline");
    return cad.cut(gear, crossHole(cad, m, height));
  }
  const bar = brickBarPlan(settings, m);
  if (bar) {
    // A beam or a crank: one stud wide, round at both ends, as the mesh.
    const reach = bar.length / 2 - bar.radius;
    const r = bar.radius;
    const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
    // One stud long, it is a round disc.
    const edges = reach <= TINY ? [] : [
      cad.makeLineEdge(p(-reach, -r), p(reach, -r)),
      cad.makeArcEdge(p(reach, -r), p(reach + r, 0), p(reach, r)),
      cad.makeLineEdge(p(reach, r), p(-reach, r)),
      cad.makeArcEdge(p(-reach, r), p(-reach - r, 0), p(-reach, -r)),
    ];
    const arm = reach <= TINY ? cad.makeCylinder(r, height) : cad.extrude(cad.makeFace(cad.makeWire(edges)), 0, 0, height);
    if (settings.brickType === "beam") {
      // A pin hole at every stud, with a seat at each face for a pin's collar.
      const holes = bar.centres.flatMap((x) => [
        upright(cad, x, 0, m.hole / 2, -1, height + 1),
        upright(cad, x, 0, m.holeSeat / 2, -1, m.holeSeatDepth),
        upright(cad, x, 0, m.holeSeat / 2, height - m.holeSeatDepth, height + 1),
      ]);
      return cut(cad, arm, holes);
    }
    // A crank: the axle's cross hole at the first stud, a handle standing on the last one.
    const first = bar.centres[0];
    const last = bar.centres[bar.centres.length - 1];
    const holed = cad.cut(arm, prism(cad, brickCrossOutline(m.crossSpan, m.crossArm).map(([u, v]) => [u + first, v] as Point), -1, height + 1)!);
    return cad.fuse(holed, upright(cad, last, 0, m.pinShaft / 2, height, height + m.handle));
  }
  const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
  let wheel = cad.cut(cad.makeCylinder(radius, height), crossHole(cad, m, height));
  const groove = brickWheelGroove(settings, m, height);
  if (groove) wheel = cad.cut(wheel, ring(cad, 0, 0, radius + 1, radius - m.groove, groove.z0, groove.z0 + groove.width));
  return wheel;
}

/** The arch's opening: straight sides `rise` high under half an ellipse, drawn in x and up and pushed through the width. */
function archCutter(cad: OcctKernel, { a, b, rise }: { a: number; b: number; rise: number }, half: number): ShapeHandle {
  const y = -half - 1;
  const p = (x: number, z: number): Vec3 => ({ x, y, z });
  // From the right side over the top to the left one: a circle where both half-axes are equal.
  const arc = Math.abs(a - b) <= TINY
    ? cad.makeArcEdge(p(a, rise), p(0, rise + b), p(-a, rise))
    : cad.makeEllipseArc(p(0, rise), { x: 0, y: -1, z: 0 }, a, b, 0, Math.PI, { x: 1, y: 0, z: 0 });
  const edges = [cad.makeLineEdge(p(-a, -1), p(a, -1)), cad.makeLineEdge(p(a, -1), p(a, rise)), arc, cad.makeLineEdge(p(-a, rise), p(-a, -1))];
  const face = cad.makeFace(cad.makeWire(edges));
  return cad.extrude(face, 0, 2 * half + 2, 0);
}

/** A slope, inverted slope or ridge: its profile drawn along the length, hollowed parallel to its faces, grips inside. */
function slopeBody(cad: OcctKernel, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const length = settings.brickLength * m.pitch - 2 * m.gap;
  const height = brickBodyHeight(settings);
  // The profile in (y, z) at the part's left end, pushed along x.
  const along = (points: Point[], len: number) => {
    const at = (point: Point): Vec3 => ({ x: -len / 2, y: point[0], z: point[1] });
    const face = cad.makeFace(cad.makeWire(points.map((point, index) => cad.makeLineEdge(at(point), at(points[(index + 1) % points.length])))));
    return cad.extrude(face, len, 0, 0);
  };
  const profile = brickSlopeProfile(settings, m);
  const outer = along(profile, length);
  if (!settings.brickHollow) return outer;
  const inner = insetConvex(profile, m.wall);
  if (!inner.length || length - 2 * m.wall <= TINY) return outer;
  // Open at the bottom: the inner outline's lowest side is carried down out of the part. Without one (an inverted slope
  // one stud wide stands on an edge) the part stays solid, as its mesh.
  const ys = inner.filter(([, z]) => z <= m.wall + 1e-4).map(([y]) => y);
  if (ys.length < 2 || Math.max(...ys) - Math.min(...ys) <= TINY) return outer;
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const len = length - 2 * m.wall;
  let body = cad.cut(outer, cad.fuse(along(inner, len), along([[y0, -1], [y1, -1], [y1, m.wall + 1e-3], [y0, m.wall + 1e-3]], len)));
  const cells = brickCells(settings);
  const pieces = grips(cad, settings, m, cells, height - m.top);
  if (pieces.length) body = cad.fuse(body, cad.common(cad.fuseAll(pieces), outer));
  // Under an inverted slope the tubes' bores go on through the sloped wall, as the mesh's.
  if (settings.brickType === "invertedSlope") {
    const bores = brickTubeSpots(settings, cells).map(([gx, gz]) => upright(cad, brickGridX(settings, m, gx), -brickGridZ(settings, m, gz), m.tubeInner / 2, -1, height - m.top));
    body = cut(cad, body, bores);
  }
  return body;
}

/** A round brick or plate, or a cone: turned, hollow underneath, with a tube between the studs of larger ones. */
function roundBody(cad: OcctKernel, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  const { radius, foot, topRadius } = brickRoundPlan(settings, m);
  let outer = cad.makeCylinder(radius, settings.brickType === "cone" ? foot : height);
  if (settings.brickType === "cone" && height - foot > TINY) {
    const taper = Math.abs(radius - topRadius) > TINY ? cad.makeCone(radius, topRadius, height - foot) : cad.makeCylinder(radius, height - foot);
    outer = cad.fuse(outer, cad.translate(taper, 0, 0, foot));
  }
  const top = height - m.top;
  if (!settings.brickHollow || top <= TINY) return outer;
  // One stud wide: a socket just as wide as a stud. Wider: hollow to the wall, tubes inside.
  const r0 = settings.brickLength === 1 ? m.tubeInner / 2 : radius - m.wall;
  const r1 = settings.brickLength === 1 ? m.tubeInner / 2 : Math.max(m.wall, topRadius - m.wall);
  const cavity = cad.translate(Math.abs(r0 - r1) > TINY ? cad.makeCone(r0, r1, top + 1) : cad.makeCylinder(r0, top + 1), 0, 0, -1);
  let body = cad.cut(outer, cavity);
  const pieces = grips(cad, settings, m, brickCells(settings), top);
  if (pieces.length) body = cad.fuse(body, cad.common(cad.fuseAll(pieces), outer));
  return body;
}

/**
 * A hollow closed in on all sides cannot be printed; the mesh drops its inner shell, which fills it (brickManifold).
 * The body does the same: of each solid, only its outer shell is kept.
 */
function withoutClosedHollows(cad: OcctKernel, shape: ShapeHandle): ShapeHandle {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid");
  let changed = false;
  const kept = solids.map((solid) => {
    const shells = cad.getSubShapes(solid, "shell");
    if (shells.length < 2) return solid;
    changed = true;
    const size = (shell: ShapeHandle) => {
      const box = cad.getBoundingBox(shell);
      return (box.xmax - box.xmin) * (box.ymax - box.ymin) * (box.zmax - box.zmin);
    };
    const outer = shells.reduce((best, shell) => (size(shell) > size(best) ? shell : best));
    return cad.makeSolid(outer);
  });
  if (!changed) return shape;
  return kept.length === 1 ? kept[0] : cad.makeCompound(kept);
}

/** The brick's exact body in the shape's own frame (y up), at the size its settings give. Throws when the kernel cannot build it. */
export function brickSolid(cad: OcctKernel, fields: BrickFields): ShapeHandle {
  const settings = brickSettings(fields);
  const m = brickMeasures(settings);
  const type = settings.brickType;
  let body = brickIsMotionPart(type)
    ? motionBody(cad, settings, m)
    : type === "fence"
      ? fenceBody(cad, settings, m)
      : type === "slope" || type === "invertedSlope" || type === "ridge"
    ? slopeBody(cad, settings, m)
    : type === "round" || type === "cone"
      ? roundBody(cad, settings, m)
      : cellBody(cad, settings, m);
  const height = brickBodyHeight(settings);
  const studs = brickStudCentres(settings).map(({ x, z }) => upright(cad, x, -z, m.stud / 2, height, height + m.studHeight));
  if (studs.length && type === "round") {
    // On a round brick the outer studs end flush with the rim, as the mesh's.
    const rim = cad.makeCylinder(brickRoundPlan(settings, m).radius, height + m.studHeight + 1);
    body = cad.fuse(body, cad.common(cad.fuseAll(studs), rim));
  } else {
    body = fuse(cad, body, studs);
  }
  const hinge = brickHingePlan(settings, m);
  if (hinge) {
    // A hinge's knuckles in front on webs, the pin's hole through them, moved back to keep its box centred, as the mesh.
    const along = (radius: number, x0: number, x1: number) =>
      cad.transform(cad.makeCylinder(radius, x1 - x0), [0, 0, 1, x0, 0, 1, 0, -hinge.axisZ, -1, 0, 0, hinge.radius]);
    const pieces = hinge.knuckles.flatMap(([x0, x1]) => [
      along(hinge.radius, x0, x1),
      box(cad, x0, -hinge.axisZ, 0, x1, -hinge.front, Math.min(2 * hinge.radius, height)),
    ]);
    const length = settings.brickLength * m.pitch;
    body = cad.translate(cad.cut(fuse(cad, body, pieces), along(hinge.hole / 2, -length, length)), 0, hinge.shift, 0);
  }
  if (settings.brickHollow) body = withoutClosedHollows(cad, body);
  const unified = cad.unifySameDomain(body);
  const solids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid");
  if (!solids.length) throw new Error("The brick came out as no solid");
  return cad.transform(solids.length === 1 ? solids[0] : cad.makeCompound(solids), Z_TO_Y_UP);
}
