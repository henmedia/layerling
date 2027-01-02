import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { eaveEdgeIds, gutterSolids } from "@/lib/cadGutter";
import { GUTTER_EDGE_MESSAGE, mouldingSolid } from "@/lib/cadMoulding";
import { GUTTER_DROP, gutterLimits, gutterProfiles, normalizeGutter, type GutterSettings } from "@/lib/gutter";
import { HOUSE_ROOF_DEFAULTS, houseRoofFaces, houseRoofNaturalHeight, type HouseRoofType } from "@/lib/houseRoof";

/** Roof gutters with downpipes along the eaves of a house (Discussion #3130), as exact bodies. */
let cad: OcctKernel;
beforeAll(async () => { cad = await OcctKernel.init(); });

type Spot = [number, number];
const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

function prism(outline: Spot[], height: number, y = 0) {
  const ring = outline.map(([x, z]) => vec(x, y, z));
  return cad.extrude(cad.makeFace(cad.makeWire(ring.map((from, i) => cad.makeLineEdge(from, ring[(i + 1) % ring.length])))), 0, height, 0);
}
const box = (w: number, d: number, h: number, y = 0, x = 0, z = 0) => prism([[x - w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]], h, y);
const joined = (...parts: ShapeHandle[]) => cad.simplify(cad.fuseAll(parts));
const L_SHAPE: Spot[] = [[-30, -20], [-30, 20], [0, 20], [0, 0], [30, 0], [30, -20]];
const tower = () => cad.extrude(cad.makeFace(cad.makeWire([cad.makeCircleEdge(vec(0, 0, 0), vec(0, 1, 0), 20)])), 0, 40, 0);

function roof(type: HouseRoofType, width: number, depth: number, y: number, pitch = 40) {
  const fields = { ...HOUSE_ROOF_DEFAULTS, houseRoofType: type, houseRoofPitch: pitch };
  const faces = houseRoofFaces(fields, { width, depth, height: houseRoofNaturalHeight(fields, width, depth) });
  return cad.translate(cad.sewAndSolidify(faces.map((face) => cad.makeFace(cad.makeWire(face.map((from, i) => cad.makeLineEdge(from, face[(i + 1) % face.length]))))), 1e-5), 0, y, 0);
}
/** Walls of 80 x 56 x 40 under a roof that hangs 4 mm over them all round; its edge is 1 mm thick. */
const house = (type: HouseRoofType, pitch = 40) => joined(box(80, 56, 40), roof(type, 88, 64, 40, pitch));

function edgesOf(body: ShapeHandle) {
  const around = cad.ancestorsIndexed(body, "edge", "face"), faces = cad.getSubShapes(body, "face");
  return cad.getSubShapes(body, "edge").map((edge, id) => {
    const { first, last } = cad.curveParameters(edge);
    const points = [0, 0.25, 0.5, 0.75, 1].flatMap((share) => { const { x, y, z } = cad.curvePointAtParam(edge, first + (last - first) * share); return [x, y, z]; });
    const faceIds = Array.from(around.values.subarray(around.offsets[id], around.offsets[id + 1]));
    return { id, edge, points, faceIds, selectable: true, faces: faceIds.map((face) => faces[face]) };
  });
}
type Edges = ReturnType<typeof edgesOf>;

function hang(body: ShapeHandle, over: Partial<GutterSettings> = {}, pick?: (edges: Edges) => Edges, stepCheck = true) {
  const edges = edgesOf(body), eaves = new Set(eaveEdgeIds(cad, body, edges));
  const settings = normalizeGutter(over);
  const made = gutterSolids(cad, body, pick ? pick(edges) : edges.filter(({ id }) => eaves.has(id)), settings);
  const bodies = [made.gutter, ...made.pipes];
  for (const one of bodies) {
    expect(cad.isValid(one)).toBe(true);
    if (stepCheck) expect(cad.getVolume(cad.importStep(cad.exportStep(one))) / cad.getVolume(one)).toBeCloseTo(1, 6);
  }
  // Grouped with the house it is one sound body, and nothing of it lay in the house or in another part.
  const whole = joined(body, ...bodies);
  expect(cad.isValid(whole)).toBe(true);
  expect(cad.getVolume(whole)).toBeCloseTo([body, ...bodies].reduce((sum, one) => sum + cad.getVolume(one), 0), 2);
  return { ...made, settings, eaves: eaves.size, whole: cad.getSubShapes(whole, "solid").length, runs: cad.getSubShapes(made.gutter, "solid").length || 1, bounds: made.pipes.map((pipe) => cad.getBoundingBox(pipe)) };
}

describe("a roof gutter", () => {
  it.each([["gable", 2, 2], ["hip", 4, 1], ["halfHip", 4, 4], ["gambrel", 2, 2], ["mansard", 4, 1], ["shed", 1, 1]] as const)("goes along the foot of a %s roof by itself, with a pipe at both ends", (type, eaves, runs) => {
    for (const over of [{}, { shape: "box", hollow: true, wall: 0.6 }] as const) {
      expect(hang(house(type), { ...over, pipes: "both" })).toMatchObject({ eaves, runs, openCorners: 0, missingPipes: 0, whole: 1, pipes: { length: 2 * runs } });
    }
  });

  it("takes the rim of a flat roof, inner corners and a round tower among them", () => {
    for (const [body, eaves] of [[prism(L_SHAPE, 40), 6], [tower(), 1]] as const) {
      expect(hang(body, { pipes: "both" })).toMatchObject({ eaves, runs: 1, openCorners: 0, missingPipes: 0, whole: 1, pipes: { length: 2 } });
    }
  });

  it("is as large as worked out by hand, closed at its ends", () => {
    // A box gutter of 6 x 4 with walls of 1: two sides of 88 long, the channel stops 1 before each end.
    const made = hang(house("gable"), { shape: "box", pipes: "none" });
    expect(cad.getVolume(made.gutter)).toBeCloseTo(2 * (6 * 4 * 88 - 4 * 3 * 86), 6);
    // Half round: half a circle of 3 outside and of 2 inside, and the strip at the back that fills the circle out to the wall.
    const strip = 3 * 3 * (1 - Math.SQRT1_2) * Math.SQRT1_2 + (3 * 3 * Math.SQRT1_2 * Math.SQRT1_2) / 2 - (Math.PI * 9) / 8;
    const round = hang(house("gable"), { pipes: "none" });
    expect(cad.getVolume(round.gutter)).toBeCloseTo(2 * (((Math.PI * 9) / 2 + strip) * 88 - Math.PI * 2 * 86), 6);
  });

  it("hangs level under any pitch, where a cornice follows the slope", () => {
    for (const pitch of [15, 40, 60]) {
      const body = house("gable", pitch), made = hang(body, { pipes: "none" });
      const eave = edgesOf(body).find(({ id }) => id === eaveEdgeIds(cad, body, edgesOf(body))[0])!.points[1];
      const box = cad.getBoundingBox(made.gutter);
      expect([box.ymax - eave, box.ymin - eave]).toEqual([expect.closeTo(-GUTTER_DROP, 4), expect.closeTo(-GUTTER_DROP - 3, 4)]);
    }
  });

  it("measures how far the wall stands back, and stands on what is below", () => {
    const at = (body: ShapeHandle, over: Partial<GutterSettings> = {}) => {
      const made = hang(body, { pipes: "right", ...over });
      const front = made.pipes[made.bounds.findIndex(({ zmax }) => zmax > 0)];
      // The pipe just above the ground.
      const foot = cad.getBoundingBox(front), slice = cad.getBoundingBox(cad.common(front, box(400, 400, 0.5, foot.ymin)));
      return { ground: Number(foot.ymin.toFixed(4)), back: Number(slice.zmin.toFixed(4)), right: slice.xmax };
    };
    // The wall is at z = 28, and the pipe stands half a millimetre before it.
    expect(at(house("gable"))).toMatchObject({ ground: 0, back: 28.5 });
    expect(at(joined(box(80, 50, 40), roof("gable", 88, 64, 40)))).toMatchObject({ ground: 0, back: 25.5 });
    // A flat roof has its wall right under the edge.
    expect(at(box(80, 56, 40))).toMatchObject({ back: 28.5 });
    // On a base plate it stands on the plate, and before a plinth it stays before the plinth.
    expect(at(joined(house("gable"), box(120, 100, 2, -2)))).toMatchObject({ ground: 0, back: 28.5 });
    expect(at(joined(house("gable"), box(83, 59, 6)))).toMatchObject({ ground: 0, back: 30 });
    // Inside the overhang at the gable: on the wall, which ends at x = 40.
    expect(at(house("gable")).right).toBeLessThan(40);
  });

  it("leaves a pipe out where no wall is there, and still makes the gutter", () => {
    expect(hang(roof("gable", 88, 64, 40), { pipes: "both" })).toMatchObject({ runs: 2, missingPipes: 4, pipes: { length: 0 } });
    // A roof on one post in the middle: too far back for a pipe to reach at 45 degrees.
    expect(hang(joined(box(6, 6, 20), roof("gable", 88, 64, 20)), { pipes: "left" })).toMatchObject({ missingPipes: 2, pipes: { length: 0 } });
    // A gutter that hangs just above the ground.
    expect(hang(box(80, 56, 5), { pipes: "left" })).toMatchObject({ missingPipes: 1, pipes: { length: 0 } });
  });

  it("never runs a pipe through what stands in its way", () => {
    // A porch under the gutter at the right: the pipe stands on its roof. A tall annexe there leaves no room.
    expect(hang(joined(house("gable"), box(30, 20, 15, 0, 25, 38)), { pipes: "right" })).toMatchObject({ missingPipes: 0, pipes: { length: 2 } });
    const blocked = hang(joined(house("gable"), box(30, 20, 36, 0, 25, 38)), { pipes: "right" });
    expect(blocked.pipes.length + blocked.missingPipes).toBe(2);
    expect(blocked.missingPipes).toBe(1);
  });

  it("opens a hollow pipe into the gutter, from the rim to the ground", () => {
    const made = hang(box(80, 56, 40), { hollow: true, wall: 0.6, pipe: 3, pipes: "right" });
    const [foot] = made.bounds, bore = 0.9;
    const middle = { x: 0, z: 28.5 + 1.5 };
    // A flat roof: the foot stands right before the front wall, the head under the middle of the gutter.
    const slice = cad.getBoundingBox(cad.common(made.pipes[0], box(400, 400, 0.5)));
    middle.x = (slice.xmin + slice.xmax) / 2;
    const pin = (z: number, y: number, h: number) => cad.extrude(cad.makeFace(cad.makeWire([cad.makeCircleEdge(vec(middle.x, y, z), vec(0, 1, 0), bore - 0.05)])), 0, h, 0);
    expect(foot.ymin).toBeCloseTo(0, 4);
    expect(cad.getVolume(cad.common(made.pipes[0], pin(middle.z, 0, 5)))).toBeLessThan(1e-6);
    for (const part of [made.gutter, made.pipes[0]]) expect(cad.getVolume(cad.common(part, pin(28 + 3, 36, 4)))).toBeLessThan(1e-6);
  });

  it("holds the pipe to the wall with brackets when asked, as part of the pipe", () => {
    // Behind the pipe of a flat roof, in the half millimetre before the wall at z = 28.
    const between = (pipe: ShapeHandle) => cad.getVolume(cad.common(pipe, box(400, 0.4, 400, 0, 0, 28.2)));
    const heights = (pipe: ShapeHandle) => cad.getSubShapes(cad.common(pipe, box(400, 0.4, 400, 0, 0, 28.2)), "solid").length;
    for (const shape of ["round", "box"] as const) for (const hollow of [false, true]) {
      const over = { shape, hollow, wall: 0.6 }, tall = box(80, 56, 40);
      const [plain] = hang(tall, over).pipes, made = hang(tall, { ...over, brackets: true }), [held] = made.pipes;
      expect(between(plain)).toBeLessThan(1e-6);
      expect(heights(held)).toBe(2);
      // Against the wall and not in it, and one body with the pipe.
      expect(made.bounds[0].zmin).toBeCloseTo(28, 4);
      expect(cad.getSubShapes(held, "solid").length).toBe(1);
      if (!hollow) continue;
      const { xmin, xmax } = cad.getBoundingBox(cad.common(held, box(400, 400, 0.5)));
      const pin = cad.extrude(cad.makeFace(cad.makeWire([cad.makeCircleEdge(vec((xmin + xmax) / 2, 0, 30), vec(0, 1, 0), 0.85)])), 0, 25, 0);
      expect(cad.getVolume(cad.common(held, pin))).toBeLessThan(1e-6);
    }
    // One in the middle of a short pipe, none on a shorter one, and the pipe is there all the same.
    const counts = [40, 19, 13].map((height) => hang(box(80, 56, height), { brackets: true })).map(({ pipes, missingPipes }) => [missingPipes, pipes.length, heights(pipes[0])]);
    expect(counts).toEqual([[0, 1, 2], [0, 1, 1], [0, 1, 0]]);
  });

  it("takes every size the panel lets a person set, the widest pipe too", () => {
    const gable = house("gable");
    for (const shape of ["round", "box"] as const) for (const hollow of [false, true]) for (const width of [3, 7, 12]) {
      for (const wall of [0.4, width / 4]) {
        const { min, max } = gutterLimits(normalizeGutter({ width, wall, hollow })).pipe;
        for (const pipe of [min, max]) {
          // STEP round-trip at the limits' extremes; every size still builds, validates and fuses cleanly with the house.
          const stepCheck = (width === 3 && wall === 0.4 && pipe === min) || (width === 12 && pipe === max);
          expect(hang(gable, { shape, hollow, width, wall, pipe, brackets: hollow }, undefined, stepCheck)).toMatchObject({ missingPipes: 0, pipes: { length: 2 } });
        }
      }
    }
  });

  it("goes along the edges picked by hand, the high side of a shed roof too, and refuses others", () => {
    const shed = house("shed"), low = new Set(eaveEdgeIds(cad, shed, edgesOf(shed)));
    const high = hang(shed, { pipes: "none" }, (edges) => edges.filter(({ id, points }) => !low.has(id) && Math.abs(points[1] - points[13]) < 1e-6 && points[1] > 60 && points[2] === points[14]).slice(0, 1));
    expect(high.runs).toBe(1);
    const body = box(80, 56, 40);
    for (const wanted of [(points: number[]) => Math.abs(points[1] - points[13]) > 1, (points: number[]) => points[1] < 1 && points[13] < 1]) {
      expect(() => hang(body, {}, (edges) => edges.filter(({ points }) => wanted(points)).slice(0, 1))).toThrow(GUTTER_EDGE_MESSAGE);
    }
  });

  it("finds no eaves at a ridge, a window or the foot of a wall", () => {
    const body = cad.cut(house("gable"), box(14, 20, 16, 12, 0, 28));
    expect(eaveEdgeIds(cad, body, edgesOf(body))).toHaveLength(2);
    // A lean-to against a taller wall: only its low side, not where it meets the wall.
    const lean = joined(box(60, 20, 60, 0, 0, -20), cad.extrude(cad.makeFace(cad.makeWire([vec(-30, 0, -10), vec(-30, 30, -10), vec(-30, 20, 20), vec(-30, 0, 20)].map((from, i, ring) => cad.makeLineEdge(from, ring[(i + 1) % 4])))), 60, 0, 0));
    const found = edgesOf(lean).filter(({ id }) => eaveEdgeIds(cad, lean, edgesOf(lean)).includes(id));
    expect(found.map(({ points }) => Number(points[1].toFixed(3))).sort()).toEqual([20, 60, 60, 60, 60]);
  });

  it("shortens the loose ends of an arc along the arc", () => {
    const half = cad.cut(tower(), box(60, 30, 50, -1, 0, -15));
    const made = hang(half, { pipes: "none" }, (edges) => edges.filter(({ points }) => points[1] > 39 && points[13] > 39 && Math.abs(Math.hypot(points[6], points[8]) - 20) < 1e-6));
    const { inner } = gutterProfiles(made.settings);
    expect(inner.sides).toHaveLength(4);
    // Half a turn outside, and inside 1 mm less at either end, measured on the edge.
    const whole = mouldingSolid(cad, edgesOf(tower()).filter(({ points }) => points[1] > 39 && points[13] > 39), { profile: inner, otherFace: false, level: true });
    const part = mouldingSolid(cad, edgesOf(half).filter(({ points }) => points[1] > 39 && points[13] > 39 && Math.abs(Math.hypot(points[6], points[8]) - 20) < 1e-6), { profile: inner, otherFace: false, level: true, trim: 1 });
    expect(cad.getVolume(part.solid) / cad.getVolume(whole.solid)).toBeCloseTo((Math.PI * 20 - 2) / (2 * Math.PI * 20), 6);
  });

  it("never leaks a pipe handle when transforming a hollow pipe's bore throws", () => {
    const body = box(80, 56, 40);
    const edges = edgesOf(body), eaves = new Set(eaveEdgeIds(cad, body, edges));
    const picked = edges.filter(({ id }) => eaves.has(id));
    const live = new Set<ShapeHandle>();
    let transforms = 0;
    const tracked = new Proxy(cad, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        if (typeof value !== "function") return value;
        if (prop === "release") {
          return (handle: ShapeHandle) => {
            live.delete(handle);
            return target.release(handle);
          };
        }
        if (prop === "transform") {
          return (shape: ShapeHandle, matrix: number[]) => {
            transforms += 1;
            // Inside downpipe, transforms 1 & 2 move body/gutter into local space; transform 3 moves the bore back.
            if (transforms === 3) throw new Error("bore transform failed");
            const out = target.transform(shape, matrix);
            live.add(out);
            return out;
          };
        }
        return (...args: unknown[]) => value.apply(target, args);
      },
    });
    const made = gutterSolids(tracked, body, picked, normalizeGutter({ hollow: true, wall: 0.6, pipe: 3, pipes: "right" }));
    expect(made.missingPipes).toBe(1);
    expect(made.pipes).toHaveLength(0);
    // Every transform handle allocated during the failed downpipe was released (no unowned pipe leaked).
    expect(live.size).toBe(0);
    cad.release(made.gutter);
  });
});
