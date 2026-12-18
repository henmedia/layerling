import * as THREE from "three";
import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { brickBodyHeight, brickCells, brickFlatRows, brickLip, brickMeasures, brickNaturalSize, brickSettings, brickStudCentres, type BrickFields, type BrickMeasures, type BrickSettings } from "@/lib/brick";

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

/** The grid lines' positions: grid point (gx, gz) is the corner shared by cells (gx - 1 .. gx, gz - 1 .. gz). */
function gridX(settings: BrickSettings, m: BrickMeasures, gx: number) {
  return -(settings.brickLength * m.pitch) / 2 + gx * m.pitch;
}
function gridZ(settings: BrickSettings, m: BrickMeasures, gz: number) {
  return -(settings.brickWidth * m.pitch) / 2 + gz * m.pitch;
}

/**
 * What grips the studs of the part below, for a set of cells: a tube wherever four cells meet inside the part, and a
 * thin pin between two cells of a row one stud wide (where there are no tubes beside it). They reach from the bottom up
 * to `top`.
 */
/** The grid points where four cells meet inside the part: there a tube stands. */
function tubeSpots(settings: BrickSettings, cells: [number, number][]): [number, number][] {
  const has = new Set(cells.map(([i, j]) => `${i},${j}`));
  const at = (i: number, j: number) => has.has(`${i},${j}`);
  const tubes: [number, number][] = [];
  for (let gz = 1; gz < settings.brickWidth; gz += 1) {
    for (let gx = 1; gx < settings.brickLength; gx += 1) {
      if (at(gx - 1, gz - 1) && at(gx, gz - 1) && at(gx - 1, gz) && at(gx, gz)) tubes.push([gx, gz]);
    }
  }
  return tubes;
}

function supports(rt: Runtime, settings: BrickSettings, m: BrickMeasures, cells: [number, number][], top: number): Manifold[] {
  const has = new Set(cells.map(([i, j]) => `${i},${j}`));
  const at = (i: number, j: number) => has.has(`${i},${j}`);
  const tubes = tubeSpots(settings, cells);
  const pins: [number, number][] = [];
  for (const [i, j] of cells) {
    // A pin between this cell and the one to its right, in a row one stud wide.
    if (at(i + 1, j) && !(at(i, j - 1) && at(i + 1, j - 1)) && !(at(i, j + 1) && at(i + 1, j + 1))) pins.push([i + 1, j + 0.5]);
    // And between this cell and the one in front of it, in a column one stud wide.
    if (at(i, j + 1) && !(at(i - 1, j) && at(i - 1, j + 1)) && !(at(i + 1, j) && at(i + 1, j + 1))) pins.push([i + 0.5, j + 1]);
  }
  const segments = tubes.length + pins.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
  const out: Manifold[] = [];
  for (const [gx, gz] of tubes) {
    const x = gridX(settings, m, gx);
    const z = gridZ(settings, m, gz);
    out.push(roundPiece(rt, x, z, m.tubeOuter / 2, 0, top, segments).subtract(roundPiece(rt, x, z, m.tubeInner / 2, -1, top + 1, segments)));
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
  const arch = settings.brickType === "arch" && settings.brickLength >= 3;
  if (settings.brickHollow) {
    // An arch is hollow only in its two legs: the deck over the opening is too thin for a hollow and tubes.
    const groups = arch
      ? [cells.filter(([i]) => i === 0), cells.filter(([i]) => i === settings.brickLength - 1)]
      : [cells];
    const top = height - m.top;
    for (const group of groups) {
      const inner = cellFootprint(rt, settings, m, group).offset(-m.wall, "Miter");
      if (inner.area() > EPS && top > EPS) body = body.subtract(raise(rt, inner, -1, top));
      const grips = supports(rt, settings, m, group, top);
      if (grips.length) body = rt.Manifold.union([body, ...grips]);
    }
  }
  const half = (settings.brickWidth * m.pitch) / 2;
  if (settings.brickType === "pinHole") {
    // The pin holes go across, between the studs (one in the middle of a single stud), each in a sleeve where it is hollow.
    const centre = Math.min(m.holeHeight, height / 2);
    // A part too low for a hole with a little wall above and below it (one plate) gets none: the hole would cut it apart.
    const room = height / 2 - m.hole / 2 >= 0.4 * m.scale;
    const xs = !room ? [] : settings.brickLength === 1 ? [0] : Array.from({ length: settings.brickLength - 1 }, (_, k) => gridX(settings, m, k + 1));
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
  if (arch) {
    // The opening between the two legs, one stud each, up to one plate under the top, rounded as half an ellipse.
    const a = (settings.brickLength * m.pitch) / 2 - m.pitch;
    const h = height - m.plate;
    if (a > EPS && h > EPS) {
      const b = Math.min(a, h);
      const rise = Math.max(0, h - b);
      const outline = rt.CrossSection.union([
        rt.CrossSection.square([2 * a, rise + 1]).translate([-a, -1]),
        rt.CrossSection.circle(1, 48).scale([a, b]).translate([0, rise]),
      ]).intersect(rt.CrossSection.square([2 * a, h + 1]).translate([-a, -1]));
      // Drawn in x and up, pushed through along the width: the kernel's (u, v, t) turned to (u, -t, v).
      const opening = rt.Manifold.extrude(outline, 2 * half + 2, 0, 0, [1, 1], true).rotate([90, 0, 0]);
      body = body.subtract(opening);
    }
  }
  return body;
}

/** The profile of a slope, an inverted slope or a ridge, in the kernel's (y, z): the front at y = -depth / 2. */
function slopeProfile(settings: BrickSettings, m: BrickMeasures): [number, number][] {
  const depth = settings.brickWidth * m.pitch - 2 * m.gap;
  const half = depth / 2;
  const height = brickBodyHeight(settings);
  const lip = Math.min(brickLip(settings), height);
  const rows = brickFlatRows(settings);
  const flat = rows ? rows * m.pitch - m.gap : 0;
  const points: [number, number][] =
    settings.brickType === "slope"
      ? [[-half, 0], [half, 0], [half, height], [half - flat, height], [-half, lip]]
      : settings.brickType === "invertedSlope"
        ? [[half, 0], [half, height], [-half, height], [-half, height - lip], [half - flat, 0]]
        : [[-half, 0], [half, 0], [half, lip], [flat / 2, height], [-flat / 2, height], [-half, lip]];
  // Two corners in the same place (no flat row) become one.
  return points.filter((point, index) => {
    const next = points[(index + 1) % points.length];
    return Math.hypot(point[0] - next[0], point[1] - next[1]) > EPS;
  });
}

/** A slope, inverted slope or ridge: its profile drawn along the length, hollowed parallel to its faces, grips inside. */
function slopeBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const length = settings.brickLength * m.pitch - 2 * m.gap;
  const height = brickBodyHeight(settings);
  const profile = new rt.CrossSection([slopeProfile(settings, m)]);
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
        const bores = tubeSpots(settings, brickCells(settings)).map(([gx, gz]) => roundPiece(rt, gridX(settings, m, gx), gridZ(settings, m, gz), m.tubeInner / 2, -1, height - m.top, STUD_SEGMENTS));
        if (settings.brickType === "invertedSlope" && bores.length) body = body.subtract(rt.Manifold.union(bores));
      }
    }
  }
  return body;
}

/** A round brick or plate, or a cone: turned, hollow underneath, with a tube between the studs of larger ones. */
function roundBody(rt: Runtime, settings: BrickSettings, m: BrickMeasures): Manifold {
  const height = brickBodyHeight(settings);
  const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
  const segments = Math.max(32, Math.min(128, Math.round(settings.brickLength * 24)));
  let outer: Manifold;
  let topRadius = radius;
  if (settings.brickType === "cone") {
    // A plate-high foot, then tapering to a top about half as wide (at least room for a stud and a rim).
    const foot = Math.min(m.plate, height);
    topRadius = Math.min(radius, Math.max(m.stud / 2 + 0.8 * m.scale, radius * 0.5));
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
  const m = brickMeasures(settings);
  const type = settings.brickType;
  const body = type === "slope" || type === "invertedSlope" || type === "ridge"
    ? slopeBody(rt, settings, m)
    : type === "round" || type === "cone"
      ? roundBody(rt, settings, m)
      : cellBody(rt, settings, m);
  const height = brickBodyHeight(settings);
  const studs = brickStudCentres(settings);
  if (!studs.length) return body;
  const segments = studs.length > MANY_ROUND_PIECES ? FEW_STUD_SEGMENTS : STUD_SEGMENTS;
  // Each stud reaches a hair into the top, so it is joined to it.
  const pieces = studs.map(({ x, z }) => roundPiece(rt, x, z, m.stud / 2, height - 0.01, height + m.studHeight, segments));
  if (type === "round") {
    // On a round brick the outer studs reach a hair past the rim (on a 2 x 2 by 0.16 mm): they end flush with it.
    const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
    const rim = rt.Manifold.cylinder(height + m.studHeight + 1, radius, radius, Math.max(32, Math.min(128, Math.round(settings.brickLength * 24))));
    return rt.Manifold.union([body, rt.Manifold.union(pieces).intersect(rim)]);
  }
  return rt.Manifold.union([body, ...pieces]);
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
    made.forEach((value) => value.delete());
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
