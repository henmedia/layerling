import * as THREE from "three";
import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { brickAdapterSpots, brickAxleHoleSpots, brickBarPlan, brickGutterGroove, brickStepHeights, brickHingePlan, brickHollowGroups, brickWheelGroove, brickArchOpening, brickCrossHoleOutline, brickCrossOutline, brickFencePlan, brickFrameOpening, brickGearOutline, brickIsAdapter, brickIsMotionPart, brickBodyHeight, brickCells, brickGridX as gridX, brickGridZ as gridZ, brickMeasures, brickNaturalSize, brickPinHoles, brickPinSpots, brickRoundPlan, brickSettings, brickSlopeProfile, brickStudCentres, brickTubeSpots as tubeSpots, type BrickFields, type BrickMeasures, type BrickSettings } from "@/lib/brick";

/**
 * The building brick's body (brick.ts). It is built by the kernel (Manifold) from plain solids: the outline of the cells
 * raised to the body's height (or a sloped profile drawn along the length, or a round one turned), the hollow underneath
 * taken out, the tubes or pins that grip the studs below put back in, and the studs set on top. Before the kernel has
 * loaded, and where it cannot be fetched (a unit test), a plain block of the part's size stands in, and the viewport draws
 * the part again once the kernel is there.
 *
 * The kernel works with z up. Its plan is the part's own: x along the length, y = -z of the part (so the part's front,
 * +z, is -y here), and the finished body is turned up into the editor's frame (y up) at the end.
 */

type Runtime = ManifoldToplevel;

const STUD_SEGMENTS = 28;
const FEW_STUD_SEGMENTS = 16;
/** Past this many studs, tubes or pins each is drawn with fewer sides, so a 48 × 48 baseplate stays quick to build. */
const MANY_ROUND_PIECES = 400;
const EPS = 1e-6;
/** A pin's and a wheel's sides. */
const ROUND_SEGMENTS = 48;
const WHEEL_SEGMENTS = 96;

function planRect(rt: Runtime, x0: number, x1: number, z0: number, z1: number): CrossSection {
  // The plan's z (towards the front) is the kernel's -y.
  return rt.CrossSection.square([x1 - x0, z1 - z0]).translate([x0, -z1]);
}

function raise(rt: Runtime, section: CrossSection, z0: number, z1: number): Manifold {
  return rt.Manifold.extrude(section, z1 - z0).translate([0, 0, z0]);
}

function roundPiece(rt: Runtime, x: number, z: number, radius: number, z0: number, z1: number, segments: number): Manifold {
  return rt.Manifold.cylinder(z1 - z0, radius, radius, segments).translate([x, -z, z0]);
}

/**
 * What grips the studs of the part below, for a set of cells: a tube wherever four cells meet inside the part, and a
 * thin pin between two cells of a row one stud wide (where there are no tubes beside it). They reach from the bottom up
 * to `top`.
 */
function supports(rt: Runtime, settings: BrickSettings, m: BrickMeasures, cells: [number, number][], top: number): Manifold[] {
  const tubes = tubeSpots(settings, cells);
  const pins = brickPinSpots(cells);
  const segments = tubes.length + pins.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
  const out: Manifold[] = [];
  for (const [gx, gz] of tubes) {
    const x = gridX(settings, m, gx);
    const z = gridZ(settings, m, gz);
    // A brick with axle holes has solid tubes: the cross hole goes through them (cellBody).
    const tube = roundPiece(rt, x, z, m.tubeOuter / 2, 0, top, segments);
    out.push(settings.brickType === "axleHole" ? tube : tube.subtract(roundPiece(rt, x, z, m.tubeInner / 2, -1, top + 1, segments)));
  }
  for (const [gx, gz] of pins) out.push(roundPiece(rt, gridX(settings, m, gx), gridZ(settings, m, gz), m.pin / 2, 0, top, segments));
  return out;
}

function cellFootprint(rt: Runtime, settings: BrickSettings, m: BrickMeasures, cells: [number, number][]): CrossSection {
  const squares = cells.map(([i, j]) => planRect(rt, gridX(settings, m, i), gridX(settings, m, i + 1), gridZ(settings, m, j), gridZ(settings, m, j + 1)));
  return rt.CrossSection.union(squares).offset(-m.gap, "Miter");
}

/** A block, plate, tile, baseplate, corner, pin-hole brick or arch: the cells raised, hollowed, the grips put back. */
function cellBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const height = brickBodyHeight(settings);
  const cells = brickCells(settings);
  let body = raise(rt, cellFootprint(rt, settings, m, cells), 0, height);
  const frame = brickFrameOpening(settings, m);
  if (settings.brickHollow) {
    for (const { cells: group, top } of brickHollowGroups(settings, m, cells, height)) {
      const inner = cellFootprint(rt, settings, m, group).offset(-m.wall, "Miter");
      if (inner.area() > EPS && top > EPS) body = body.subtract(raise(rt, inner, -1, top));
      const grips = top > EPS ? supports(rt, settings, m, group, top) : [];
      if (grips.length) body = rt.Manifold.union([body, ...grips]);
    }
  }
  const half = (settings.brickWidth * m.pitch) / 2;
  if (settings.brickType === "pinHole") {
    // The pin holes go across, between the studs (one in the middle of a single stud), each in a sleeve where it is hollow.
    const { centre, xs } = brickPinHoles(settings, m);
    const across = (radius: number, length: number, y: number) =>
      rt.Manifold.cylinder(length, radius, radius, STUD_SEGMENTS, true).rotate([90, 0, 0]).translate([0, y, centre]);
    const sleeves = xs.map((x) => across(m.hole / 2 + m.wall, 2 * half - 2 * m.gap, 0).translate([x, 0, 0]));
    if (settings.brickHollow && sleeves.length) body = rt.Manifold.union([body, ...sleeves]);
    // One stud long, the sleeve fills the hollow from wall to wall and would close in the room above it: that is filled.
    if (settings.brickHollow && sleeves.length && settings.brickLength === 1) {
      const inner = cellFootprint(rt, settings, m, cells).offset(-m.wall, "Miter");
      if (inner.area() > EPS && height - m.top > centre) body = rt.Manifold.union([body, raise(rt, inner, centre, height - m.top + 1e-3)]);
    }
    const outer = raise(rt, cellFootprint(rt, settings, m, cells), 0, height);
    body = body.intersect(outer);
    const cuts: Manifold[] = [];
    for (const x of xs) {
      cuts.push(across(m.hole / 2, 2 * half + 2, 0).translate([x, 0, 0]));
      // The seat at each face, a little wider, for the pin's collar.
      for (const y of [half - m.gap, -(half - m.gap)]) cuts.push(across(m.holeSeat / 2, 2 * m.holeSeatDepth, y).translate([x, 0, 0]));
    }
    if (cuts.length) body = body.subtract(rt.Manifold.union(cuts));
  }
  const opening = brickArchOpening(settings, m);
  if (opening) {
    // The opening between the two legs, one stud each, up to one plate under the top, rounded as half an ellipse.
    const { a, b, rise, h } = opening;
    const outline = rt.CrossSection.union([
      rt.CrossSection.square([2 * a, rise + 1]).translate([-a, -1]),
      rt.CrossSection.circle(1, 48).scale([a, b]).translate([0, rise]),
    ]).intersect(rt.CrossSection.square([2 * a, h + 1]).translate([-a, -1]));
    // Drawn in x and up, pushed through along the width: the kernel's (u, v, t) turned to (u, -t, v).
    const cutter = rt.Manifold.extrude(outline, 2 * half + 2, 0, 0, [1, 1], true).rotate([90, 0, 0]);
    body = body.subtract(cutter);
  }
  if (frame) {
    // A window's or door's opening between its posts, straight through the width.
    body = body.subtract(rt.Manifold.cube([frame.x1 - frame.x0, 2 * half + 2, frame.y1 - frame.y0]).translate([frame.x0, -half - 1, frame.y0]));
  }
  const axleHoles = brickAxleHoleSpots(settings);
  if (axleHoles.length && !settings.brickV2) {
    // The cross holes straight down through the top and the solid tubes.
    const cross = new rt.CrossSection([brickCrossOutline(m.crossSpan, m.crossArm)], "NonZero");
    body = body.subtract(rt.Manifold.union(axleHoles.map(([gx, gz]) => rt.Manifold.extrude(cross, height + 2).translate([gridX(settings, m, gx), -gridZ(settings, m, gz), -1]))));
  }
  const groove = brickGutterGroove(settings, m);
  if (groove) {
    // The gutter's channel along the length, its axis at the top.
    const length = settings.brickLength * m.pitch + 2;
    body = body.subtract(rt.Manifold.cylinder(length, groove.radius, groove.radius, ROUND_SEGMENTS, true).rotate([0, 90, 0]).translate([0, 0, groove.top]));
  }
  const steps = brickStepHeights(settings, m);
  if (steps) {
    // Each row in front of the back one cut down to its step; the front row's cut reaches out past the front.
    const cuts = steps.flatMap((top, j) => (top >= height - EPS ? [] : [planRect(rt, -settings.brickLength * m.pitch, settings.brickLength * m.pitch, gridZ(settings, m, j), j === steps.length - 1 ? half + 1 : gridZ(settings, m, j + 1))].map((section) => raise(rt, section, top, height + 1))));
    if (cuts.length) body = body.subtract(rt.Manifold.union(cuts));
  }
  return body;
}

/** A fence: a plate as its foot, a panel of pickets under a rail on it. Too low for one, it is a plain block. */
function fenceBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const plan = brickFencePlan(settings, m);
  if (!plan) return cellBody(rt, { ...settings, brickType: "block" }, m);
  const foot = cellBody(rt, { ...settings, brickType: "block", brickPlates: 1 }, m);
  const height = brickBodyHeight(settings);
  // The panel reaches a hair into the foot, so it is joined to it.
  const panel = rt.Manifold.cube([plan.length, plan.thickness, height - plan.bottom + 0.01]).translate([-plan.length / 2, -plan.thickness / 2, plan.bottom - 0.01]);
  const gaps = plan.gaps.map(([a, b]) => rt.Manifold.cube([b - a, plan.thickness + 2, plan.top - plan.bottom]).translate([a, -plan.thickness / 2 - 1, plan.bottom]));
  return rt.Manifold.union([foot, gaps.length ? panel.subtract(rt.Manifold.union(gaps)) : panel]);
}

/** The cross hole of a gear or wheel, through a part this high. */
function crossHole(rt: Runtime, settings: BrickSettings, m: BrickMeasures, height: number): Manifold {
  return rt.Manifold.extrude(new rt.CrossSection([brickCrossHoleOutline(settings, m)], "NonZero"), height + 2).translate([0, 0, -1]);
}

/** An axle, a pin, a gear, a wheel, a beam or a crank. */
function motionBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const height = brickBodyHeight(settings);
  if (settings.brickType === "axle") {
    // The cross drawn across and pushed along the length, lying on one arm.
    const length = settings.brickLength * m.pitch - 2 * m.gap;
    const cross = brickCrossOutline(m.axleSpan, m.axleArm).map(([u, v]) => [u, v + m.axleSpan / 2] as [number, number]);
    return rt.Manifold.extrude(new rt.CrossSection([cross], "NonZero"), length).rotate([90, 0, 90]).translate([-length / 2, 0, 0]);
  }
  if (settings.brickType === "pin") {
    // Standing: the shaft, and the collar in its middle that sits in the seats of two bricks side by side.
    const shaft = rt.Manifold.cylinder(height, m.pinShaft / 2, m.pinShaft / 2, ROUND_SEGMENTS);
    const collar = rt.Manifold.cylinder(m.collarHeight, m.collar / 2, m.collar / 2, ROUND_SEGMENTS).translate([0, 0, height / 2 - m.collarHeight / 2]);
    return rt.Manifold.union([shaft, collar]);
  }
  if (settings.brickType === "gear") {
    return rt.Manifold.extrude(new rt.CrossSection([brickGearOutline(settings, m)], "NonZero"), height).subtract(crossHole(rt, settings, m, height));
  }
  const bar = brickBarPlan(settings, m);
  if (bar) {
    // A beam or a crank: one stud wide, round at both ends.
    const reach = bar.length / 2 - bar.radius;
    const outline = rt.CrossSection.union([
      rt.CrossSection.square([2 * reach, 2 * bar.radius]).translate([-reach, -bar.radius]),
      rt.CrossSection.circle(bar.radius, ROUND_SEGMENTS).translate([-reach, 0]),
      rt.CrossSection.circle(bar.radius, ROUND_SEGMENTS).translate([reach, 0]),
    ]);
    const arm = rt.Manifold.extrude(outline, height);
    if (settings.brickType === "beam") {
      // A pin hole at every stud, with a seat at each face for a pin's collar, as a pin-hole brick's.
      const holes = bar.centres.flatMap((x) => [
        rt.Manifold.cylinder(height + 2, m.hole / 2, m.hole / 2, STUD_SEGMENTS).translate([x, 0, -1]),
        rt.Manifold.cylinder(m.holeSeatDepth + 1, m.holeSeat / 2, m.holeSeat / 2, STUD_SEGMENTS).translate([x, 0, -1]),
        rt.Manifold.cylinder(m.holeSeatDepth + 1, m.holeSeat / 2, m.holeSeat / 2, STUD_SEGMENTS).translate([x, 0, height - m.holeSeatDepth]),
      ]);
      return arm.subtract(rt.Manifold.union(holes));
    }
    // A crank: the axle's cross hole at the first stud, a handle standing on the last one (a hair into the arm).
    const first = bar.centres[0];
    const last = bar.centres[bar.centres.length - 1];
    const handle = rt.Manifold.cylinder(m.handle + 0.01, m.pinShaft / 2, m.pinShaft / 2, ROUND_SEGMENTS).translate([last, 0, height - 0.01]);
    return rt.Manifold.union([arm.subtract(crossHole(rt, settings, m, height).translate([first, 0, 0])), handle]);
  }
  // A wheel: a disc on the cross, with a groove round it for a rubber ring where it is thick enough.
  const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
  let wheel = rt.Manifold.cylinder(height, radius, radius, WHEEL_SEGMENTS).subtract(crossHole(rt, settings, m, height));
  const groove = brickWheelGroove(settings, m, height);
  if (groove) {
    const ring = rt.Manifold.cylinder(groove.width, radius + 1, radius + 1, WHEEL_SEGMENTS).subtract(rt.Manifold.cylinder(groove.width + 2, radius - m.groove, radius - m.groove, WHEEL_SEGMENTS).translate([0, 0, -1]));
    wheel = wheel.subtract(ring.translate([0, 0, groove.z0]));
  }
  return wheel;
}


/** Holes for studs, loose studs, or the hollow under a part (its tubes and pins left out, a tube's bore taken along). */
function adapterBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const height = brickBodyHeight(settings);
  const cells = brickCells(settings);
  const spots = brickAdapterSpots(settings, m);
  if (spots) {
    const segments = spots.centres.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
    return rt.Manifold.union(spots.centres.map(({ x, z }) => roundPiece(rt, x, z, spots.diameter / 2, 0, height, segments)));
  }
  const tubes = tubeSpots(settings, cells);
  const pins = brickPinSpots(cells);
  const segments = tubes.length + pins.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
  const circles = (spotsOf: [number, number][], radius: number) =>
    spotsOf.map(([gx, gz]) => rt.CrossSection.circle(radius, segments).translate([gridX(settings, m, gx), -gridZ(settings, m, gz)]));
  let plan = cellFootprint(rt, settings, m, cells).offset(-m.wall, "Miter");
  const grips = [...circles(tubes, m.tubeOuter / 2), ...circles(pins, m.pin / 2)];
  if (grips.length) plan = plan.subtract(rt.CrossSection.union(grips));
  if (tubes.length) plan = plan.add(rt.CrossSection.union(circles(tubes, m.tubeInner / 2)));
  return raise(rt, plan, 0, height);
}

/** A slope, inverted slope or ridge: its profile drawn along the length, hollowed parallel to its faces, grips inside. */
function slopeBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const length = settings.brickLength * m.pitch - 2 * m.gap;
  const height = brickBodyHeight(settings);
  const profile = new rt.CrossSection([brickSlopeProfile(settings, m)]);
  // Drawn in (y, z) and pushed along x: the kernel's (u, v, t) turned to (t, u, v), then centred on the length.
  const along = (section: CrossSection, len: number) => rt.Manifold.extrude(section, len).rotate([90, 0, 90]).translate([-len / 2, 0, 0]);
  const outer = along(profile, length);
  let body = outer;
  if (settings.brickHollow) {
    const inner = profile.offset(-m.wall, "Miter");
    if (inner.area() > EPS && length - 2 * m.wall > EPS) {
      // Open at the bottom: the inner outline's lowest edge is carried down out of the part.
      const lowest = inner.toPolygons().flat().filter(([, z]) => z <= m.wall + 1e-4);
      const ys = lowest.map(([y]) => y);
      // Without a floor to open it through (an inverted slope one stud wide stands on an edge) the hollow would be
      // closed in, which no printer can make: such a part stays solid.
      if (ys.length >= 2 && Math.max(...ys) - Math.min(...ys) > EPS) {
        const opened = rt.CrossSection.union([inner, rt.CrossSection.square([Math.max(...ys) - Math.min(...ys), m.wall + 1 + 1e-3]).translate([Math.min(...ys), -1])]);
        body = body.subtract(along(opened, length - 2 * m.wall));
        const grips = supports(rt, settings, m, brickCells(settings), height - m.top);
        if (grips.length) body = rt.Manifold.union([body, rt.Manifold.union(grips).intersect(outer)]);
        // Under an inverted slope the sloped wall would close the tubes from below into hollows no printer can make:
        // their bores go on through it.
        if (settings.brickType === "invertedSlope") {
          const spots = tubeSpots(settings, brickCells(settings));
          const segments = spots.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
          const bores = spots.map(([gx, gz]) => roundPiece(rt, gridX(settings, m, gx), gridZ(settings, m, gz), m.tubeInner / 2, -1, height - m.top, segments));
          if (bores.length) body = body.subtract(rt.Manifold.union(bores));
        }
      }
    }
  }
  return body;
}

/** A round brick or plate, or a cone: turned, hollow underneath, with a tube between the studs of larger ones. */
function roundBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const height = brickBodyHeight(settings);
  const { radius, foot, topRadius } = brickRoundPlan(settings, m);
  const segments = Math.max(32, Math.min(128, Math.round(settings.brickLength * 24)));
  let outer: Manifold;
  if (settings.brickType === "cone") {
    // A plate-high foot, then tapering to a top about half as wide (at least room for a stud and a rim).
    outer = rt.Manifold.cylinder(foot, radius, radius, segments);
    if (height - foot > EPS) outer = rt.Manifold.union([outer, rt.Manifold.cylinder(height - foot, radius, topRadius, segments).translate([0, 0, foot])]);
  } else {
    outer = rt.Manifold.cylinder(height, radius, radius, segments);
  }
  let body = outer;
  const top = height - m.top;
  if (settings.brickHollow && top > EPS) {
    // One stud wide: a socket just as wide as a stud. Wider: hollow to the wall, tubes inside.
    const cavity = settings.brickLength === 1
      ? rt.Manifold.cylinder(top + 1, m.tubeInner / 2, m.tubeInner / 2, STUD_SEGMENTS).translate([0, 0, -1])
      : rt.Manifold.cylinder(top + 1, radius - m.wall, Math.max(m.wall, topRadius - m.wall), segments).translate([0, 0, -1]);
    body = body.subtract(cavity);
    const grips = supports(rt, settings, m, brickCells(settings), top);
    if (grips.length) body = rt.Manifold.union([body, rt.Manifold.union(grips).intersect(outer)]);
  }
  return body;
}

/** The whole part in the kernel's frame (z up), studs included. */
export function brickManifold(rt: Runtime, fields: BrickFields): Manifold {
  const settings = brickSettings(fields);
  const part = brickPart(rt, settings);
  if (!settings.brickHollow) return part;
  // A hollow closed in on all sides (where a sleeve or a sloped wall meets the grips) cannot be printed and would only
  // trap air in the part: its inner shell is dropped, which fills it.
  const shells = part.decompose();
  if (shells.length < 2) return part;
  const solid = shells.filter((shell) => shell.volume() > 0);
  return solid.length === shells.length ? part : rt.Manifold.compose(solid);
}

function brickPart(rt: Runtime, settings: BrickSettings): Manifold {
  const plan = brickHingePlan(settings, brickMeasures(settings));
  if (!plan) return brickPiece(rt, settings);
  // A hinge: the plate, its knuckles in front on webs, the pin's hole through them; moved back to keep its box centred.
  const segments = STUD_SEGMENTS;
  const along = (radius: number, x0: number, x1: number) =>
    rt.Manifold.cylinder(x1 - x0, radius, radius, segments).rotate([0, 90, 0]).translate([x0, -plan.axisZ, plan.radius]);
  const pieces = plan.knuckles.flatMap(([x0, x1]) => [
    along(plan.radius, x0, x1),
    // The web reaches a hair into the plate, so it is joined to it.
    rt.Manifold.cube([x1 - x0, plan.radius + 0.01, Math.min(2 * plan.radius, brickBodyHeight(settings))]).translate([x0, -plan.axisZ, 0]),
  ]);
  const length = settings.brickLength * brickMeasures(settings).pitch;
  return rt.Manifold.union([brickPiece(rt, settings), ...pieces]).subtract(along(plan.hole / 2, -length, length)).translate([0, plan.shift, 0]);
}

function brickPiece(rt: Runtime, settings: BrickSettings): Manifold {
  const m = brickMeasures(settings);
  const type = settings.brickType;
  const body = brickIsMotionPart(type)
    ? motionBody(rt, settings, m)
    : brickIsAdapter(type)
      ? adapterBody(rt, settings, m)
    : type === "fence"
      ? fenceBody(rt, settings, m)
      : type === "slope" || type === "invertedSlope" || type === "ridge"
    ? slopeBody(rt, settings, m)
    : type === "round" || type === "cone"
      ? roundBody(rt, settings, m)
      : cellBody(rt, settings, m);
  const height = brickBodyHeight(settings);
  const studs = brickStudCentres(settings);
  let part = body;
  if (studs.length) {
    const segments = studs.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
    // Each stud reaches a hair into the top, so it is joined to it.
    const pieces = studs.map(({ x, z }) => roundPiece(rt, x, z, m.stud / 2, height - 0.01, height + m.studHeight, segments));
    if (type === "round") {
      // On a round brick the outer studs reach a hair past the rim (on a 2 x 2 by 0.16 mm): they end flush with it.
      const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
      const rim = rt.Manifold.cylinder(height + m.studHeight + 1, radius, radius, Math.max(32, Math.min(128, Math.round(settings.brickLength * 24))));
      part = rt.Manifold.union([body, rt.Manifold.union(pieces).intersect(rim)]);
    } else {
      part = rt.Manifold.union([body, ...pieces]);
    }
  }
  if (settings.brickV2) {
    const axleHoles = brickAxleHoleSpots(settings);
    if (axleHoles.length) {
      // Cut the cross holes after the studs are added so they pass cleanly through a centre stud too.
      const cross = new rt.CrossSection([brickCrossOutline(m.crossSpan, m.crossArm)], "NonZero");
      part = part.subtract(rt.Manifold.union(axleHoles.map(([gx, gz]) => rt.Manifold.extrude(cross, height + m.studHeight + 2).translate([gridX(settings, m, gx), -gridZ(settings, m, gz), -1]))));
    }
  }
  return part;
}

function triangles(rt: Runtime, fields: BrickFields): Float32Array | null {
  const made: { delete(): void }[] = [];
  try {
    // Turned up into the editor's frame: the kernel's (x, y, z) to (x, z, -y).
    const body = brickManifold(rt, fields).rotate([-90, 0, 0]);
    made.push(body);
    if (body.status() !== "NoError" || body.isEmpty()) return null;
    const mesh = body.getMesh();
    const out = new Float32Array(mesh.triVerts.length * 3);
    for (let i = 0; i < mesh.triVerts.length; i += 1) {
      const at = mesh.triVerts[i] * mesh.numProp;
      out[i * 3] = mesh.vertProperties[at];
      out[i * 3 + 1] = mesh.vertProperties[at + 1];
      out[i * 3 + 2] = mesh.vertProperties[at + 2];
    }
    return out;
  } catch {
    return null;
  } finally {
    made.forEach((value) => freeManifold(value));
  }
}

/** A plain block of the part's size: what stands in before the kernel is there. */
function standIn(fields: BrickFields): Float32Array {
  const size = brickNaturalSize(fields);
  const geometry = new THREE.BoxGeometry(size.width, size.height, size.depth).toNonIndexed();
  geometry.translate(0, size.height / 2, 0);
  const out = Float32Array.from(geometry.getAttribute("position").array as ArrayLike<number>);
  geometry.dispose();
  return out;
}

const BRICK_CACHE_SIZE = 32;
const brickCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

type Sized = BrickFields & { width?: number; depth?: number; height?: number; size?: number };

/**
 * The part's triangles in the shape's frame, nine numbers each: standing on y = 0, centred in x and z. A box larger or
 * smaller than the settings give stretches it.
 */
export function brickTriangles(shape: Sized): Float32Array {
  const settings = brickSettings(shape);
  let runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the stand-in stays.
    }
    runtime = null;
  }
  let base: Float32Array;
  if (runtime) {
    let byKey = brickCache.get(runtime);
    if (!byKey) {
      byKey = new Map();
      brickCache.set(runtime, byKey);
    }
    const key = JSON.stringify(settings);
    let cached = byKey.get(key);
    if (cached !== undefined) {
      byKey.delete(key);
      byKey.set(key, cached);
    } else {
      cached = triangles(runtime, settings);
      byKey.set(key, cached);
      while (byKey.size > BRICK_CACHE_SIZE) byKey.delete(byKey.keys().next().value!);
    }
    base = cached ?? standIn(settings);
  } else {
    base = standIn(settings);
  }
  const natural = brickNaturalSize(settings);
  const ratio = (box: number | undefined, own: number) => (typeof box === "number" && Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const sx = ratio(shape.width ?? shape.size, natural.width);
  const sy = ratio(shape.height, natural.height);
  const sz = ratio(shape.depth ?? shape.size, natural.depth);
  if (sx === 1 && sy === 1 && sz === 1) return base.slice();
  const positions = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    positions[i] = base[i] * sx;
    positions[i + 1] = base[i + 1] * sy;
    positions[i + 2] = base[i + 2] * sz;
  }
  return positions;
}

/** The part as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createBrickGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(brickTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
