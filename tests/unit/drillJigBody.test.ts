import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_DRILL_JIG, normalizeDrillJig, planDrillJig, type DrillJigSettings, type JigPlan } from "@/lib/drillJig";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { faceWithSpotAt, spotWorkplane, type FacePlace, type ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * The drilling jig on workpieces as people make them (Discussion #3241): with chamfered and rounded edges, an upright or a
 * boss beside the holes, in a tray, on a pipe that ends in a flange. The jig is built here from its plan and laid on the
 * part: the two may not share any room, and every guide hole has to stand free over its spot.
 */
let kernel: ManifoldToplevel;
beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

/* Bodies stand on z = 0 here, as the kernel has them; in the editor's axes z is up as y. */
const box = (x: [number, number], y: [number, number], z: [number, number]) => kernel.Manifold.cube([x[1] - x[0], y[1] - y[0], z[1] - z[0]]).translate([x[0], y[0], z[0]]);
const post = (x: number, y: number, z: [number, number], low: number, high = low) => kernel.Manifold.cylinder(z[1] - z[0], low, high, 96).translate([x, y, z[0]]);
/** A block whose upper edges are bevelled by `by`. */
const bevelled = (w: number, d: number, h: number, by: number) => kernel.Manifold.hull([box([-w / 2, w / 2], [-d / 2, d / 2], [0, h - by]), box([-w / 2 + by, w / 2 - by], [-d / 2 + by, d / 2 - by], [0, h])]);

function trianglesOf(solid: Manifold) {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  return Float64Array.from(Array.from(triVerts).flatMap((index) => [vertProperties[index * numProp], vertProperties[index * numProp + 2], -vertProperties[index * numProp + 1]]));
}
type Spot = [number, number, number];
/** The face of a body at a point of it, both given with z up. */
function faceAt(solid: Manifold, [x, y, z]: Spot, [nx, ny, nz]: Spot = [0, 0, 1]): ThreadInsertFace {
  const read = readHolePatternFace(trianglesOf(solid), { x, y: z, z: -y }, { x: nx, y: nz, z: -ny });
  if (!read.ok) throw new Error(`no face: ${read.reason}`);
  return read.face;
}
/** Places on a flat face looking up, by their x and y; the face was picked at `from`. */
const at = (from: Spot, ...spots: [number, number][]): FacePlace[] => spots.map(([x, y]) => ({ u: x - from[0], v: -(y - from[1]) }));

/** The jig as a solid in the body's place, made from its plan alone. */
function solidOf(face: ThreadInsertFace, plan: JigPlan) {
  const { origin, xAxis, zAxis, normal } = spotWorkplane(face, plan.frame.at);
  const [cos, sin] = [Math.cos(plan.frame.turn), Math.sin(plan.frame.turn)];
  const mix = (p: typeof xAxis, s: number, q: typeof xAxis, t: number) => ({ x: p.x * s + q.x * t, y: p.y * s + q.y * t, z: p.z * s + q.z * t });
  const [a, b, y] = [mix(xAxis, cos, zAxis, sin), mix(xAxis, -sin, zAxis, cos), normal];
  const solids: Manifold[] = [];
  const holes: Manifold[] = [];
  for (const part of plan.parts) {
    if (part.kind === "text") continue;
    let made: Manifold;
    if (part.kind === "block") {
      const size: Spot = [part.a[1] - part.a[0], part.b[1] - part.b[0], part.y[1] - part.y[0]];
      made = kernel.Manifold.cube(size, true).rotate([0, 0, -(part.turn ?? 0)]).translate([(part.a[0] + part.a[1]) / 2, -(part.b[0] + part.b[1]) / 2, (part.y[0] + part.y[1]) / 2]);
    } else if (part.kind === "lying") {
      made = kernel.Manifold.cylinder(part.b[1] - part.b[0], part.radius, part.radius, 128).rotate([90, 0, 0]).translate([0, -part.b[0], part.y]);
    } else {
      made = kernel.Manifold.cylinder(part.y[1] - part.y[0], part.radius, part.radius, 128).translate([part.a, -part.b, part.y[0]]);
      if (part.around !== undefined) made = made.translate([0, 0, plan.round]).rotate([0, (part.around * 180) / Math.PI, 0]).translate([0, 0, -plan.round]);
    }
    (part.hole ? holes : solids).push(made);
  }
  const jig = kernel.Manifold.union(solids).subtract(kernel.Manifold.union(holes));
  // From the jig's frame (a, up the face, out) to the editor's axes, and from those to z up.
  const up = (v: typeof a): Spot => [v.x, -v.z, v.y];
  const [ca, cb, cy, o] = [up(a), up(b), up(y), up(origin)];
  return jig.transform([...ca, 0, -cb[0], -cb[1], -cb[2], 0, ...cy, 0, ...o, 1] as never);
}

const settings = (patch: Partial<DrillJigSettings> = {}) => normalizeDrillJig({ ...DEFAULT_DRILL_JIG, ...patch });
const words = { text: "M3  Ø 3.4", wide: 5 };
function plan(face: ThreadInsertFace, places: FacePlace[], patch: Partial<DrillJigSettings> = {}) {
  const planned = planDrillJig(face, places, settings(patch), words);
  if ("problem" in planned) throw new Error(planned.problem);
  return planned;
}
const problem = (face: ThreadInsertFace, places: FacePlace[], patch: Partial<DrillJigSettings> = {}) => {
  const planned = planDrillJig(face, places, settings(patch), words);
  return "problem" in planned ? planned.problem : null;
};
/** Laid on the part, the jig shares no room with it, is one piece, and a drill a little thinner than its guide goes through every one of them to the part. */
function expectFits(part: Manifold, face: ThreadInsertFace, places: FacePlace[], made: JigPlan, name = "") {
  const jig = solidOf(face, made);
  expect(jig.decompose().length, `${name}: pieces`).toBe(1);
  expect(part.intersect(jig).volume(), `${name}: in the part`).toBeLessThan(1);
  for (const place of places) {
    const { origin, normal } = spotWorkplane(face, place);
    const [o, n]: Spot[] = [[origin.x, -origin.z, origin.y], [normal.x, -normal.z, normal.y]];
    const axis = Math.acos(Math.max(-1, Math.min(1, n[2])));
    const round = Math.atan2(n[1], n[0]);
    const drill = kernel.Manifold.cylinder(60, 1.7, 1.7, 48).rotate([0, (axis * 180) / Math.PI, 0]).rotate([0, 0, (round * 180) / Math.PI]).translate(o);
    expect(jig.intersect(drill).volume(), `${name}: guide at ${place.u}, ${place.v}`).toBeLessThan(0.01);
  }
  return jig;
}

describe("a jig on a workpiece with worked edges", () => {
  it("stops against the sides below a chamfer, not at the edge of the smaller top face", () => {
    for (const [name, by] of [["sharp", 0], ["chamfer 3", 3], ["chamfer 7", 7]] as const) {
      const part = by ? bevelled(80, 50, 20, by) : box([-40, 40], [-25, 25], [0, 20]);
      const face = faceAt(part, [0, 0, 20]);
      const places = at([0, 0, 20], [-20, -10], [0, -10], [20, -10]);
      const made = plan(face, places, { stop: "two", sideAcross: "left", sideUp: "bottom" });
      expect(made.stop).toBe("two");
      const jig = expectFits(part, face, places, made, name);
      // Pushed a little against either stop it meets the part: there is no room between them.
      expect(part.intersect(jig.translate([0.2, 0, 0])).volume(), name).toBeGreaterThan(1);
      expect(part.intersect(jig.translate([0, 0.2, 0])).volume(), name).toBeGreaterThan(1);
    }
  });

  it("finds a bore and a disc past their chamfers", () => {
    const flange = post(0, 0, [0, 14], 40).subtract(post(0, 0, [-1, 15], 15)).subtract(post(0, 0, [12, 14.01], 15, 17));
    const ring = faceAt(flange, [28, 0, 14]);
    const places = at([28, 0, 14], [28, 0], [0, 28], [-28, 0], [0, -28]);
    const pin = plan(ring, places);
    expect(pin.stop).toBe("pin");
    const jig = expectFits(flange, ring, places, pin, "pin");
    expect(flange.intersect(jig.translate([0.4, 0, 0])).volume()).toBeGreaterThan(1);
    const disc = kernel.Manifold.hull([post(0, 0, [0, 9], 30), post(0, 0, [0, 10], 29)]);
    const top = faceAt(disc, [0, 0, 10]);
    const rim = plan(top, at([0, 0, 10], [-10, 0], [10, 0]));
    expect(rim.stop).toBe("rim");
    expectFits(disc, top, at([0, 0, 10], [-10, 0], [10, 0]), rim, "rim");
  });

  it("reaches no further down than the workpiece is thick, and no pin into a shallow recess", () => {
    const sheet = box([-40, 40], [-25, 25], [0, 3]);
    const made = plan(faceAt(sheet, [0, 0, 3]), at([0, 0, 3], [-10, 0], [10, 0]));
    expect(made.stopDepth).toBeCloseTo(2.8);
    expect(made.size.height).toBeCloseTo(12.8);
    const disc = post(0, 0, [0, 20], 40).subtract(post(0, 0, [16, 21], 12));
    const face = faceAt(disc, [25, 0, 20]);
    const places = at([25, 0, 20], [25, 0], [-25, 0]);
    expect(plan(face, places).stop).toBe("rim");
    const pin = plan(face, places, { stopDepth: 3 });
    expect([pin.stop, pin.stopDepth]).toEqual(["pin", 3]);
    expectFits(disc, face, places, pin, "recess");
  });
});

describe("a jig beside what stands up from the workpiece", () => {
  it("draws its plate back from an upright and stops against the free edges", () => {
    const bracket = kernel.Manifold.union([box([-40, 40], [-25, 25], [0, 8]), box([-40, -32], [-25, 25], [0, 60])]);
    const face = faceAt(bracket, [0, 0, 8]);
    const places = at([0, 0, 8], [-24, -12], [-24, 12]);
    const made = plan(face, places);
    expect(made.offered.sides).not.toContain("left");
    expectFits(bracket, face, places, made, "bracket");
    // Right at its foot no guide has room for a wall.
    expect(problem(face, at([0, 0, 8], [-29.5, 0]))).toBe("blocked");
  });

  it("leaves an opening for a boss between the holes and for the neck of a flange", () => {
    const plate = kernel.Manifold.union([box([-40, 40], [-25, 25], [0, 8]), post(0, 0, [0, 20], 6)]);
    const top = faceAt(plate, [-20, 0, 8]);
    const pair = at([-20, 0, 8], [-20, 0], [20, 0]);
    expectFits(plate, top, pair, plan(top, pair), "boss");
    const square = kernel.Manifold.union([box([-40, 40], [-25, 25], [0, 8]), box([-5, 5], [-4, 4], [0, 20])]);
    const flat = faceAt(square, [-20, 0, 8]);
    expectFits(square, flat, pair, plan(flat, pair), "block");
    const flange = kernel.Manifold.union([post(0, 0, [0, 10], 45), post(0, 0, [0, 40], 24)]).subtract(post(0, 0, [-1, 41], 18));
    const ring = faceAt(flange, [34, 0, 10]);
    const six = at([34, 0, 10], ...Array.from({ length: 6 }, (_, i): [number, number] => [34 * Math.cos((i * Math.PI) / 3), 34 * Math.sin((i * Math.PI) / 3)]));
    const made = plan(ring, six);
    expect(made.stop).toBe("rim");
    expectFits(flange, ring, six, made, "neck");
  });

  it("lies on the floor of a tray", () => {
    const tray = box([-50, 50], [-35, 35], [0, 30]).subtract(box([-46, 46], [-31, 31], [4, 31]));
    const face = faceAt(tray, [0, 0, 4]);
    const places = at([0, 0, 4], [-38, -23], [38, 23], [-38, 23], [38, -23]);
    const made = plan(face, places);
    expect(made.offered.stops).toEqual(["none"]);
    expectFits(tray, face, places, made, "tray");
  });

  it("screws down where there is material under it, not over a window", () => {
    const frame = box([-100, 100], [-60, 60], [0, 12]).subtract(box([-80, 80], [-40, 40], [-1, 13]));
    const face = faceAt(frame, [0, 50, 12]);
    const places = at([0, 50, 12], [-30, 50], [0, 50], [30, 50]);
    const made = plan(face, places, { stop: "none", border: 16, screws: true });
    const screws = made.parts.flatMap((part) => (part.kind === "round" && part.name === "screw" ? [part] : []));
    expect(screws).toHaveLength(2);
    for (const screw of screws) expect(Math.abs(50 - screw.b - 50)).toBeLessThan(10 - screw.radius);
  });
});

describe("what a jig finds its place by", () => {
  it("is two edges on anything that is not round outside, whatever holes it has", () => {
    const corners: [number, number][] = [[-42, -22], [42, -22], [-42, 22], [42, 22]];
    const plate = corners.reduce((body, [x, y]) => body.subtract(post(x, y, [-1, 13], 2.75)), box([-50, 50], [-30, 30], [0, 12]));
    const places = at([0, 0, 12], [-8, 0], [8, 0]);
    expect(plan(faceAt(plate, [0, 0, 12]), places).stop).toBe("two");
    const square = box([-30, 30], [-30, 30], [0, 12]).subtract(post(0, 0, [-1, 13], 12));
    const face = faceAt(square, [22, 0, 12]);
    const made = plan(face, at([22, 0, 12], [22, 22], [-22, -22]));
    expect([made.stop, made.offered.stops]).toEqual(["two", ["none", "one", "two", "pin"]]);
  });

  it("is one edge where the other is too far away", () => {
    const board = box([-700, 700], [-30, 30], [0, 18]);
    expect(plan(faceAt(board, [0, 0, 18]), at([0, 0, 18], [0, 0])).stop).toBe("one");
  });
});

describe("a jig on a round wall", () => {
  const side = (radius: number, z: number): [Spot, Spot] => {
    const turn = Math.PI / 96;
    const flat = radius * Math.cos(turn);
    return [[flat * Math.cos(turn), flat * Math.sin(turn), z], [Math.cos(turn), Math.sin(turn), 0]];
  };
  const quarter = (radius: number) => (Math.PI * radius) / 2;

  it("stops at the end of the pipe past its chamfer", () => {
    const pipe = kernel.Manifold.hull([post(0, 0, [1, 79], 20), post(0, 0, [0, 80], 19)]).subtract(post(0, 0, [-1, 81], 14));
    const wall = faceAt(pipe, ...side(20, 60));
    const row = [{ u: 0, v: 0 }, { u: 0, v: -15 }];
    const saddle = plan(wall, row);
    expect([saddle.form, saddle.stop, saddle.sides]).toEqual(["saddle", "one", ["top"]]);
    expectFits(pipe, wall, row, saddle, "saddle");
    const round = [0, 1, 2, 3].map((i) => ({ u: i * quarter(20), v: 5 }));
    const sleeve = plan(wall, round);
    expect([sleeve.form, sleeve.stop]).toEqual(["sleeve", "one"]);
    expectFits(pipe, wall, round, sleeve, "sleeve");
  });

  it("keeps clear of a flange the pipe stands on", () => {
    const part = kernel.Manifold.union([post(0, 0, [0, 8], 45), post(0, 0, [0, 70], 20)]);
    const wall = faceAt(part, ...side(20, 18));
    for (const [name, places] of [["saddle", [{ u: 0, v: 0 }]], ["sleeve", [0, 1, 2].map((i) => ({ u: (i * 2 * Math.PI * 20) / 3, v: 0 }))]] as const) {
      const made = plan(wall, [...places]);
      expect(made.sides).toEqual(["top"]);
      expectFits(part, wall, [...places], made, name);
    }
    // So close to the flange that the guide itself has no wall left.
    expect(problem(faceAt(part, ...side(20, 9.5)), [{ u: 0, v: 0 }])).toBe("blocked");
  });

  it("goes no further round than the wall does", () => {
    const corner = kernel.Manifold.hull([post(0, 0, [0, 60], 20), box([-60, -40], [-20, 20], [0, 60]), box([-60, 0], [-20, 0], [0, 60])]);
    const wall = faceAt(corner, [20 * Math.cos(Math.PI / 96) * Math.cos(Math.PI / 96 + Math.PI / 4), 20 * Math.cos(Math.PI / 96) * Math.sin(Math.PI / 96 + Math.PI / 4), 30], [Math.cos(Math.PI / 96 + Math.PI / 4), Math.sin(Math.PI / 96 + Math.PI / 4), 0]);
    const row = [{ u: 0, v: -10 }, { u: 0, v: 10 }];
    expectFits(corner, wall, row, plan(wall, row), "corner");
    expect(problem(wall, [{ u: -5, v: 0 }, { u: 5, v: 0 }])).toBe("blocked");
  });
});

describe("a spot moved on the same face", () => {
  it("gives the jig a body asked for afresh gives, as what stands beside it is only shifted", () => {
    const part = bevelled(80, 50, 20, 3).add(box([20, 30], [-10, 10], [19, 40]));
    const face = faceAt(part, [-20, 0, 20]);
    plan(face, [{ u: 0, v: 0 }]);
    const moved = faceWithSpotAt(face, { u: -7, v: 6 });
    expect("body" in moved && "body" in face && moved.body === face.body).toBe(true);
    const near = plan(moved, [{ u: 0, v: 0 }]);
    // A copy of the body is another body: nothing kept is used for it.
    const afresh = plan({ ...moved, body: Float64Array.from((face as { body: Float64Array }).body) } as ThreadInsertFace, [{ u: 0, v: 0 }]);
    const rounded = (made: JigPlan) => JSON.parse(JSON.stringify(made), (_key, value) => (typeof value === "number" ? Math.round(value * 100) / 100 + 0 : value));
    expect(rounded(near)).toEqual(rounded(afresh));
  });
});
