import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import {
  DEFAULT_DRILL_JIG,
  DRILL_JIG_LIMITS,
  drillBushing,
  drillJigWithSize,
  drillSizes,
  holesInFace,
  holeSizesInFace,
  jigBushingDiameter,
  jigGuideDiameter,
  jigLabelText,
  MAX_JIG_SIZE,
  normalizeDrillJig,
  planDrillJig,
  type DrillJigSettings,
  type JigPart,
  type JigPlan,
} from "@/lib/drillJig";
import { formatDrill } from "@/lib/drillJigShapes";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { FacePlace, ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * The drilling jig (Discussion #3241): which drill a screw takes, how the plate finds its place on a face, where its
 * guide holes are, and that nothing cut into it runs into them.
 */
type Vec = { x: number; y: number; z: number };
const up: Vec = { x: 0, y: 1, z: 0 };

beforeAll(async () => {
  setLanguage("en");
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function trianglesOf(geometry: THREE.BufferGeometry) {
  return Float64Array.from((geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position").array as Float32Array);
}
/** A plate 12 high, drawn from above, with round holes [x, z, radius] through it. */
function plate(outline: THREE.Shape, holes: [number, number, number][] = [], segments = 32) {
  for (const [x, z, radius] of holes) outline.holes.push(new THREE.Path().absarc(x, -z, radius, 0, Math.PI * 2, true));
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 12, bevelEnabled: false, curveSegments: segments });
  geometry.rotateX(-Math.PI / 2);
  return trianglesOf(geometry);
}
const rect = (w: number, d: number) => new THREE.Shape().moveTo(-w / 2, -d / 2).lineTo(w / 2, -d / 2).lineTo(w / 2, d / 2).lineTo(-w / 2, d / 2).closePath() as THREE.Shape;
const disc = (radius: number) => new THREE.Shape().absarc(0, 0, radius, 0, Math.PI * 2, false) as THREE.Shape;
function faceAt(triangles: Float64Array, point: Vec, normal: Vec = up): ThreadInsertFace {
  const read = readHolePatternFace(triangles, point, normal);
  if (!read.ok) throw new Error(`no face: ${read.reason}`);
  return read.face;
}
const wallOf = (radius: number, height: number, facets = 128) => faceAt(trianglesOf(new THREE.CylinderGeometry(radius, radius, height, facets)), { x: 0, y: 0, z: radius * Math.cos(Math.PI / facets) }, { x: 0, y: 0, z: 1 });

const set = (patch: Partial<DrillJigSettings> = {}) => normalizeDrillJig({ ...DEFAULT_DRILL_JIG, ...patch });
const words = { text: "M3  Ø 3.4", wide: 5 };
function planned(face: ThreadInsertFace, places: FacePlace[], patch: Partial<DrillJigSettings> = {}, label: typeof words | null = words): JigPlan {
  const plan = planDrillJig(face, places, set(patch), label);
  if ("problem" in plan) throw new Error(plan.problem);
  return plan;
}
const named = (plan: JigPlan, name: string) => plan.parts.filter((part) => part.name === name);
const rounds = (plan: JigPlan, name: string) => named(plan, name) as Extract<JigPart, { kind: "round" }>[];

describe("the drill for a screw", () => {
  it("is the hole it goes through, the core of its thread, its insert's hole or a pilot hole in wood", () => {
    const drill = (use: Parameters<typeof drillSizes>[0], name: string) => drillSizes(use).find((size) => size.name === name)?.drill;
    // ISO 273 medium, and the nominal diameter less the pitch.
    expect(["M2", "M3", "M4", "M5", "M6", "M8"].map((name) => drill("clear", name))).toEqual([2.4, 3.4, 4.5, 5.5, 6.6, 9]);
    expect(["M2", "M2.5", "M3", "M4", "M5", "M6", "M8"].map((name) => drill("tap", name))).toEqual([1.6, 2.05, 2.5, 3.3, 4.2, 5, 6.8]);
    // The free fits and tap drills of the inch charts, in mm: 0.177 in and 0.136 in for a #8-32.
    expect(drill("clear", "#8-32")).toBeCloseTo(0.177 * 25.4, 1);
    expect(drill("tap", "#8-32")).toBeCloseTo(0.136 * 25.4, 1);
    expect(drill("clear", "1/4-20")).toBeCloseTo(0.266 * 25.4, 1);
    expect(drill("insert", "M3")).toBe(4);
    expect(drill("wood", "4 mm")).toBe(2.5);
    expect(drillSizes("own")).toEqual([]);
    for (const { name, drill: tap } of drillSizes("tap")) expect(drill("clear", name), name).toBeGreaterThan(tap);
  });

  it("comes with the size, and one of its own is no longer that size's", () => {
    const m5 = drillJigWithSize(set(), "tap", "M5");
    expect([m5.use, m5.size, m5.drill]).toEqual(["tap", "M5", 4.2]);
    // Another use keeps the size where it has it, and takes M3 or its first where not.
    expect(drillJigWithSize(m5, "clear")).toMatchObject({ size: "M5", drill: 5.5 });
    expect(drillJigWithSize(m5, "wood")).toMatchObject({ size: "3 mm", drill: 2 });
    expect(normalizeDrillJig({ ...m5, drill: 4.3 })).toMatchObject({ use: "own", size: "", drill: 4.3 });
    expect(jigLabelText(m5, "4.2")).toBe("M5  Ø 4.2");
    expect(jigLabelText(set({ drill: 7 }), "7")).toBe("Ø 7");
  });

  it("goes through a guide with room round it, or through a bushing that is pressed in", () => {
    expect(jigGuideDiameter(set())).toBeCloseTo(3.6);
    expect(jigGuideDiameter(set({ play: 0.25 }))).toBeCloseTo(3.9);
    // DIN 179: up to 3.3 a bushing of 6, up to 4 one of 7.
    expect([3.3, 3.4, 4, 6, 15].map((drill) => drillBushing(drill)?.outside)).toEqual([6, 7, 7, 10, 22]);
    expect([16, 18, 22, 26, 30].map((drill) => drillBushing(drill)?.outside)).toEqual([26, 26, 30, 35, 42]);
    expect(drillBushing(31)).toBeNull();
    expect(jigGuideDiameter(set({ bushing: true }))).toBe(7);
    expect(jigGuideDiameter(set({ bushing: true, bushingDiameter: 8.1 }))).toBe(8.1);
    expect(jigBushingDiameter({ drill: 5, bushingDiameter: 2 })).toBe(6);
  });

  it("is told so that the right one is picked, in inches to a thousandth unless it is a fraction", () => {
    const metric = { units: "Metric (Default)", inchFormat: "fraction" } as const;
    const imperial = { units: "Imperial", inchFormat: "fraction" } as const;
    expect(formatDrill(3.4, metric)).toBe("3.4 mm");
    expect(formatDrill(2.05, metric)).toBe("2.05 mm");
    // The nearest 64th to 4.5 mm is 11/64, a drill of 4.37 the screw does not go through as meant.
    expect(formatDrill(4.5, imperial)).toBe("0.177 in");
    expect(formatDrill(1.98, imperial)).toBe("5/64 in");
    expect(formatDrill(1.98, { ...imperial, inchFormat: "decimal" })).toBe("0.078 in");
    // No drill is sold in studs.
    expect(formatDrill(3.4, { units: "Bricks" })).toBe("3.4 mm");
  });

  it("holds every setting within its limits, and garbage falls back", () => {
    for (const [field, { min, max }] of Object.entries(DRILL_JIG_LIMITS)) {
      expect(normalizeDrillJig({ [field]: -1000 })[field as "drill"]).toBe(min);
      expect(normalizeDrillJig({ [field]: 1000 })[field as "drill"]).toBe(max);
    }
    expect(normalizeDrillJig({})).toEqual(DEFAULT_DRILL_JIG);
    expect(normalizeDrillJig({ thickness: Number.NaN, stop: "glue", use: "laser", border: "8" } as never)).toEqual(DEFAULT_DRILL_JIG);
  });
});

describe("the holes a face has", () => {
  const board = () => faceAt(plate(rect(100, 60), [[-40, 0, 2.25], [0, 0, 2.25], [40, 0, 2.25], [0, 20, 4], [30, 14, 25 / 2]]), { x: -20, y: 12, z: 10 });

  it("are its round openings, by diameter, the most of a size first", () => {
    const sizes = holeSizesInFace(holesInFace(board()));
    expect(sizes.map((size) => [size.holes.length, Math.round(size.diameter * 10) / 10])).toEqual([[3, 4.5], [1, 8], [1, 25]]);
    // Counted from the picked spot, which lies 20 to the left and 10 below the middle.
    const us = sizes[0].holes.map((hole) => hole.at.u).sort((a, b) => a - b);
    us.forEach((u, index) => expect(u).toBeCloseTo([-20, 20, 60][index], 2));
    sizes[0].holes.forEach((hole) => expect(Math.abs(hole.at.v)).toBeCloseTo(10, 2));
  });

  it("are no window and no bore wider than a drill makes", () => {
    const shape = rect(100, 60);
    shape.holes.push(new THREE.Path().moveTo(-20, -5).lineTo(-20, 5).lineTo(-10, 5).lineTo(-10, -5).closePath() as THREE.Path);
    expect(holesInFace(faceAt(plate(shape, [[20, 0, 22]]), { x: -40, y: 12, z: 0 }))).toEqual([]);
  });
});

describe("the holes a round wall has", () => {
  const quarter = (radius: number, height: number) => {
    const outline = new THREE.Shape().moveTo(0, 0).lineTo(radius, 0).absarc(0, 0, radius, 0, Math.PI / 2, false).lineTo(0, 0) as THREE.Shape;
    return trianglesOf(new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false, curveSegments: 48 }));
  };
  it("are not the edge of a wall that does not close, though it is as wide as it is high", () => {
    const [radius, height] = [15, 15 * Math.SQRT2];
    const out = Math.SQRT1_2;
    const wall = faceAt(quarter(radius, height), { x: radius * out, y: radius * out, z: height / 2 }, { x: out, y: out, z: 0 });
    expect("round" in wall).toBe(true);
    expect(holesInFace(wall)).toEqual([]);
  });
});

describe("a jig on a flat face", () => {
  const board = (holes: [number, number, number][] = []) => faceAt(plate(rect(100, 60), holes), { x: 0, y: 12, z: 0 });
  const row = [{ u: -30, v: -20 }, { u: 0, v: -20 }, { u: 30, v: -20 }];

  it("guides every spot and stops against the two edges nearest to them", () => {
    const plan = planned(board(), row);
    expect(rounds(plan, "guide").map((hole) => [hole.a, hole.b])).toEqual(row.map(({ u, v }) => [u, v]));
    expect(rounds(plan, "guide").every((hole) => Math.abs(hole.radius - 1.8) < 1e-9 && hole.hole)).toBe(true);
    expect([plan.form, plan.stop, plan.sides.length, plan.turnOver]).toEqual(["plate", "two", 2, true]);
    expect(plan.offered.stops).toEqual(["none", "one", "two"]);
    // A guide hole goes through the plate and out of it on both sides.
    const T = DEFAULT_DRILL_JIG.thickness;
    for (const hole of rounds(plan, "guide")) expect(hole.y[0] < 0 && hole.y[1] > T).toBe(true);
    // The walls stand outside of the workpiece, 8 deep.
    for (const wall of named(plan, "stop") as Extract<JigPart, { kind: "block" }>[]) {
      expect(wall.y[0]).toBe(-8);
      const inside = wall.a[0] < 50 - 1e-6 && wall.a[1] > -50 + 1e-6 && wall.b[0] < 30 - 1e-6 && wall.b[1] > -30 + 1e-6;
      expect(inside, JSON.stringify(wall)).toBe(false);
    }
    expect(plan.size.height).toBe(T + 8);
  });

  it("takes the edge that is chosen, and lines only where no edge is wanted", () => {
    const one = planned(board(), row, { stop: "one", oneSide: "right" });
    expect([one.stop, one.sides]).toEqual(["one", ["right"]]);
    const two = planned(board(), row, { stop: "two", sideAcross: "right", sideUp: "top" });
    expect(two.sides).toEqual(["right", "top"]);
    const lines = planned(board(), row, { stop: "none" });
    expect([lines.sides, named(lines, "stop"), lines.turnOver, lines.size.height]).toEqual([[], [], false, DEFAULT_DRILL_JIG.thickness]);
    // 60 between the outermost holes, their radius and 8 of border on each side.
    expect(lines.size.width).toBeCloseTo(60 + 3.6 + 16, 1);
    expect(planned(board(), row, { stop: "none", border: 20 }).size.width).toBeCloseTo(60 + 3.6 + 40, 1);
    // A stop the face does not offer falls back to what it does.
    expect(planned(board(), row, { stop: "rim" }).stop).toBe("two");
  });

  it("keeps lettering, lines, screw holes and guide holes out of each other's way", () => {
    for (const patch of [{}, { stop: "none" }, { stop: "none", screws: true }, { stop: "one", screws: true, bushing: true }] as Partial<DrillJigSettings>[]) {
      const plan = planned(board(), row, patch);
      const holes = [...rounds(plan, "guide"), ...rounds(plan, "screw")];
      expect(rounds(plan, "screw")).toHaveLength(patch.screws ? 2 : 0);
      for (const [index, hole] of holes.entries()) {
        for (const other of holes.slice(index + 1)) expect(Math.hypot(hole.a - other.a, hole.b - other.b)).toBeGreaterThan(hole.radius + other.radius + 1);
      }
      const text = named(plan, "label")[0] as Extract<JigPart, { kind: "text" }>;
      expect(plan.noLabel, JSON.stringify(patch)).toBeUndefined();
      const [w, h] = text.turned ? [text.size, text.size * words.wide] : [text.size * words.wide, text.size];
      for (const hole of holes) {
        const away = Math.hypot(Math.max(0, Math.abs(hole.a - text.a) - w / 2), Math.max(0, Math.abs(hole.b - text.b) - h / 2));
        expect(away, JSON.stringify({ patch, hole, text })).toBeGreaterThan(hole.radius);
      }
    }
    expect(named(planned(board(), row, { label: false }, null), "label")).toEqual([]);
    expect(named(planned(board(), row, { marks: false }), "mark")).toEqual([]);
  });

  it("puts a pin into the round opening the holes lie about, never into a hole that is drilled", () => {
    const four = [0, 1, 2, 3].map((i): [number, number, number] => [30 * Math.cos(i * Math.PI / 2 + 0.4), 30 * Math.sin(i * Math.PI / 2 + 0.4), 3]);
    // Clicked right beside one of the small holes.
    const flange = faceAt(plate(disc(45), [[0, 0, 15], ...four]), { x: four[0][0] + 3.5, y: 12, z: four[0][1] });
    const small = holeSizesInFace(holesInFace(flange))[0];
    expect(small.holes).toHaveLength(4);
    const plan = planned(flange, small.holes.map((hole) => hole.at));
    expect(plan.stop).toBe("pin");
    expect(plan.offered.stops).toEqual(["none", "pin", "rim"]);
    const pin = rounds(plan, "pin")[0];
    expect(pin.radius).toBeCloseTo(15 - 0.1, 1);
    for (const guide of rounds(plan, "guide")) expect(Math.hypot(guide.a - pin.a, guide.b - pin.b)).toBeCloseTo(30, 1);
    // The bore itself drilled: there is nothing left to put a pin in but the small ones, and none lies about the middle.
    const bore = holesInFace(flange).find((hole) => hole.diameter > 20)!;
    expect(planned(flange, [bore.at, ...small.holes.map((hole) => hole.at)], { drill: 4, use: "own", stop: "rim" }).offered.stops).toEqual(["none", "rim"]);
  });

  it("goes round a disc with a rim", () => {
    const plan = planned(faceAt(plate(disc(30)), { x: 0, y: 12, z: 0 }), [{ u: 0, v: 0 }]);
    expect(plan.stop).toBe("rim");
    const [rim, bore] = [rounds(plan, "rim")[0], rounds(plan, "bore")[0]];
    expect(bore.radius).toBeCloseTo(30.1, 1);
    expect(rim.radius - bore.radius).toBeCloseTo(4, 3);
  });

  it("lies along the sides of a workpiece that is turned in its face", () => {
    const turned = new THREE.Shape(rect(100, 60).getPoints().map((p) => p.rotateAround(new THREE.Vector2(), 0.4)));
    const face = faceAt(plate(turned), { x: 0, y: 12, z: 0 });
    const plan = planned(face, [{ u: 0, v: 0 }], { stop: "two" });
    expect(Math.abs(Math.sin(2 * (Math.abs(plan.frame.turn) - 0.4)))).toBeLessThan(1e-3);
    expect(plan.sides).toHaveLength(2);
  });

  it("says why there is none", () => {
    const problem = (places: FacePlace[], patch: Partial<DrillJigSettings> = {}, face = board()) => {
      const plan = planDrillJig(face, places, set(patch), null);
      return "problem" in plan ? plan.problem : null;
    };
    expect(problem([])).toBe("noSpots");
    expect(problem([{ u: 0, v: 0 }, { u: 4.5, v: 0 }])).toBe("close");
    // 4.9 between them is enough for the drill, not for bushings of 7.
    expect([problem([{ u: 0, v: 0 }, { u: 5, v: 0 }]), problem([{ u: 0, v: 0 }, { u: 5, v: 0 }], { bushing: true })]).toEqual([null, "close"]);
    const long = faceAt(plate(rect(1500, 60)), { x: 0, y: 12, z: 0 });
    expect(problem([{ u: 0, v: 0 }], { stop: "one", oneSide: "left" }, long)).toBe("tooLarge");
    expect(problem([{ u: 0, v: 0 }], { stop: "none" }, long)).toBeNull();
    expect(MAX_JIG_SIZE).toBe(600);
  });
});

describe("a jig on a round wall", () => {
  it("is a saddle over holes along the wall and a sleeve where they go round it", () => {
    const wall = wallOf(20, 80);
    const saddle = planned(wall, [{ u: 0, v: -20 }, { u: 0, v: 0 }, { u: 0, v: 20 }]);
    expect([saddle.form, saddle.round]).toEqual(["saddle", expect.closeTo(20, 1)]);
    expect(rounds(saddle, "guide").map((hole) => Math.round(hole.b) + 0)).toEqual([20, 0, -20]);
    const quarter = (Math.PI * 2 * 20) / 4;
    const sleeve = planned(wall, [0, 1, 2, 3].map((i) => ({ u: i * quarter, v: 25 })));
    expect(sleeve.form).toBe("sleeve");
    const turns = rounds(sleeve, "guide").map((hole) => Math.round(((hole.around ?? 0) * 180) / Math.PI));
    expect(turns.map((turn) => ((turn % 360) + 360) % 360).sort((a, b) => a - b)).toEqual([0, 90, 180, 270]);
  });

  it("fits no bore and no rod thinner than the drill", () => {
    const thin = planDrillJig(wallOf(4, 40), [{ u: 0, v: 0 }], set({ drill: 9, use: "own" }), null);
    expect("problem" in thin && thin.problem).toBe("tooSteep");
    const tube = trianglesOf(new THREE.CylinderGeometry(20, 20, 40, 64, 1, true).scale(-1, 1, 1));
    const [sin, cos] = [Math.sin(Math.PI / 64), Math.cos(Math.PI / 64)];
    const read = readHolePatternFace(tube, { x: 20 * cos * sin, y: 0, z: 20 * cos * cos }, { x: -sin, y: 0, z: -cos });
    if (!read.ok) throw new Error(`no face: ${read.reason}`);
    const inside = planDrillJig(read.face, [{ u: 0, v: 0 }], set(), null);
    expect("problem" in inside && inside.problem).toBe("tooSteep");
  });
});
