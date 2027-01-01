import { BooleanGlue, BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import {
  brickAdapterSpots,
  brickArchOpening,
  brickAxleHoleSpots,
  brickBarPlan,
  brickGutterGroove,
  brickStepHeights,
  brickCrossHoleOutline,
  brickCrossOutline,
  brickFencePlan,
  brickFigureArmOutline,
  brickFigurePlan,
  brickFrameOpening,
  brickGearOutline,
  brickHingePlan,
  brickHollowGroups,
  brickIsAdapter,
  brickIsFigure,
  brickIsMotionPart,
  brickWheelGroove,
  brickBodyHeight,
  brickCells,
  brickGridX,
  brickGridZ,
  brickMeasures,
  brickMovingFigurePlan,
  brickPinHoles,
  brickPinSpots,
  brickRoundPlan,
  brickSettings,
  brickSlopeProfile,
  brickStudCentres,
  brickTubeSpots,
  type BrickFields,
  type BrickFigureTurn,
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

/** How many round pieces the exact body joins: studs, tubes, pins, pin holes and axle holes, and an adapter's holes or studs. */
export function brickPieceCount(fields: BrickFields): number {
  const settings = brickSettings(fields);
  const m = brickMeasures(settings);
  const cells = brickCells(settings);
  const spots = brickAdapterSpots(settings, m);
  if (spots) return spots.centres.length;
  // A figure is solid, on a hole for each of its two studs.
  if (brickIsFigure(settings.brickType)) return settings.brickLength;
  const grips = (settings.brickHollow || settings.brickType === "undersideHole") && !brickIsMotionPart(settings.brickType) ? brickTubeSpots(settings, cells).length + brickPinSpots(cells).length : 0;
  const beamHoles = settings.brickType === "beam" ? 3 * settings.brickLength : 0;
  return brickStudCentres(settings).length + grips + brickPinHoles(settings, m).xs.length + brickAxleHoleSpots(settings).length + beamHoles;
}

/** A closed outline in the kernel's plan (x, y) raised from z0 to z1. Null for an outline with no area. */
function prism(cad: OcctKernel, own: OwnShape, points: Point[], z0: number, z1: number): ShapeHandle | null {
  const kept = points.filter((point, index) => {
    const before = points[(index + points.length - 1) % points.length];
    return Math.hypot(point[0] - before[0], point[1] - before[1]) > TINY;
  });
  if (kept.length < 3 || z1 - z0 <= TINY || Math.abs(area(kept)) <= TINY) return null;
  const at = (point: Point): Vec3 => ({ x: point[0], y: point[1], z: z0 });
  const face = own(cad.makeFace(own(cad.makeWire(kept.map((point, index) => own(cad.makeLineEdge(at(point), at(kept[(index + 1) % kept.length]))))))));
  return own(cad.extrude(face, 0, 0, z1 - z0));
}

/** An upright cylinder at (x, y) of the kernel's plan, from z0 to z1. */
function upright(cad: OcctKernel, own: OwnShape, x: number, y: number, radius: number, z0: number, z1: number): ShapeHandle {
  return own(cad.translate(own(cad.makeCylinder(radius, z1 - z0)), x, y, z0));
}

/** A tube from z0 to z1: one face with the bore left out, pushed up. */
function ring(cad: OcctKernel, own: OwnShape, x: number, y: number, outer: number, inner: number, z0: number, z1: number): ShapeHandle {
  const centre = { x, y, z: z0 };
  const up = { x: 0, y: 0, z: 1 };
  const face = own(cad.makeFace(own(cad.makeWire([own(cad.makeCircleEdge(centre, up, outer))]))));
  const holed = own(cad.addHolesInFace(face, [own(cad.makeWire([own(cad.makeCircleEdge(centre, up, inner))]))]));
  return own(cad.extrude(holed, 0, 0, z1 - z0));
}

/** A cylinder across the part (along the kernel's y), centred on y0, at x and height z. */
function across(cad: OcctKernel, own: OwnShape, x: number, y0: number, z: number, radius: number, length: number): ShapeHandle {
  // The cylinder's own axis (z) turned onto y: (x, y, z) -> (x, z, -y), then moved.
  return own(cad.transform(own(cad.makeCylinder(radius, length)), [1, 0, 0, x, 0, 0, 1, y0 - length / 2, 0, -1, 0, z]));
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

/** What grips the studs of the part below, for a set of cells: tubes and pins from `from` (the bottom) up to `top`. */
function grips(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures, cells: [number, number][], top: number, from = 0): ShapeHandle[] {
  const out: ShapeHandle[] = [];
  for (const [gx, gz] of brickTubeSpots(settings, cells)) {
    const x = brickGridX(settings, m, gx);
    const y = -brickGridZ(settings, m, gz);
    // A brick with axle holes has solid tubes: the cross hole goes through them (cellBody).
    out.push(settings.brickType === "axleHole" ? upright(cad, own, x, y, m.tubeOuter / 2, from, top) : ring(cad, own, x, y, m.tubeOuter / 2, m.tubeInner / 2, from, top));
  }
  for (const [gx, gz] of brickPinSpots(cells)) out.push(upright(cad, own, brickGridX(settings, m, gx), -brickGridZ(settings, m, gz), m.pin / 2, from, top));
  return out;
}

const fuse = (cad: OcctKernel, own: OwnShape, body: ShapeHandle, pieces: ShapeHandle[]) => (pieces.length ? own(cad.fuseAll([body, ...pieces])) : body);
const fuseGlue = (cad: OcctKernel, own: OwnShape, body: ShapeHandle, pieces: ShapeHandle[]) =>
  pieces.length ? own(cad.booleanOp(BooleanOp.Fuse, [body], pieces, { glue: BooleanGlue.Shift }).result) : body;
const cut = (cad: OcctKernel, own: OwnShape, body: ShapeHandle, tools: ShapeHandle[]) => (tools.length ? own(cad.cutAll(body, tools)) : body);

function dropSeamFaces(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, seamXs: number[]): ShapeHandle[] {
  const keep: ShapeHandle[] = [];
  for (const face of cad.getSubShapes(shape, "face").map(own)) {
    const bb = cad.getBoundingBox(face, { precise: false });
    if (!seamXs.some((sx) => Math.abs(bb.xmin - sx) < 1e-4 && Math.abs(bb.xmax - sx) < 1e-4)) keep.push(face);
  }
  return keep;
}

/**
 * Fast exact builder for multi-hole hollow pinHole bricks (brickV2): builds one m.pitch-wide column slice
 * (hollow shell + sleeve + column grips - pin hole & seats), translates its open shell to every hole x,
 * and sews it with the two end caps. Keeps 5x6, 8x5 and 20x2 well under 10 s instead of O(N^2) BSpline fuses.
 */
function slicedPinHoleBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures, xs: number[], centre: number, height: number, top: number): ShapeHandle | null {
  if (xs.length < 2 || top <= TINY) return null;
  const hp = m.pitch / 2;
  const half = (settings.brickWidth * m.pitch) / 2;
  const gripR = settings.brickWidth >= 2 ? m.tubeOuter / 2 : m.pin / 2;
  if (m.hole / 2 + m.wall >= hp - 1e-3 || m.holeSeat / 2 >= hp - 1e-3 || gripR >= hp - 1e-3) return null;
  const x0 = brickGridX(settings, m, 0) + m.gap;
  const x1 = brickGridX(settings, m, settings.brickLength) - m.gap;
  const y0 = -(brickGridZ(settings, m, settings.brickWidth) - m.gap);
  const y1 = -(brickGridZ(settings, m, 0) + m.gap);
  if (y1 - y0 - 2 * m.hollowWall <= TINY || xs[0] - hp <= x0 + m.hollowWall + TINY || x1 - m.hollowWall - TINY <= xs[xs.length - 1] + hp) return null;

  const sliceOuter = box(cad, own, -hp, y0, 0, hp, y1, height);
  const sliceInner = box(cad, own, -hp - 1, y0 + m.hollowWall, -1, hp + 1, y1 - m.hollowWall, top);
  let tpl = own(cad.cut(sliceOuter, sliceInner));
  const colGrips: ShapeHandle[] = [];
  if (settings.brickWidth >= 2) {
    for (let gz = 1; gz < settings.brickWidth; gz += 1) {
      colGrips.push(ring(cad, own, 0, -brickGridZ(settings, m, gz), m.tubeOuter / 2, m.tubeInner / 2, 0, top));
    }
  } else {
    colGrips.push(upright(cad, own, 0, 0, m.pin / 2, 0, top));
  }
  const sleeve = own(cad.common(across(cad, own, 0, 0, centre, m.hole / 2 + m.wall, 2 * half - 2 * m.gap), sliceOuter));
  tpl = fuse(cad, own, tpl, [...colGrips, sleeve]);
  const tplHoles = [
    across(cad, own, 0, 0, centre, m.hole / 2, 2 * half + 2),
    across(cad, own, 0, half - m.gap, centre, m.holeSeat / 2, 2 * m.holeSeatDepth),
    across(cad, own, 0, -(half - m.gap), centre, m.holeSeat / 2, 2 * m.holeSeatDepth),
  ];
  tpl = cut(cad, own, tpl, tplHoles);
  tpl = withoutClosedHollows(cad, own, tpl);
  tpl = own(cad.unifySameDomain(tpl));

  const allFaces: ShapeHandle[] = [];
  const leftCap = own(cad.cut(
    box(cad, own, x0, y0, 0, xs[0] - hp, y1, height),
    box(cad, own, x0 + m.hollowWall, y0 + m.hollowWall, -1, xs[0] - hp + 1, y1 - m.hollowWall, top),
  ));
  allFaces.push(...dropSeamFaces(cad, own, leftCap, [xs[0] - hp]));

  const tplCompound = own(cad.makeCompound(dropSeamFaces(cad, own, tpl, [-hp, hp])));
  for (const x of xs) {
    const shifted = own(cad.translate(tplCompound, x, 0, 0));
    allFaces.push(...cad.getSubShapes(shifted, "face").map(own));
  }

  const rightCap = own(cad.cut(
    box(cad, own, xs[xs.length - 1] + hp, y0, 0, x1, y1, height),
    box(cad, own, xs[xs.length - 1] + hp - 1, y0 + m.hollowWall, -1, x1 - m.hollowWall, y1 - m.hollowWall, top),
  ));
  allFaces.push(...dropSeamFaces(cad, own, rightCap, [xs[xs.length - 1] + hp]));

  const sewn = own(cad.sewAndSolidify(allFaces, 1e-4));
  const solids = cad.isSolid(sewn) ? [sewn] : cad.getSubShapes(sewn, "solid").map(own);
  if (solids.length !== 1) return null;
  return own(cad.unifySameDomain(solids[0]));
}

/** A block, plate, tile, baseplate, corner, pin-hole brick or arch. */
function cellBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  const cells = brickCells(settings);
  const top = height - m.top;
  const { centre, xs } = brickPinHoles(settings, m);
  if (settings.brickV2 && settings.brickType === "pinHole" && settings.brickHollow && xs.length >= 2) {
    const fast = slicedPinHoleBody(cad, own, settings, m, xs, centre, height, top);
    if (fast) return fast;
  }
  const outer = prism(cad, own, cellOutline(settings, m, cells, m.gap), 0, height);
  if (!outer) throw new Error("The brick has no outline");
  let body = outer;
  if (settings.brickHollow) {
    // An arch and a door are hollow in their posts, a window also in its sill, as their meshes.
    for (const { cells: group, top: groupTop } of brickHollowGroups(settings, m, cells, height)) {
      if (groupTop <= TINY || !group.length) continue;
      const inner = prism(cad, own, cellOutline(settings, m, group, m.gap + m.hollowWall), -1, groupTop);
      if (inner) body = own(cad.cut(body, inner));
      body = fuse(cad, own, body, grips(cad, own, settings, m, group, groupTop));
    }
  }
  const half = (settings.brickWidth * m.pitch) / 2;
  if (xs.length) {
    if (settings.brickHollow) {
      const pieces = xs.map((x) => across(cad, own, x, 0, centre, m.hole / 2 + m.wall, 2 * half - 2 * m.gap));
      // One stud long, the sleeve fills the hollow from wall to wall and would close in the room above it: that is filled.
      if (settings.brickLength === 1 && top > centre) {
        const fill = prism(cad, own, cellOutline(settings, m, cells, m.gap + m.hollowWall), centre, top + 1e-3);
        if (fill) pieces.push(fill);
      }
      if (settings.brickV2) {
        body = fuse(cad, own, body, pieces.map((piece) => own(cad.common(piece, outer))));
      } else {
        body = own(cad.common(fuse(cad, own, body, pieces), outer));
      }
    }
    const holes: ShapeHandle[] = [];
    for (const x of xs) {
      holes.push(across(cad, own, x, 0, centre, m.hole / 2, 2 * half + 2));
      // The seat at each face, a little wider, for the pin's collar.
      for (const y of [half - m.gap, -(half - m.gap)]) holes.push(across(cad, own, x, y, centre, m.holeSeat / 2, 2 * m.holeSeatDepth));
    }
    body = cut(cad, own, body, holes);
  }
  const opening = brickArchOpening(settings, m);
  if (opening) body = own(cad.cut(body, archCutter(cad, own, opening, half)));
  const frame = brickFrameOpening(settings, m);
  if (frame) body = own(cad.cut(body, box(cad, own, frame.x0, -half - 1, frame.y0, frame.x1, half + 1, frame.y1)));
  if (!settings.brickV2) {
    // A brick with axle holes: the cross holes straight down through the top and the solid tubes, as the mesh.
    const cross = brickCrossOutline(m.crossSpan, m.crossArm);
    const axleHoles = brickAxleHoleSpots(settings).map(([gx, gz]) => {
      const x = brickGridX(settings, m, gx);
      const y = -brickGridZ(settings, m, gz);
      return prism(cad, own, cross.map(([u, v]) => [u + x, v + y] as Point), -1, height + 1)!;
    });
    body = cut(cad, own, body, axleHoles);
  }
  const groove = brickGutterGroove(settings, m);
  if (groove) {
    // The gutter's channel along the length, its axis at the top.
    const length = settings.brickLength * m.pitch + 2;
    body = own(cad.cut(body, own(cad.transform(own(cad.makeCylinder(groove.radius, length)), [0, 0, 1, -length / 2, 0, 1, 0, 0, -1, 0, 0, groove.top]))));
  }
  const steps = brickStepHeights(settings, m);
  if (steps) {
    // Each row in front of the back one cut down to its step; the front row's cut reaches out past the front.
    const reach = settings.brickLength * m.pitch;
    const cuts = steps.flatMap((stepTop, j) => (stepTop >= height - TINY ? [] : [box(cad, own, -reach, -(j === steps.length - 1 ? half + 1 : brickGridZ(settings, m, j + 1)), stepTop, reach, -brickGridZ(settings, m, j), height + 1)]));
    body = cut(cad, own, body, cuts);
  }
  return body;
}

function box(cad: OcctKernel, own: OwnShape, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): ShapeHandle {
  return own(cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }));
}

/** A fence: a plate as its foot, a panel of pickets under a rail on it, as its mesh. */
function fenceBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const plan = brickFencePlan(settings, m);
  if (!plan) return cellBody(cad, own, { ...settings, brickType: "block" }, m);
  const foot = cellBody(cad, own, { ...settings, brickType: "block", brickPlates: 1 }, m);
  const height = brickBodyHeight(settings);
  const t = plan.thickness / 2;
  const panel = cut(cad, own, box(cad, own, -plan.length / 2, -t, plan.bottom, plan.length / 2, t, height), plan.gaps.map(([a, b]) => box(cad, own, a, -t - 1, plan.bottom, b, t + 1, plan.top)));
  return own(cad.fuse(foot, panel));
}

/** A figure's turned piece: its outline of lines and true arcs, turned about its upright axis by this angle. */
function figureTurn(cad: OcctKernel, own: OwnShape, { x, points }: BrickFigureTurn, angle = 2 * Math.PI): ShapeHandle {
  // Drawn towards the kernel's -y, so half a turn goes round to +y on the side of +x.
  const at = (r: number, z: number): Vec3 => ({ x, y: -r, z });
  const edges = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    if (next.arc === undefined) return own(cad.makeLineEdge(at(point.r, point.z), at(next.r, next.z)));
    const radius = Math.hypot(point.r, point.z - next.arc);
    const middle = (Math.atan2(point.z - next.arc, point.r) + Math.atan2(next.z - next.arc, next.r)) / 2;
    return own(cad.makeArcEdge(at(point.r, point.z), at(radius * Math.cos(middle), next.arc + radius * Math.sin(middle)), at(next.r, next.z)));
  });
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.revolve(face, { point: { x, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, angle));
}

/** A figure's sole: two round ends side by side and what is between them. */
function figureSole(cad: OcctKernel, own: OwnShape, sole: { reach: number; radius: number; height: number }): ShapeHandle {
  const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
  const outline = [
    own(cad.makeLineEdge(p(-sole.reach, -sole.radius), p(sole.reach, -sole.radius))),
    own(cad.makeArcEdge(p(sole.reach, -sole.radius), p(sole.reach + sole.radius, 0), p(sole.reach, sole.radius))),
    own(cad.makeLineEdge(p(sole.reach, sole.radius), p(-sole.reach, sole.radius))),
    own(cad.makeArcEdge(p(-sole.reach, sole.radius), p(-sole.reach - sole.radius, 0), p(-sole.reach, -sole.radius))),
  ];
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(outline)))), 0, 0, sole.height));
}

/** A figure's body between hip and shoulders: half a turn at each side and, between them, the same outline pushed along x. They meet in flat faces. */
function figureTrunk(cad: OcctKernel, own: OwnShape, trunk: { reach: number; radius: number; z0: number; z1: number }): ShapeHandle {
  const bend = trunk.z1 - trunk.radius;
  const side = own(figureTurn(cad, own, {
    x: trunk.reach,
    points: [{ r: 0, z: trunk.z0 }, { r: trunk.radius, z: trunk.z0 }, { r: trunk.radius, z: bend }, { r: 0, z: trunk.z1, arc: bend }],
  }, Math.PI));
  const across = (y: number, z: number): Vec3 => ({ x: -trunk.reach, y, z });
  const section = own(cad.makeFace(own(cad.makeWire([
    own(cad.makeLineEdge(across(-trunk.radius, trunk.z0), across(trunk.radius, trunk.z0))),
    own(cad.makeLineEdge(across(trunk.radius, trunk.z0), across(trunk.radius, bend))),
    own(cad.makeArcEdge(across(trunk.radius, bend), across(0, trunk.z1), across(-trunk.radius, bend))),
    own(cad.makeLineEdge(across(-trunk.radius, bend), across(-trunk.radius, trunk.z0))),
  ]))));
  // The other side is the same half, turned round by 180°.
  const other = own(cad.transform(side, [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0]));
  return own(cad.unifySameDomain(fuse(cad, own, own(cad.extrude(section, 2 * trunk.reach, 0, 0)), [side, other])));
}

/** A figure's outer body before the stud holes are cut: every dimension is linear in `m.scale`. */
function figureWhole(cad: OcctKernel, own: OwnShape, plan: NonNullable<ReturnType<typeof brickFigurePlan>>): ShapeHandle {
  const { sole, trunk, nose } = plan;
  const ball = own(cad.translate(own(cad.makeSphere(nose.radius)), 0, -nose.y, nose.z));
  return fuse(cad, own, figureSole(cad, own, sole), [figureTrunk(cad, own, trunk), ...plan.turns.map((turn) => figureTurn(cad, own, turn)), ball]);
}

/** A figure standing on two studs, as its mesh. */
function figureBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const plan = brickFigurePlan(settings, m)!;
  let whole = figureWhole(cad, own, plan);
  // At very large free scales (pitch >= 150 mm) OCCT's multi-piece fuse on the revolved arms/trunk can lose a shell;
  // falling back to fusing at normal scale and uniformly scaling keeps normal/1.216.0 figures untouched.
  if (!cad.isValid(whole) && m.scale !== 1) {
    const unit = brickSettings({ ...settings, brickScale: "normal", brickPitch: undefined });
    whole = own(cad.scale(figureWhole(cad, own, brickFigurePlan(unit, brickMeasures(unit))!), { x: 0, y: 0, z: 0 }, m.scale));
  }
  const { sole } = plan;
  return cut(cad, own, whole, [-sole.reach, sole.reach].map((x) => upright(cad, own, x, 0, sole.hole, -1, sole.holeDepth)));
}

/** The body, head and arms of the figure that moves, side by side, as its mesh. */
function movingFigureParts(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const plan = brickMovingFigurePlan(settings, m)!;
  const { sole, body, head, arm, at } = plan;
  const peg = cut(cad, own, figureTurn(cad, own, plan.peg), [box(cad, own, -plan.slot / 2, -m.pitch, 0, plan.slot / 2, m.pitch, 2 * plan.pegLength)]);
  const hole = figureTurn(cad, own, plan.hole);

  const flanks = [
    box(cad, own, -2 * m.pitch, -m.pitch, body.sideFrom, -body.side, m.pitch, body.collar),
    box(cad, own, body.side, -m.pitch, body.sideFrom, 2 * m.pitch, m.pitch, body.collar),
  ];
  const standing = cut(cad, own, fuse(cad, own, figureTrunk(cad, own, body.trunk), body.turns.map((turn) => figureTurn(cad, own, turn))), flanks);
  // Each arm's hole goes in from its side: the hole's own axis (z) turned onto -x or x.
  const armHoles = [-1, 1].map((sign) => own(cad.transform(hole, [0, 0, -sign, sign * body.side, 0, 1, 0, 0, sign, 0, 0, body.pivot])));
  const studHoles = [-sole.reach, sole.reach].map((x) => upright(cad, own, x, 0, sole.hole, -1, sole.holeDepth));
  const whole = cut(cad, own, fuse(cad, own, figureSole(cad, own, sole), [standing, own(cad.translate(peg, 0, 0, body.collar))]), [...armHoles, ...studHoles]);

  const nose = own(cad.translate(own(cad.makeSphere(head.nose.radius)), 0, -head.nose.y, head.nose.z));
  const ball = cut(cad, own, fuse(cad, own, figureTurn(cad, own, head.turn), [nose]), [figureTurn(cad, own, plan.headHole)]);

  const outline = (inset: number, z: number) => {
    const { shoulder, hand } = brickFigureArmOutline(arm, inset);
    const p = (x: number, y: number): Vec3 => ({ x, y, z });
    return own(cad.makeWire([
      own(cad.makeArcEdge(p(shoulder.x, shoulder.y), p(0, shoulder.top), p(-shoulder.x, shoulder.y))),
      own(cad.makeLineEdge(p(-shoulder.x, shoulder.y), p(-hand.x, hand.y))),
      own(cad.makeArcEdge(p(-hand.x, hand.y), p(0, hand.bottom), p(hand.x, hand.y))),
      own(cad.makeLineEdge(p(hand.x, hand.y), p(shoulder.x, shoulder.y))),
    ]));
  };
  const bevel = own(cad.loft([outline(arm.bevel, 0), outline(0, arm.bevel)], true, true));
  const upper = own(cad.extrude(own(cad.makeFace(outline(0, arm.bevel))), 0, 0, arm.thickness - arm.bevel));
  const limb = fuse(cad, own, bevel, [upper, own(cad.translate(peg, 0, 0, arm.thickness))]);
  return own(cad.makeCompound([
    own(cad.translate(whole, at.body, 0, 0)),
    own(cad.translate(ball, at.head, 0, 0)),
    ...at.arms.map((x) => own(cad.translate(limb, x, at.armY, 0))),
  ]));
}

/** The cross hole of a gear or wheel, through a part this high. */
function crossHole(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures, height: number): ShapeHandle {
  return prism(cad, own, brickCrossHoleOutline(settings, m), -1, height + 1)!;
}

/** An axle, a pin, a gear, a wheel, a beam or a crank, as its mesh. */
function motionBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  if (settings.brickType === "axle") {
    const length = settings.brickLength * m.pitch - 2 * m.gap;
    const cross = brickCrossOutline(m.axleSpan, m.axleArm);
    const at = ([u, v]: Point): Vec3 => ({ x: -length / 2, y: u, z: v + m.axleSpan / 2 });
    const face = own(cad.makeFace(own(cad.makeWire(cross.map((point, index) => own(cad.makeLineEdge(at(point), at(cross[(index + 1) % cross.length]))))))));
    return own(cad.extrude(face, length, 0, 0));
  }
  if (settings.brickType === "pin") {
    return own(cad.fuse(upright(cad, own, 0, 0, m.pinShaft / 2, 0, height), upright(cad, own, 0, 0, m.collar / 2, height / 2 - m.collarHeight / 2, height / 2 + m.collarHeight / 2)));
  }
  if (settings.brickType === "gear") {
    const gear = prism(cad, own, brickGearOutline(settings, m), 0, height);
    if (!gear) throw new Error("The gear has no outline");
    return own(cad.cut(gear, crossHole(cad, own, settings, m, height)));
  }
  const bar = brickBarPlan(settings, m);
  if (bar) {
    // A beam or a crank: one stud wide, round at both ends, as the mesh.
    const reach = bar.length / 2 - bar.radius;
    const r = bar.radius;
    const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
    // One stud long, it is a round disc.
    const edges = reach <= TINY ? [] : [
      own(cad.makeLineEdge(p(-reach, -r), p(reach, -r))),
      own(cad.makeArcEdge(p(reach, -r), p(reach + r, 0), p(reach, r))),
      own(cad.makeLineEdge(p(reach, r), p(-reach, r))),
      own(cad.makeArcEdge(p(-reach, r), p(-reach - r, 0), p(-reach, -r))),
    ];
    const arm = reach <= TINY ? own(cad.makeCylinder(r, height)) : own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, 0, height));
    if (settings.brickType === "beam") {
      // A pin hole at every stud, with a seat at each face for a pin's collar.
      const holes = bar.centres.flatMap((x) => [
        upright(cad, own, x, 0, m.hole / 2, -1, height + 1),
        upright(cad, own, x, 0, m.holeSeat / 2, -1, m.holeSeatDepth),
        upright(cad, own, x, 0, m.holeSeat / 2, height - m.holeSeatDepth, height + 1),
      ]);
      return cut(cad, own, arm, holes);
    }
    // A crank: the axle's cross hole at the first stud, a handle standing on the last one.
    const first = bar.centres[0];
    const last = bar.centres[bar.centres.length - 1];
    const holed = own(cad.cut(arm, prism(cad, own, brickCrossOutline(m.crossSpan, m.crossArm).map(([u, v]) => [u + first, v] as Point), -1, height + 1)!));
    return own(cad.fuse(holed, upright(cad, own, last, 0, m.pinShaft / 2, height, height + m.handle)));
  }
  const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
  let wheel = own(cad.cut(own(cad.makeCylinder(radius, height)), crossHole(cad, own, settings, m, height)));
  const groove = brickWheelGroove(settings, m, height);
  if (groove) wheel = own(cad.cut(wheel, ring(cad, own, 0, 0, radius + 1, radius - m.groove, groove.z0, groove.z0 + groove.width)));
  return wheel;
}

/** Holes for studs, loose studs, or the hollow under a part, as its mesh: several solids that do not touch. */
function adapterBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  const spots = brickAdapterSpots(settings, m);
  if (spots) {
    const pieces = spots.centres.map(({ x, z }) => upright(cad, own, x, -z, spots.diameter / 2, 0, height));
    return pieces.length === 1 ? pieces[0] : own(cad.makeCompound(pieces));
  }
  const cells = brickCells(settings);
  const inner = prism(cad, own, cellOutline(settings, m, cells, m.gap + m.hollowWall), 0, height);
  if (!inner) throw new Error("The brick has no outline");
  return cut(cad, own, inner, grips(cad, own, settings, m, cells, height + 1, -1));
}

/** The arch's opening: straight sides `rise` high under half an ellipse, drawn in x and up and pushed through the width. */
function archCutter(cad: OcctKernel, own: OwnShape, { a, b, rise }: { a: number; b: number; rise: number }, half: number): ShapeHandle {
  const y = -half - 1;
  const p = (x: number, z: number): Vec3 => ({ x, y, z });
  // From the right side over the top to the left one: a circle where both half-axes are equal.
  const arc = Math.abs(a - b) <= TINY
    ? own(cad.makeArcEdge(p(a, rise), p(0, rise + b), p(-a, rise)))
    : own(cad.makeEllipseArc(p(0, rise), { x: 0, y: -1, z: 0 }, a, b, 0, Math.PI, { x: 1, y: 0, z: 0 }));
  const edges = [own(cad.makeLineEdge(p(-a, -1), p(a, -1))), own(cad.makeLineEdge(p(a, -1), p(a, rise))), arc, own(cad.makeLineEdge(p(-a, rise), p(-a, -1)))];
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.extrude(face, 0, 2 * half + 2, 0));
}

/** A slope, inverted slope or ridge: its profile drawn along the length, hollowed parallel to its faces, grips inside. */
function slopeBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const length = settings.brickLength * m.pitch - 2 * m.gap;
  const height = brickBodyHeight(settings);
  // The profile in (y, z) at the part's left end, pushed along x.
  const along = (points: Point[], len: number) => {
    const at = (point: Point): Vec3 => ({ x: -len / 2, y: point[0], z: point[1] });
    const face = own(cad.makeFace(own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(at(point), at(points[(index + 1) % points.length]))))))));
    return own(cad.extrude(face, len, 0, 0));
  };
  const profile = brickSlopeProfile(settings, m);
  const outer = along(profile, length);
  if (!settings.brickHollow) return outer;
  const inner = insetConvex(profile, m.hollowWall);
  if (!inner.length || length - 2 * m.hollowWall <= TINY) return outer;
  // Open at the bottom: the inner outline's lowest side is carried down out of the part. Without one (an inverted slope
  // one stud wide stands on an edge) the part stays solid, as its mesh.
  const ys = inner.filter(([, z]) => z <= m.hollowWall + 1e-4).map(([y]) => y);
  if (ys.length < 2 || Math.max(...ys) - Math.min(...ys) <= TINY) return outer;
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const len = length - 2 * m.hollowWall;
  let body = own(cad.cut(outer, own(cad.fuse(along(inner, len), along([[y0, -1], [y1, -1], [y1, m.hollowWall + 1e-3], [y0, m.hollowWall + 1e-3]], len)))));
  const cells = brickCells(settings);
  const pieces = grips(cad, own, settings, m, cells, height - m.top);
  if (pieces.length) body = own(cad.fuse(body, own(cad.common(own(cad.fuseAll(pieces)), outer))));
  // Under an inverted slope the tubes' bores go on through the sloped wall, as the mesh's.
  if (settings.brickType === "invertedSlope") {
    const bores = brickTubeSpots(settings, cells).map(([gx, gz]) => upright(cad, own, brickGridX(settings, m, gx), -brickGridZ(settings, m, gz), m.tubeInner / 2, -1, height - m.top));
    body = cut(cad, own, body, bores);
  }
  return body;
}

/** A round brick or plate, or a cone: turned, hollow underneath, with a tube between the studs of larger ones. */
function roundBody(cad: OcctKernel, own: OwnShape, settings: BrickSettings, m: BrickMeasures): ShapeHandle {
  const height = brickBodyHeight(settings);
  const { radius, foot, topRadius } = brickRoundPlan(settings, m);
  let outer = own(cad.makeCylinder(radius, settings.brickType === "cone" ? foot : height));
  if (settings.brickType === "cone" && height - foot > TINY) {
    const taper = Math.abs(radius - topRadius) > TINY ? own(cad.makeCone(radius, topRadius, height - foot)) : own(cad.makeCylinder(radius, height - foot));
    outer = own(cad.fuse(outer, own(cad.translate(taper, 0, 0, foot))));
  }
  const top = height - m.top;
  if (!settings.brickHollow || top <= TINY) return outer;
  // One stud wide: a socket just as wide as a stud. Wider: hollow to the wall, tubes inside.
  const r0 = settings.brickLength === 1 ? m.tubeInner / 2 : radius - m.hollowWall;
  const r1 = settings.brickLength === 1 ? m.tubeInner / 2 : Math.max(m.hollowWall, topRadius - m.hollowWall);
  const cavity = own(cad.translate(Math.abs(r0 - r1) > TINY ? own(cad.makeCone(r0, r1, top + 1)) : own(cad.makeCylinder(r0, top + 1)), 0, 0, -1));
  let body = own(cad.cut(outer, cavity));
  if (settings.brickV2 && settings.brickType === "cone") {
    // Over z in [0, top] the cavity radius spans between z = 0 (rAtZero) and z = top (r1); leave out tubes strictly
    // outside that range, clip each boundary tube individually against the cavity, and pass them as one compound so
    // fuseGlue receives the same operands and preserves edge order and tessellation byte for byte.
    const rAtZero = Math.abs(r0 - r1) > TINY ? r0 + (r1 - r0) * (1 / (top + 1)) : r0;
    const minCavityR = Math.min(rAtZero, r1);
    const maxCavityR = Math.max(rAtZero, r1);
    const inside: ShapeHandle[] = [];
    const boundary: ShapeHandle[] = [];
    const rTube = m.tubeOuter / 2;
    for (const [gx, gz] of brickTubeSpots(settings, brickCells(settings))) {
      const x = brickGridX(settings, m, gx);
      const y = -brickGridZ(settings, m, gz);
      const dist = Math.hypot(x, y);
      if (dist >= maxCavityR + rTube - TINY) continue;
      const tube = ring(cad, own, x, y, rTube, m.tubeInner / 2, 0, top);
      if (dist + rTube <= minCavityR - TINY) inside.push(tube);
      else boundary.push(tube);
    }
    if (boundary.length) {
      const clipped = own(cad.common(boundary.length === 1 ? boundary[0] : own(cad.makeCompound(boundary)), cavity));
      if (cad.getSubShapes(clipped, "solid").length) inside.push(clipped);
    }
    if (inside.length) body = fuseGlue(cad, own, body, inside);
  } else {
    const pieces = grips(cad, own, settings, m, brickCells(settings), top);
    if (pieces.length) body = own(cad.fuse(body, own(cad.common(own(cad.fuseAll(pieces)), outer))));
  }
  return body;
}

/**
 * A hollow closed in on all sides cannot be printed; the mesh drops its inner shell, which fills it (brickManifold).
 * The body does the same: of each solid, only its outer shell is kept.
 */
function withoutClosedHollows(cad: OcctKernel, own: OwnShape, shape: ShapeHandle): ShapeHandle {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  let changed = false;
  const kept = solids.map((solid) => {
    const shells = cad.getSubShapes(solid, "shell").map(own);
    if (shells.length < 2) return solid;
    changed = true;
    const size = (shell: ShapeHandle) => {
      const box = cad.getBoundingBox(shell);
      return (box.xmax - box.xmin) * (box.ymax - box.ymin) * (box.zmax - box.zmin);
    };
    const outer = shells.reduce((best, shell) => (size(shell) > size(best) ? shell : best));
    return own(cad.makeSolid(outer));
  });
  if (!changed) return shape;
  return kept.length === 1 ? kept[0] : own(cad.makeCompound(kept));
}

function buildBrickSolid(cad: OcctKernel, own: OwnShape, fields: BrickFields): ShapeHandle {
  const settings = brickSettings(fields);
  const m = brickMeasures(settings);
  const type = settings.brickType;
  let body = brickIsMotionPart(type)
    ? motionBody(cad, own, settings, m)
    : brickIsAdapter(type)
      ? adapterBody(cad, own, settings, m)
    : type === "fence"
      ? fenceBody(cad, own, settings, m)
    : type === "figure"
      ? figureBody(cad, own, settings, m)
    : type === "movingFigure"
      ? movingFigureParts(cad, own, settings, m)
      : type === "slope" || type === "invertedSlope" || type === "ridge"
    ? slopeBody(cad, own, settings, m)
    : type === "round" || type === "cone"
      ? roundBody(cad, own, settings, m)
      : cellBody(cad, own, settings, m);
  const height = brickBodyHeight(settings);
  const studs = brickStudCentres(settings).map(({ x, z }) => upright(cad, own, x, -z, m.stud / 2, height, height + m.studHeight));
  if (studs.length && type === "round") {
    // On a round brick the outer studs end flush with the rim, as the mesh's.
    const rim = own(cad.makeCylinder(brickRoundPlan(settings, m).radius, height + m.studHeight + 1));
    body = own(cad.fuse(body, own(cad.common(own(cad.fuseAll(studs)), rim))));
  } else if (settings.brickV2 && (type === "pinHole" || type === "cone")) {
    body = fuseGlue(cad, own, body, studs);
  } else {
    body = fuse(cad, own, body, studs);
  }
  if (settings.brickV2) {
    const spots = brickAxleHoleSpots(settings);
    if (spots.length) {
      // Cut the cross holes after the studs are added so they pass cleanly through a centre stud too.
      const cross = brickCrossOutline(m.crossSpan, m.crossArm);
      const axleHoles = spots.map(([gx, gz]) => {
        const x = brickGridX(settings, m, gx);
        const y = -brickGridZ(settings, m, gz);
        return prism(cad, own, cross.map(([u, v]) => [u + x, v + y] as Point), -1, height + m.studHeight + 1)!;
      });
      body = cut(cad, own, body, axleHoles);
    }
  }
  const hinge = brickHingePlan(settings, m);
  if (hinge) {
    // A hinge's knuckles in front on webs, the pin's hole through them, moved back to keep its box centred, as the mesh.
    const along = (radius: number, x0: number, x1: number) =>
      own(cad.transform(own(cad.makeCylinder(radius, x1 - x0)), [0, 0, 1, x0, 0, 1, 0, -hinge.axisZ, -1, 0, 0, hinge.radius]));
    const pieces = hinge.knuckles.flatMap(([x0, x1]) => [
      along(hinge.radius, x0, x1),
      box(cad, own, x0, -hinge.axisZ, 0, x1, -hinge.front, Math.min(2 * hinge.radius, height)),
    ]);
    const length = settings.brickLength * m.pitch;
    body = own(cad.translate(own(cad.cut(fuse(cad, own, body, pieces), along(hinge.hole / 2, -length, length))), 0, hinge.shift, 0));
  }
  if (settings.brickHollow) body = withoutClosedHollows(cad, own, body);
  const unified = own(cad.unifySameDomain(body));
  const solids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid").map(own);
  if (!solids.length) throw new Error("The brick came out as no solid");
  return own(cad.transform(solids.length === 1 ? solids[0] : own(cad.makeCompound(solids)), Z_TO_Y_UP));
}

/** The brick's exact body in the shape's own frame (y up), at the size its settings give. Throws when the kernel cannot build it. */
export function brickSolid(cad: OcctKernel, fields: BrickFields): ShapeHandle {
  return withSolidHandles(cad, (own) => buildBrickSolid(cad, own, fields));
}
