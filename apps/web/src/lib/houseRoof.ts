/**
 * The house roof (Discussion #2924): a roof for a model house in one of the common types, from its pitch, its overhang
 * and the house it sits on.
 *
 * The roof lies on its flat underside, as it prints and as it sits on the walls, the ridge along x. A shed roof is high
 * at the back (-z) and falls towards the front. Every type is a convex body: the ground plan pushed up, cut by its
 * slopes, so its faces are plain planes and the exact body (cadProfileExtrusion.ts) has exactly the mesh's faces.
 *
 * The box is what counts: the roof always fills its width, depth and height, whatever made them. A setting in the panel
 * makes the box anew (houseRoofEdit.ts); a handle or a typed size changes the box, and the pitch follows it
 * (houseRoofFittedPitches, written back by canonicalizeShape), so the panel, the file and MCP always say what is there.
 */

export type HouseRoofType = "gable" | "hip" | "halfHip" | "gambrel" | "mansard" | "shed";
export const HOUSE_ROOF_TYPES: readonly HouseRoofType[] = ["gable", "hip", "halfHip", "gambrel", "mansard", "shed"];

/** A house of 80 x 56 mm, about 7 x 4.9 m in H0, under a hip roof that reaches 4 mm over its walls. */
export const HOUSE_ROOF_DEFAULTS = {
  houseRoofType: "hip" as HouseRoofType,
  houseRoofPitch: 40,
  /** Gambrel and mansard: the pitch of the steep lower part. */
  houseRoofLowerPitch: 70,
  /** Gambrel and mansard: how far in the steep part reaches, in percent of the way from the eaves to the ridge. */
  houseRoofBreak: 25,
  /** Half-hip: how much of the gable the small end slope takes, in percent of the roof's height from the top. */
  houseRoofHip: 40,
  houseRoofOverhang: 4,
  /** The upright edge at the eaves: without one the roof would run out to a knife edge there. */
  houseRoofEdge: 1,
};
export const HOUSE_ROOF_DEFAULT_WIDTH = 88;
export const HOUSE_ROOF_DEFAULT_DEPTH = 64;

export type HouseRoofSettings = typeof HOUSE_ROOF_DEFAULTS;
export type HouseRoofFields = Partial<HouseRoofSettings>;
export type HouseRoofNumberKey = Exclude<keyof HouseRoofSettings, "houseRoofType">;
export const HOUSE_ROOF_KEYS = Object.keys(HOUSE_ROOF_DEFAULTS) as (keyof HouseRoofSettings)[];

/** What each number may be asked for. A roof stretched by its handles can end up at a pitch beyond these. */
export const HOUSE_ROOF_LIMITS: Record<HouseRoofNumberKey, { min: number; max: number }> = {
  houseRoofPitch: { min: 1, max: 80 },
  houseRoofLowerPitch: { min: 1, max: 85 },
  houseRoofBreak: { min: 5, max: 90 },
  houseRoofHip: { min: 5, max: 95 },
  houseRoofOverhang: { min: 0, max: 200 },
  houseRoofEdge: { min: 0, max: 100 },
};

/** The smallest house a roof is made for: an overhang made smaller never takes the whole roof away. */
export const HOUSE_ROOF_MIN_HOUSE = 1;
/** The largest house, along and across, that may be typed in. */
export const HOUSE_ROOF_MAX_HOUSE = 1000;

export type HouseRoofBox = { width: number; depth: number; height: number };
type Point = { x: number; y: number; z: number };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const tan = (degrees: number) => Math.tan((degrees * Math.PI) / 180);
const degrees = (slope: number) => (Math.atan(slope) * 180) / Math.PI;
/** A pitch a slope can be worked out from: never quite flat and never upright. */
const STEEPEST = 89.99;
const FLATTEST = 0.01;

/** One number brought within what may be asked for; anything that is no number gives the default. */
export function normalizeHouseRoofNumber(key: HouseRoofNumberKey, value: unknown): number {
  if (!finite(value)) return HOUSE_ROOF_DEFAULTS[key];
  const { min, max } = HOUSE_ROOF_LIMITS[key];
  return Math.min(max, Math.max(min, value));
}

export function normalizeHouseRoofType(value: unknown): HouseRoofType {
  return HOUSE_ROOF_TYPES.includes(value as HouseRoofType) ? (value as HouseRoofType) : HOUSE_ROOF_DEFAULTS.houseRoofType;
}

/** Whether the type's slopes are broken: a steep lower part and a flatter upper one. */
export function houseRoofIsBroken(type: HouseRoofType): boolean {
  return type === "gambrel" || type === "mansard";
}

/**
 * Every setting of the roof. The pitches are taken as they are, also beyond what may be asked for, since they follow the
 * box; of a broken roof the lower part is never flatter than the upper one, which would make a hollow in the roof.
 */
export function houseRoofSettings(fields: HouseRoofFields): HouseRoofSettings {
  const type = normalizeHouseRoofType(fields.houseRoofType);
  const angle = (key: "houseRoofPitch" | "houseRoofLowerPitch") => {
    const value = fields[key];
    return finite(value) ? Math.min(STEEPEST, Math.max(FLATTEST, value)) : HOUSE_ROOF_DEFAULTS[key];
  };
  const pitch = angle("houseRoofPitch");
  const lower = angle("houseRoofLowerPitch");
  return {
    houseRoofType: type,
    houseRoofPitch: pitch,
    houseRoofLowerPitch: houseRoofIsBroken(type) ? Math.max(pitch, lower) : lower,
    houseRoofBreak: normalizeHouseRoofNumber("houseRoofBreak", fields.houseRoofBreak),
    houseRoofHip: normalizeHouseRoofNumber("houseRoofHip", fields.houseRoofHip),
    houseRoofOverhang: normalizeHouseRoofNumber("houseRoofOverhang", fields.houseRoofOverhang),
    houseRoofEdge: normalizeHouseRoofNumber("houseRoofEdge", fields.houseRoofEdge),
  };
}

/** How far the slope runs in, seen from above: to the ridge, or right across for a shed roof. */
function slopeRun(type: HouseRoofType, width: number, depth: number) {
  if (type === "shed") return depth;
  // Hipped all round, the shorter way decides, so the ridge lies along the longer one.
  return (type === "hip" || type === "mansard" ? Math.min(width, depth) : depth) / 2;
}

/** What the slopes rise over the edge with the pitches as they are set. */
function slopeRise(s: HouseRoofSettings, width: number, depth: number) {
  const run = slopeRun(s.houseRoofType, width, depth);
  if (!houseRoofIsBroken(s.houseRoofType)) return run * tan(s.houseRoofPitch);
  const steep = (run * s.houseRoofBreak) / 100;
  return steep * tan(s.houseRoofLowerPitch) + (run - steep) * tan(s.houseRoofPitch);
}

/** The height the pitches give a roof over this ground plan, the upright edge included. */
export function houseRoofNaturalHeight(fields: HouseRoofFields, width: number, depth: number): number {
  const s = houseRoofSettings(fields);
  return s.houseRoofEdge + slopeRise(s, width, depth);
}

/** The size a new roof starts with: the default ground plan, or the one asked for, as high as its pitch makes it. */
export function houseRoofStartSize(fields: HouseRoofFields & Partial<HouseRoofBox>): HouseRoofBox {
  const overhang = 2 * (normalizeHouseRoofNumber("houseRoofOverhang", fields.houseRoofOverhang) - HOUSE_ROOF_DEFAULTS.houseRoofOverhang);
  const side = (asked: number | undefined, own: number) => (finite(asked) && asked > 0 ? asked : own + overhang);
  const width = side(fields.width, HOUSE_ROOF_DEFAULT_WIDTH);
  const depth = side(fields.depth, HOUSE_ROOF_DEFAULT_DEPTH);
  return { width, depth, height: houseRoofNaturalHeight(fields, width, depth) };
}

/** The upright edge as it is built: of a roof pressed flat, at most half its height. */
function edgeInBox(s: HouseRoofSettings, height: number) {
  return Math.min(s.houseRoofEdge, height / 2);
}

/** The two slopes (rise over run) that make the roof fill its box, both changed by the same factor. */
function fittedSlopes(s: HouseRoofSettings, box: HouseRoofBox) {
  const rise = slopeRise(s, box.width, box.depth);
  const factor = rise > 0 ? (box.height - edgeInBox(s, box.height)) / rise : 1;
  return { upper: tan(s.houseRoofPitch) * factor, lower: tan(s.houseRoofLowerPitch) * factor, factor };
}

/**
 * The pitches the roof really has in its box; the very same numbers when the box is the one they made. In a box so narrow
 * or so flat that a slope is steeper or flatter than can be worked with, they stop there together, both changed by the
 * same factor: it is their proportion that shapes a broken roof in its box, and stopped one by one they came out
 * different each time the roof was read.
 */
export function houseRoofFittedPitches(fields: HouseRoofFields, box: HouseRoofBox): Pick<HouseRoofSettings, "houseRoofPitch" | "houseRoofLowerPitch"> {
  const s = houseRoofSettings(fields);
  const broken = houseRoofIsBroken(s.houseRoofType);
  const asked = fittedSlopes(s, box).factor;
  const factor = Math.min(tan(STEEPEST) / tan(broken ? s.houseRoofLowerPitch : s.houseRoofPitch), Math.max(tan(FLATTEST) / tan(s.houseRoofPitch), asked));
  if (!Number.isFinite(asked) || asked <= 0 || Math.abs(factor - 1) < 1e-9) return { houseRoofPitch: s.houseRoofPitch, houseRoofLowerPitch: s.houseRoofLowerPitch };
  const pitch = (own: number) => Math.min(STEEPEST, Math.max(FLATTEST, degrees(tan(own) * factor)));
  return {
    houseRoofPitch: pitch(s.houseRoofPitch),
    // A roof without a break has no lower part to follow the box: its number waits for the next broken type.
    houseRoofLowerPitch: broken ? pitch(s.houseRoofLowerPitch) : s.houseRoofLowerPitch,
  };
}

/** The house under the roof, its walls measured outside: the box less the overhang on both sides. */
export function houseRoofHouse(fields: HouseRoofFields, box: Pick<HouseRoofBox, "width" | "depth">) {
  const overhang = houseRoofSettings(fields).houseRoofOverhang;
  return { length: Math.max(HOUSE_ROOF_MIN_HOUSE, box.width - 2 * overhang), width: Math.max(HOUSE_ROOF_MIN_HOUSE, box.depth - 2 * overhang) };
}

/**
 * The measures the roof keeps in millimetres beside its box, stretched with it: its overhang along the ground (as far as
 * the lesser of the two sides when they differ, since it is one number for both) and the upright edge at its eaves up
 * the height. Left as they were, a roof at half its size had twice the edge and a flatter pitch.
 */
export function houseRoofScaledPatch(fields: HouseRoofFields, scaleX: number, scaleZ = scaleX, scaleHeight = scaleX): Pick<HouseRoofSettings, "houseRoofOverhang" | "houseRoofEdge"> {
  const settings = houseRoofSettings(fields);
  return {
    houseRoofOverhang: Math.min(HOUSE_ROOF_LIMITS.houseRoofOverhang.max, settings.houseRoofOverhang * Math.min(scaleX, scaleZ)),
    houseRoofEdge: Math.min(HOUSE_ROOF_LIMITS.houseRoofEdge.max, settings.houseRoofEdge * scaleHeight),
  };
}

/** Whether `next` in its box is the body of `fields` in its own box stretched to that one, corner by corner. */
export function houseRoofIsStretched(fields: HouseRoofFields, box: HouseRoofBox, next: HouseRoofFields, nextBox: HouseRoofBox): boolean {
  const corners = (of: HouseRoofFields, size: HouseRoofBox) => [...new Set(houseRoofFaces(of, size).flat())];
  const drawn = corners(fields, box).map((p) => ({ x: (p.x * nextBox.width) / box.width, y: (p.y * nextBox.height) / box.height, z: (p.z * nextBox.depth) / box.depth }));
  const built = corners(next, nextBox);
  const near = 1e-3 * Math.max(1, nextBox.width, nextBox.depth, nextBox.height);
  const covers = (some: Point[], others: Point[]) => some.every((p) => others.some((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) <= near));
  return covers(drawn, built) && covers(built, drawn);
}

/** What lies inside a plane: nx * x + ny * y + nz * z <= d, the normal facing out. */
type Plane = { nx: number; ny: number; nz: number; d: number };

/** The planes the roof is cut by: its underside, its four upright sides and its slopes. */
function roofPlanes(s: HouseRoofSettings, box: HouseRoofBox): Plane[] {
  const halfX = box.width / 2;
  const halfZ = box.depth / 2;
  const edge = edgeInBox(s, box.height);
  const { upper, lower } = fittedSlopes(s, box);
  const type = s.houseRoofType;
  const planes: Plane[] = [
    { nx: 0, ny: -1, nz: 0, d: 0 },
    { nx: 1, ny: 0, nz: 0, d: halfX },
    { nx: -1, ny: 0, nz: 0, d: halfX },
    { nx: 0, ny: 0, nz: 1, d: halfZ },
    { nx: 0, ny: 0, nz: -1, d: halfZ },
  ];
  /** A slope that is `height` high at `out` from the middle, towards (x, z), and rises inwards. */
  const slope = (x: number, z: number, out: number, height: number, rise: number) => {
    const length = Math.hypot(rise, 1);
    planes.push({ nx: (x * rise) / length, ny: 1 / length, nz: (z * rise) / length, d: (height + rise * out) / length });
  };
  if (type === "shed") {
    slope(0, 1, halfZ, edge, upper);
    return planes;
  }
  const allRound = type === "hip" || type === "mansard";
  const sides: [number, number, number][] = [[0, 1, halfZ], [0, -1, halfZ], ...(allRound ? ([[1, 0, halfX], [-1, 0, halfX]] as [number, number, number][]) : [])];
  const run = slopeRun(type, box.width, box.depth);
  const steep = (run * s.houseRoofBreak) / 100;
  // Two parts of one pitch are one slope: twice the same plane would be a face on top of a face.
  const broken = houseRoofIsBroken(type) && lower - upper > 1e-6 * lower;
  for (const [x, z, out] of sides) {
    if (broken) slope(x, z, out, edge, lower);
    slope(x, z, broken ? out - steep : out, broken ? edge + steep * lower : edge, upper);
  }
  if (type === "halfHip") {
    // The end slopes meet above the middle at the most: a longer reach would cut off the ridge and with it the height.
    const reach = Math.min((run * s.houseRoofHip) / 100, halfX);
    for (const x of [1, -1]) slope(x, 0, halfX, box.height - reach * upper, upper);
  }
  return planes;
}

/** The part of a flat outline that lies inside a plane. */
function clipped(outline: Point[], plane: Plane, tolerance: number): Point[] {
  const out: Point[] = [];
  const beyond = (p: Point) => plane.nx * p.x + plane.ny * p.y + plane.nz * p.z - plane.d;
  outline.forEach((p, index) => {
    const q = outline[(index + 1) % outline.length];
    const a = beyond(p);
    const b = beyond(q);
    if (a <= tolerance) out.push(p);
    if ((a > tolerance && b < -tolerance) || (a < -tolerance && b > tolerance)) {
      const t = a / (a - b);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t });
    }
  });
  return out;
}

/** A wide square in a plane, counterclockwise seen from outside, to be clipped down to the face. */
function planeSquare(plane: Plane, reach: number): Point[] {
  const { nx, ny, nz, d } = plane;
  const n = [nx, ny, nz];
  const u = Math.abs(ny) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const dot = u[0] * n[0] + u[1] * n[1] + u[2] * n[2];
  const a = u.map((value, i) => value - dot * n[i]);
  const length = Math.hypot(a[0], a[1], a[2]);
  a.forEach((value, i) => { a[i] = (value / length) * reach; });
  const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: nx * d + i * a[0] + j * b[0], y: ny * d + i * a[1] + j * b[1], z: nz * d + i * a[2] + j * b[2] }));
}

/**
 * The roof's faces in the shape's own frame (standing on y = 0, centred on x and z), each a flat convex outline seen
 * counterclockwise from outside. Faces that meet share the very same corners, so mesh and exact body close.
 */
export function houseRoofFaces(fields: HouseRoofFields, size: HouseRoofBox): Point[][] {
  const box = { width: Math.max(0.01, size.width), depth: Math.max(0.01, size.depth), height: Math.max(0.01, size.height) };
  const planes = roofPlanes(houseRoofSettings(fields), box);
  const scale = Math.max(box.width, box.depth, box.height);
  const smallest = Math.min(box.width, box.depth, box.height);
  const same = Math.min(1e-7 * scale, 1e-4 * smallest);
  const corners: Point[] = [];
  const shared = (p: Point) => {
    const known = corners.find((corner) => Math.hypot(corner.x - p.x, corner.y - p.y, corner.z - p.z) <= same);
    if (known) return known;
    corners.push(p);
    return p;
  };
  const faces: Point[][] = [];
  planes.forEach((plane, index) => {
    let outline = planeSquare(plane, 4 * scale);
    planes.forEach((other, at) => {
      if (at !== index && outline.length) outline = clipped(outline, other, same / 100);
    });
    const face = outline.map(shared).filter((p, i, all) => p !== all[(i + all.length - 1) % all.length]);
    // An upright side the roof has no height at (no edge at the eaves) is a line, not a face.
    if (new Set(face).size >= 3) faces.push(face);
  });
  return faces;
}
