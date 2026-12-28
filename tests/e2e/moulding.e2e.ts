import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { MOULDING_CURVE_MESSAGE, MOULDING_TOO_LARGE_MESSAGE, mouldingSolid } from "@/lib/cadMoulding";
import { MOULDING_NO_OUTLINE_MESSAGE, MOULDING_PROFILES, mouldingProfile, mouldingProfileFromSketch, mouldingProfilePoints, type MouldingProfile } from "@/lib/mouldingProfile";
import type { SketchProfile } from "@/types/layerling";

/*
 * Mouldings along picked edges (Discussion #3106): exact bodies whose volume is the one worked out by hand, a profile's
 * area times the way its centre of gravity goes.
 */
let cad: OcctKernel;
beforeAll(async () => { cad = await OcctKernel.init(); });

type Spot = [number, number];
const v = ([x, y, z]: number[]): Vec3 => ({ x, y, z });

/** An upright prism on y = 0 from its outline seen from above. */
function prism(outline: Spot[], height: number) {
  const area = outline.reduce((sum, [x, z], i) => { const [x2, z2] = outline[(i + 1) % outline.length]; return sum + x * z2 - x2 * z; }, 0);
  const ring = area < 0 ? outline : [...outline].reverse();
  const edges = ring.map(([x, z], i) => { const [x2, z2] = ring[(i + 1) % ring.length]; return cad.makeLineEdge(v([x, 0, z]), v([x2, 0, z2])); });
  return cad.extrude(cad.makeFace(cad.makeWire(edges)), 0, height, 0);
}
const box = (w: number, h: number, d: number) => cad.translate(cad.makeBox(w, h, d), -w / 2, 0, -d / 2);

/** The edges whose bounds pass, with their faces, as the edge tool picks them. */
function edgesOf(body: ShapeHandle, wanted: (low: number[], high: number[]) => boolean) {
  const faces = cad.getSubShapes(body, "face");
  const around = cad.ancestorsIndexed(body, "edge", "face");
  return cad.getSubShapes(body, "edge").flatMap((edge, id) => {
    const b = cad.getBoundingBox(edge);
    if (!wanted([b.xmin, b.ymin, b.zmin], [b.xmax, b.ymax, b.zmax])) return [];
    return [{ edge, faces: Array.from(around.values.subarray(around.offsets[id], around.offsets[id + 1])).map((face) => faces[face]) }];
  });
}
const atHeight = (y: number) => (low: number[], high: number[]) => Math.abs(low[1] - y) < 1e-3 && Math.abs(high[1] - y) < 1e-3;

/** Area and centre of gravity of a profile, from the polygon of its points. */
function section(profile: MouldingProfile) {
  const points = mouldingProfilePoints(profile);
  let area = 0, p = 0, q = 0;
  points.forEach(([x, y], i) => {
    const [x2, y2] = points[(i + 1) % points.length], c = x * y2 - x2 * y;
    area += c / 2;
    p += ((x + x2) * c) / 6;
    q += ((y + y2) * c) / 6;
  });
  return { area: Math.abs(area), p: p / area, q: q / area };
}

function lay(body: ShapeHandle, wanted: (low: number[], high: number[]) => boolean, profile: MouldingProfile, otherFace = false) {
  const { solid, openCorners } = mouldingSolid(cad, edgesOf(body, wanted), { profile, otherFace });
  expect(cad.isValid(solid)).toBe(true);
  const back = cad.importStep(cad.exportStep(solid));
  expect(cad.getVolume(back)).toBeCloseTo(cad.getVolume(solid), 2);
  return { solid, openCorners, volume: cad.getVolume(solid), bodies: cad.getSubShapes(solid, "solid").length, bounds: cad.getBoundingBox(solid), shared: cad.getVolume(cad.common(solid, body)) };
}
/** The polygon of a round profile is a little smaller than the profile itself. */
const about = (value: number, expected: number) => expect(Math.abs(value / expected - 1)).toBeLessThan(5e-3);

describe("a moulding along picked edges", () => {
  it.each(MOULDING_PROFILES)("goes round the top of a box with the profile %s", (id) => {
    const profile = mouldingProfile(id, 5, 6), s = section(profile);
    const made = lay(box(60, 30, 40), atHeight(30), profile);
    about(made.volume, s.area * (200 + 8 * s.p));
    expect([made.bodies, made.openCorners]).toEqual([1, 0]);
    // Against the walls and under the edge: nothing of it lies in the box or above it.
    expect(made.shared).toBeLessThan(1e-6);
    expect(made.bounds.xmax).toBeCloseTo(35, 4);
    expect(made.bounds.ymax).toBeCloseTo(30, 4);
    expect(made.bounds.ymin).toBeCloseTo(24, 4);
  });

  it("frames a wall picked as a whole on that wall, also the smaller one (Discussion #3152)", () => {
    const profile = mouldingProfile("quarterRound", 2, 3), s = section(profile);
    const body = box(60, 30, 40);
    const on = (axis: 0 | 2, at: number) => (low: number[], high: number[]) => Math.abs(low[axis] - at) < 1e-3 && Math.abs(high[axis] - at) < 1e-3;
    // [picked wall, the way out of it, how wide it is]: the walls of 40 lie beside the larger ones of 60.
    for (const [axis, at, width] of [[0, 30, 40], [0, -30, 40], [2, 20, 60], [2, -20, 60]] as const) {
      const made = lay(body, on(axis, at), profile);
      expect([made.bodies, made.openCorners]).toEqual([1, 0]);
      about(made.volume, s.area * (2 * (width + 30) - 8 * s.q));
      expect(made.shared).toBeLessThan(1e-6);
      const b = made.bounds, low = [b.xmin, b.ymin, b.zmin], high = [b.xmax, b.ymax, b.zmax], along = axis === 0 ? 2 : 0;
      // All of it lies before the picked wall and none beside it, on the neighbours.
      expect([low[along], high[along], low[1], high[1]].map((x) => Number(x.toFixed(4)) + 0)).toEqual([-width / 2, width / 2, 0, 30]);
      expect([low[axis], high[axis]].map((x) => Number(x.toFixed(4)))).toEqual(at > 0 ? [at, at + 2] : [at - 2, at]);
    }
  });

  it("has true circles, a quarter where width and height are alike", () => {
    expect(mouldingProfile("bead", 5, 6).sides[0]).toEqual({ kind: "line", to: [2, 0] });
    for (const [w, h] of [[3, 6], [6, 3], [4, 4]]) {
      for (const id of MOULDING_PROFILES) {
        const points = mouldingProfilePoints(mouldingProfile(id, w, h));
        expect([Math.min(...points.map(([p]) => p)), Math.max(...points.map(([p]) => p)), Math.min(...points.map(([, q]) => q)), Math.max(...points.map(([, q]) => q))].map((x) => Number(x.toFixed(6))), id).toEqual([0, w, 0, h]);
      }
    }
    const made = lay(box(60, 30, 40), atHeight(30), mouldingProfile("quarterRound", 5, 5));
    const kinds = cad.getSubShapes(made.solid, "face").map((face) => cad.surfaceType(face));
    expect(kinds.filter((kind) => kind === "cylinder")).toHaveLength(4);
    expect(made.volume).toBeCloseTo(((Math.PI * 25) / 4) * 200 + 8 * (125 / 3), 4);
  });

  it("lies on the other face when asked, here on the top", () => {
    const profile = mouldingProfile("batten", 3, 4);
    const made = lay(box(60, 30, 40), atHeight(30), profile, true);
    expect(made.bounds.ymax).toBeCloseTo(33, 4);
    expect(made.volume).toBeCloseTo(12 * (200 - 8 * 2), 4);
  });

  it("turns inner corners, bends that are no right angle and outlines without one", () => {
    const profile = mouldingProfile("ogee", 5, 6), s = section(profile);
    const inner = lay(prism([[-30, -20], [30, -20], [30, 0], [0, 0], [0, 20], [-30, 20]], 30), atHeight(30), profile);
    about(inner.volume, s.area * (200 + 8 * s.p));
    const six = Array.from({ length: 6 }, (_, i): Spot => [25 * Math.cos((i * Math.PI) / 3), 25 * Math.sin((i * Math.PI) / 3)]);
    about(lay(prism(six, 30), atHeight(30), profile).volume, s.area * (150 + 12 * Math.tan(Math.PI / 6) * s.p));
    expect(lay(prism([[-30, -20], [22, -26], [30, 12], [-24, 20]], 30), atHeight(30), profile)).toMatchObject({ bodies: 1, openCorners: 0 });
  });

  it("frames a window on the wall, not on its reveal", () => {
    const wall = cad.cut(box(80, 50, 10), cad.translate(cad.makeBox(20, 25, 20), -10, 12, -10));
    const profile = mouldingProfile("cove", 3, 4), s = section(profile);
    const made = lay(wall, (low, high) => low[2] > 4.99 && low[0] > -11 && high[0] < 11 && low[1] > 11 && high[1] < 38, profile);
    about(made.volume, s.area * (90 + 8 * s.q));
    expect([made.bounds.zmin, made.bounds.zmax].map((z) => Number(z.toFixed(3)))).toEqual([5, 8]);
    expect(made.bodies).toBe(1);
  });

  it("frames a round window on both sides of the wall when both rims are picked, not inside the hole (PR #3158)", () => {
    const profile = mouldingProfile("batten", 2, 3), s = section(profile);
    const wall = cad.cut(box(60, 40, 6), cad.translate(cad.makeCylinder(8, 20), 0, 20, -10));
    const rims = (low: number[], high: number[]) => Math.abs(low[2] - high[2]) < 1e-3 && low[0] > -9 && high[0] < 9;
    expect(edgesOf(wall, rims)).toHaveLength(2);
    const made = lay(wall, rims, profile);
    about(made.volume, 2 * s.area * 2 * Math.PI * (8 + s.q));
    expect([made.bodies, made.openCorners]).toEqual([2, 0]);
    expect([made.bounds.zmin, made.bounds.zmax, made.bounds.xmax].map((x) => Number(x.toFixed(3)))).toEqual([-5, 5, 11]);
    expect(made.shared).toBeLessThan(1e-6);
  });

  it("counts only picked edges that hang together: one jamb on both sides, and a window beside a wall picked as a whole (PR #3158)", () => {
    const profile = mouldingProfile("batten", 2, 3), zRange = ({ bounds }: ReturnType<typeof lay>) => [bounds.zmin, bounds.zmax].map((z) => Number(z.toFixed(3)));
    const wall = cad.cut(box(80, 50, 6), cad.translate(cad.makeBox(20, 25, 20), -10, 12, -10));
    const jamb = (low: number[], high: number[]) => Math.abs(low[0] - 10) < 1e-3 && Math.abs(high[0] - 10) < 1e-3 && Math.abs(low[2] - high[2]) < 1e-3;
    expect(edgesOf(wall, jamb)).toHaveLength(2);
    expect(zRange(lay(wall, jamb, profile))).toEqual([-5, 5]);
    // A window in the wall of 40 at x = 30, and the whole wall of 60 at z = 20 beside it.
    const house = cad.cut(box(60, 30, 40), cad.translate(cad.makeBox(10, 12, 16), 25, 9, -8));
    const both = lay(house, (low, high) => low[2] > 19.99 || (low[0] > 29.99 && low[1] > 8 && high[1] < 22), profile);
    expect([both.bodies, both.openCorners]).toEqual([2, 0]);
  });

  it("frames a round window whose rim is cut into arcs by a seam in the wall (PR #3158)", () => {
    const profile = mouldingProfile("batten", 2, 3);
    const halves = cad.fuse(cad.translate(cad.makeBox(30, 40, 6), -30, 0, -3), cad.translate(cad.makeBox(30, 40, 6), 0, 0, -3));
    const wall = cad.cut(halves, cad.translate(cad.makeCylinder(8, 20), 0, 20, -10));
    const rims = (low: number[], high: number[]) => Math.abs(low[2] - high[2]) < 1e-3 && low[0] > -9 && high[0] < 9 && low[1] > 11 && high[1] < 29;
    expect(edgesOf(wall, rims).length).toBeGreaterThan(2);
    const made = lay(wall, rims, profile);
    expect([made.bodies, made.openCorners]).toEqual([2, 0]);
    expect([made.bounds.xmin, made.bounds.xmax, made.bounds.zmin, made.bounds.zmax].map((x) => Number(x.toFixed(3)))).toEqual([-11, 11, -5, 5]);
  });

  it("frames a window whose jambs are cut into pieces by seams in the wall (PR #3158)", () => {
    const profile = mouldingProfile("batten", 2, 3);
    const strips = [0, 1, 2].map((i) => cad.translate(cad.makeBox(60, 15, 6), -30, 15 * i, -3));
    const wall = cad.cut(cad.fuse(cad.fuse(strips[0], strips[1]), strips[2]), cad.translate(cad.makeBox(20, 30, 20), -10, 7, -10));
    const window = (low: number[], high: number[]) => Math.abs(low[2] - high[2]) < 1e-3 && low[0] > -10.01 && high[0] < 10.01 && low[1] > 6.9 && high[1] < 37.1;
    const front = (low: number[], high: number[]) => window(low, high) && low[2] > 0;
    expect(edgesOf(wall, front)).toHaveLength(8);
    for (const [wanted, bodies, zmin] of [[front, 1, 3], [window, 2, -5]] as const) {
      const made = lay(wall, wanted, profile);
      expect([made.bodies, made.openCorners]).toEqual([bodies, 0]);
      expect([made.bounds.xmin, made.bounds.xmax, made.bounds.zmin, made.bounds.zmax].map((x) => Number(x.toFixed(3)))).toEqual([-13, 13, zmin, 5]);
    }
  });

  it("ends square where the picked edges end: a skirting board on three walls", () => {
    const profile = mouldingProfile("skirting", 3, 9), s = section(profile);
    const made = lay(box(60, 30, 40), (low, high) => atHeight(0)(low, high) && low[2] < 19.9, profile);
    expect(made.volume).toBeCloseTo(s.area * (140 + 4 * s.p), 3);
    expect([made.bounds.ymin, made.bounds.ymax].map((y) => Number(y.toFixed(3)))).toEqual([0, 9]);
  });

  it("turns round a cylinder and round the corners of a rounded plate", () => {
    const profile = mouldingProfile("ogee", 5, 6), s = section(profile);
    const post = cad.rotate(cad.makeCylinder(20, 30), { point: v([0, 0, 0]), direction: v([1, 0, 0]) }, -Math.PI / 2);
    about(lay(post, atHeight(30), profile).volume, s.area * 2 * Math.PI * (20 + s.p));
    const sharp = box(60, 30, 40);
    const plate = cad.fillet(sharp, edgesOf(sharp, (low, high) => high[1] - low[1] > 29).map(({ edge }) => edge), 8);
    const made = lay(plate, atHeight(30), profile);
    about(made.volume, s.area * (200 - 64 + 2 * Math.PI * (8 + s.p)));
    expect([made.bodies, made.openCorners]).toEqual([1, 0]);
  });

  it.each([20, 37, 70])("runs from a level eave up a gable and round the whole roof, sloping %i degrees", (degrees) => {
    const slope = Math.tan((degrees * Math.PI) / 180), rise = 20 * slope;
    const house = cad.extrude(cad.makeFace(cad.makeWire([[-20, 0], [20, 0], [20, 20], [0, 20 + rise], [-20, 20]].map(([x, y], i, all) => {
      const [x2, y2] = all[(i + 1) % all.length];
      return cad.makeLineEdge(v([x, y, 0]), v([x2, y2, 0]));
    }))), 0, 0, 50);
    // Both eaves and both gables, without the ridge.
    const roof = (low: number[], high: number[]) => low[1] > 19.9 && !(low[1] > 20.1 && high[2] - low[2] > 49);
    for (const id of MOULDING_PROFILES) {
      const profile = mouldingProfile(id, 3, 4), s = section(profile);
      const made = lay(house, roof, profile);
      expect([made.bodies, made.openCorners], id).toEqual([1, 0]);
      expect(made.shared).toBeLessThan(1e-4);
      // The top goes on in the slope of the roof: as far below the edge as the roof would be there.
      expect(made.bounds.xmax).toBeCloseTo(23, 3);
      expect(made.bounds.zmax).toBeCloseTo(53, 3);
      expect(made.bounds.ymax, id).toBeLessThan(20 + rise + 1e-3);
      // Along the eaves the section is stretched by 1 / cos, up the gables the way is longer by that.
      about(made.volume, (2 * s.area * (50 + 2 * s.p) + 4 * s.area * (20 + s.p)) / Math.cos((degrees * Math.PI) / 180));
    }
    const mesh = cad.tessellate(lay(house, roof, mouldingProfile("ogee", 3, 4)).solid, { linearDeflection: 0.02, angularDeflection: 0.12 });
    expect(mesh.indices.length / 3).toBeLessThan(3000);
  }, 60_000);

  it("ends in separate runs where an arc bends away from a straight edge", () => {
    const half = cad.common(cad.rotate(cad.makeCylinder(20, 30), { point: v([0, 0, 0]), direction: v([1, 0, 0]) }, -Math.PI / 2), cad.translate(cad.makeBox(60, 60, 60), -30, -5, 0));
    expect(lay(half, atHeight(30), mouldingProfile("ogee", 3, 4)).openCorners).toBe(2);
  });

  it("makes a body for every run that stands alone", () => {
    const profile = mouldingProfile("bead", 2, 3);
    const made = lay(box(60, 30, 40), (low, high) => atHeight(30)(low, high) || atHeight(0)(low, high), profile);
    expect([made.bodies, made.openCorners]).toEqual([2, 0]);
  });

  it("runs along straight edges of a non-uniformly resized body", () => {
    const stretched = cad.generalTransform(box(40, 30, 40), [1.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    const top = edgesOf(stretched, atHeight(30));
    expect(top.every(({ edge }) => cad.curveData(edge).kind === "bspline")).toBe(true);
    const profile = mouldingProfile("ogee", 5, 6), s = section(profile);
    const made = lay(stretched, atHeight(30), profile);
    about(made.volume, s.area * (200 + 8 * s.p));
    expect([made.bodies, made.openCorners]).toEqual([1, 0]);
  });

  it("refuses a size its corners would run into each other at, and other curves", () => {
    const slot = cad.cut(box(80, 50, 10), cad.translate(cad.makeBox(4, 25, 20), -2, 12, -10));
    const rim = (low: number[], high: number[]) => low[2] > 4.99 && low[0] > -3 && high[0] < 3 && low[1] > 11 && high[1] < 38;
    // On the wall it goes round the slot; in the reveal of a room 4 mm wide it does not fit.
    expect(() => mouldingSolid(cad, edgesOf(slot, rim), { profile: mouldingProfile("batten", 3, 3), otherFace: true })).toThrow(MOULDING_TOO_LARGE_MESSAGE);
    const oval = cad.extrude(cad.makeFace(cad.makeWire([cad.makeEllipseEdge(v([0, 0, 0]), v([0, 1, 0]), 20, 10)])), 0, 10, 0);
    expect(() => mouldingSolid(cad, edgesOf(oval, atHeight(10)), { profile: mouldingProfile("batten", 3, 3), otherFace: false })).toThrow(MOULDING_CURVE_MESSAGE);
  });
});

describe("a sketch as the profile of a moulding", () => {
  const sketch = (points: SketchProfile["points"], curved: string[] = []): SketchProfile => ({
    points,
    segments: points.map((point, i) => ({ id: `s${i}`, startId: point.id, endId: points[(i + 1) % points.length].id, kind: curved.includes(`s${i}`) ? "bezier" as const : "line" as const })),
  });

  it("is stretched to the size, the wall on its left and the edge at its top", () => {
    const profile = mouldingProfileFromSketch(sketch([{ id: "a", x: 10, z: -5 }, { id: "b", x: 14, z: -5 }, { id: "c", x: 14, z: -3 }, { id: "d", x: 10, z: 3 }]), 2, 4);
    const points = mouldingProfilePoints(profile).map(([p, q]) => [Number(p.toFixed(6)), Number(q.toFixed(6))]);
    expect(points).toHaveLength(4);
    expect(points).toEqual(expect.arrayContaining([[0, 0], [2, 0], [2, 1], [0, 4]]));
    const made = lay(box(60, 30, 40), atHeight(30), profile);
    expect(made.volume).toBeCloseTo(section(profile).area * (200 + 8 * section(profile).p), 4);
  });

  it("lays a curve that is no circle in arcs that run into each other and lie on it", () => {
    const [p0, p1, p2, p3] = [[4, 0], [4, 2.4], [1, 1], [0, 5]];
    const profile = mouldingProfileFromSketch(sketch([{ id: "a", x: 0, z: 0 }, { id: "b", x: 4, z: 0, handleOut: { x: p1[0], z: p1[1] } }, { id: "c", x: 0, z: 5, handleIn: { x: p2[0], z: p2[1] } }], ["s1"]), 4, 5);
    const arcs = profile.sides.filter((side) => side.kind === "arc");
    expect(arcs.length).toBeGreaterThan(1);
    expect(arcs.length).toBeLessThan(20);
    const points = mouldingProfilePoints(profile);
    for (let t = 0; t <= 1; t += 0.05) {
      const s = 1 - t, [p, q] = [0, 1].map((k) => s ** 3 * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t ** 3 * p3[k]);
      expect(Math.min(...points.map(([x, y]) => Math.hypot(x - p, y - q)))).toBeLessThan(0.15);
    }
    const { solid } = lay(box(60, 30, 40), atHeight(30), profile);
    // Mitred ellipse on ellipse: some hundred triangles a corner, not the thousands a free curve took.
    expect(cad.tessellate(solid, { linearDeflection: 0.02, angularDeflection: 0.12 }).indices.length / 3).toBeLessThan(3000);
  });

  it("keeps its circles", () => {
    const k = 0.5522847498;
    const profile = mouldingProfileFromSketch(sketch([{ id: "a", x: 0, z: 0 }, { id: "b", x: 4, z: 0, handleOut: { x: 4, z: 4 * k } }, { id: "c", x: 0, z: 4, handleIn: { x: 4 * k, z: 4 } }], ["s1"]), 5, 5);
    expect(profile.sides.filter((side) => side.kind === "arc")).toHaveLength(2);
    lay(box(60, 30, 40), atHeight(30), profile);
  });

  it("needs a closed outline", () => {
    expect(() => mouldingProfileFromSketch({ points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 4, z: 0 }], segments: [{ id: "s", startId: "a", endId: "b" }] }, 2, 2)).toThrow(MOULDING_NO_OUTLINE_MESSAGE);
  });
});
