import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";

import type { WorkplaneShape } from "@/types/layerling";
import { cad, exact, stepBody } from "./exactBodyChecks";
import { eggHalvesSolid } from "@/lib/eggSolid";
import { eggFootprint, eggLoop, eggPlan, eggWholeOutline, type EggParts } from "@/lib/eggPlan";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { repairedPoleFacesBrep } from "@/lib/stepPoleFaces";
import { canonicalizeShape } from "@/lib/workplaneShapes";

// A round face that runs into a pole came back from a STEP file broken: of a flattened ball with a hole in its side
// only the hole was left, and a wide egg had its lower half open.

/** The volume of the body's mesh: the kernel's own figure is a little off for ellipses read back, wide or not. */
function meshVolume(body: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(body, { linearDeflection: 0.02, angularDeflection: 0.1 });
  let six = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    six += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return six / 6;
}

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
const share = (body: ShapeHandle, volume: number) => Math.abs(meshVolume(body) / volume - 1);

/** A ball of these half axes turned from one arc, as the edge tool gets it. */
const turnedBall = (rx: number, rz: number) => profileExtrusionSolid(cad, {
  kind: "revolution",
  height: 1,
  loops: [{ x: 0, z: -rz, segments: [
    { kind: "arc", x: 0, z: rz, cx: 0, cz: 0, rx, rz, start: -Math.PI / 2, end: Math.PI / 2 },
    { kind: "line", x: 0, z: -rz },
  ] }],
} as Parameters<typeof profileExtrusionSolid>[1]);

const profileEdges = (profile: Parameters<typeof profileExtrusionSolid>[1], forStep: boolean) =>
  cad.getSubShapes(profileExtrusionSolid(cad, profile, { forStep }), "edge").map((edge) => cad.getBoundingBox(edge));

describe("round faces with poles in a STEP file (audit gp34-66)", () => {
  it.each(["whole", "crack", "broken", "slip", "click", "screw", "hinge"] as EggParts[])("egg, %s: comes back whole", { timeout: 240000 }, async (eggParts) => {
    for (const [eggWidth, eggHeight] of [[45, 60], [57, 60], [90, 60], [120, 60]]) {
      const fields = { eggParts, eggWidth, eggHeight, eggWidest: 0.42 };
      const egg = canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: "egg", ...fields, ...eggFootprint(fields) } as WorkplaneShape);
      const own = eggParts === "whole" ? profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(eggPlan(fields)))], height: 1 }) : exact(egg);
      const back = await stepBody([egg]);
      const what = `${eggWidth} x ${eggHeight}`;
      expect(cad.isValid(back), what).toBe(true);
      expect(share(back, meshVolume(own)), what).toBeLessThan(0.002);
      expect(cad.getSubShapes(back, "solid").length, what).toBe(eggParts === "whole" || eggParts === "crack" ? 1 : 2);
    }
  });

  // A ball cut or filleted with the edge tool keeps its exact body in the design (cadBrep), and that goes into the file.
  it.each([[30, 30, 10], [30, 20, 10], [20, 20, 30], [50, 50, 2.5]])("edited ball of half axes %s, %s and %s with a hole beside its middle", { timeout: 240000 }, async (rx, ry, rz) => {
    const round = turnedBall(rx, rz);
    // Stretched one way it is no longer turned: the kernel makes a B-spline of it.
    const body = cad.cut(rx === ry ? round : cad.generalTransform(round, [1, 0, 0, 0, 0, ry / rx, 0, 0, 0, 0, 1, 0]), cad.translate(cad.makeCylinder(3, 200), 10, 5, -100));
    const box = cad.getBoundingBox(body);
    const [width, height, depth] = [box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin];
    const mesh = cad.tessellate(body, { linearDeflection: 0.05, angularDeflection: 0.2 });
    const middle = [(box.xmin + box.xmax) / 2, box.ymin, (box.zmin + box.zmax) / 2];
    const edited = canonicalizeShape({
      ...makeShapeFromAsset(asset("box"), { x: middle[0], z: middle[2], elevation: middle[1] }),
      id: "edited", kind: "mesh", hole: false, x: middle[0], z: middle[2], elevation: middle[1], width, depth, height, size: Math.max(width, depth),
      importedMesh: {
        positions: Array.from(mesh.indices, (index) => [0, 1, 2].map((axis) => mesh.positions[index * 3 + axis] - middle[axis])).flat(),
        baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: mesh.indices.length / 3, sourceFormat: "stl",
      },
      cadBrep: cad.toBREP(body),
    } as unknown as WorkplaneShape);
    const back = await stepBody([edited]);
    expect(cad.isValid(back)).toBe(true);
    expect(share(back, meshVolume(body))).toBeLessThan(0.002);
  });

  it("turns an arc for the file only: the body the edge tool gets keeps its edges in their order", () => {
    // The oval box's corners, a quarter of an oval slice, a wide egg's outline: each has the arc that is turned in a file.
    const first = (body: ShapeHandle) => { const box = cad.getBoundingBox(cad.getSubShapes(body, "edge")[0]); return [box.xmax - box.xmin, box.zmax - box.zmin].map((value) => Math.round(value)); };
    const quarter = { kind: "arc" as const, x: 20, z: 0, cx: 0, cz: 0, rx: 20, rz: 10, start: -Math.PI / 2, end: 0 };
    const loops = [{ x: 0, z: -10, segments: [quarter, { kind: "line" as const, x: 0, z: 0 }, { kind: "line" as const, x: 0, z: -10 }] }];
    type Profile = Parameters<typeof profileExtrusionSolid>[1];
    const slice = { kind: "extrusion", loops, height: 5 } as Profile;
    const bowl = { kind: "revolution", loops, height: 1 } as Profile;
    expect(profileEdges(slice, false)).toEqual(profileEdges(slice, true));
    // The bowl's rim is its first edge, as before; only the file's has the pole first.
    expect(first(profileExtrusionSolid(cad, bowl))).toEqual([40, 0]);
    expect(first(profileExtrusionSolid(cad, bowl, { forStep: true }))).not.toEqual([40, 0]);
  });

  it("puts right only a body that would come back broken, and leaves the body itself alone", { timeout: 240000 }, () => {
    const cutBeside = (ball: ShapeHandle) => cad.cut(ball, cad.translate(cad.makeCylinder(3, 200), 10, 5, -100));
    const edges = (body: ShapeHandle) => cad.getSubShapes(body, "edge").map((edge) => cad.getBoundingBox(edge));
    for (const [rx, rz] of [[30, 10], [20, 30]]) {
      const body = cutBeside(turnedBall(rx, rz));
      const before = edges(body);
      expect(share(cad.importStep(cad.exportStep(body)), meshVolume(body))).toBeGreaterThan(0.5);
      const text = repairedPoleFacesBrep(cad, body);
      expect(text).not.toBeNull();
      const repaired = cad.importStep(cad.exportStep(cad.fromBREP(text!)));
      expect(cad.isValid(repaired)).toBe(true);
      expect(share(repaired, meshVolume(body))).toBeLessThan(0.002);
      expect(edges(body)).toEqual(before);
    }
    // These come back whole and go out untouched: a round ball with the same hole, a tall ball, a box.
    for (const whole of [cutBeside(cad.makeSphere(20)), turnedBall(20, 30), cad.makeBox(10, 10, 10)]) expect(repairedPoleFacesBrep(cad, whole)).toBeNull();
  });

  /** The kernel, noting each call and what kind of body it got, or failing where `fail` says so. */
  const watched = (fail: (call: string) => string | null = () => null) => {
    const calls: string[] = [];
    const kernel = new Proxy(cad, {
      get(target, key) {
        const value = Reflect.get(target, key, target) as unknown;
        if (typeof value !== "function") return value;
        return (...values: unknown[]) => {
          const call = key === "exportStep" ? `exportStep ${target.getShapeType(values[0] as ShapeHandle)}` : String(key);
          calls.push(call);
          const error = fail(call);
          if (error) throw new Error(error);
          return (value as (...all: unknown[]) => unknown).apply(target, values);
        };
      },
    });
    return { kernel, calls };
  };
  const brokenBall = () => cad.cut(turnedBall(30, 10), cad.translate(cad.makeCylinder(3, 200), 10, 5, -100));

  it("asks a body that comes back whole about its one face with a pole only, and a plain ellipsoid nothing at all", () => {
    const boxes = Array.from({ length: 50 }, (_, index) => cad.translate(cad.makeBox(1, 1, 1), 100 + index * 2, 0, 0));
    const asked = watched();
    expect(repairedPoleFacesBrep(asked.kernel, cad.makeCompound([turnedBall(20, 30), ...boxes]))).toBeNull();
    expect(asked.calls.filter((call) => /exportStep|tessellate|getSurfaceArea/.test(call))).toEqual(["exportStep face"]);
    const plain = watched();
    expect(repairedPoleFacesBrep(plain.kernel, cad.makeEllipsoid(30, 20, 10))).toBeNull();
    expect(plain.calls.filter((call) => /exportStep|tessellate|checkpoint/.test(call))).toEqual([]);
  });

  it("repairs the broken solid alone: the one beside it keeps its planes", { timeout: 240000 }, () => {
    const pair = cad.makeCompound([brokenBall(), cad.translate(cad.makeBox(20, 20, 20), 40, -10, -10)]);
    const repaired = cad.getSubShapes(cad.fromBREP(repairedPoleFacesBrep(cad, pair)!), "solid");
    expect(repaired.length).toBe(2);
    expect(cad.getSubShapes(repaired[1], "face").map((face) => cad.surfaceType(face))).toEqual(Array(6).fill("plane"));
    // A single solid stays a single solid.
    expect(cad.getShapeType(cad.fromBREP(repairedPoleFacesBrep(cad, brokenBall())!))).toBe("solid");
  });

  it.each([60, 90, 120])("slipped egg halves %s x 60 as the edge tool keeps them come back whole", { timeout: 240000 }, (eggWidth) => {
    const halves = eggHalvesSolid(cad, { eggParts: "slip", eggWidth, eggHeight: 60, eggWidest: 0.42 });
    const back = cad.importStep(cad.exportStep(cad.fromBREP(repairedPoleFacesBrep(cad, halves)!)));
    expect(cad.isValid(back)).toBe(true);
    expect(cad.getSubShapes(back, "solid").length).toBe(2);
    expect(share(back, meshVolume(halves))).toBeLessThan(0.002);
  });

  it("goes on to the next repair when one fails, hands on a broken kernel, and lets every handle go", { timeout: 240000 }, () => {
    const ball = brokenBall();
    // Dividing the ball itself fails; as B-splines and divided it works.
    let splits = 0;
    const held = cad.shapeCount;
    const failing = watched((call) => (call === "split" && (splits += 1) === 1 ? "split: BOPAlgo failed" : null));
    expect(repairedPoleFacesBrep(failing.kernel, ball)).not.toBeNull();
    expect(splits).toBe(2);
    expect(cad.shapeCount).toBe(held);
    for (const step of ["surfaceType", "vertexPosition", "importStep", "split"]) {
      const broken = watched((call) => (call === step ? "memory access out of bounds" : null));
      expect(() => repairedPoleFacesBrep(broken.kernel, ball), step).toThrow("memory access out of bounds");
      expect(cad.shapeCount, step).toBe(held);
    }
  });

  // A sketch curve that reaches past the turning axis is cut off there; its face comes back counted anew from 0 to 1.
  it("leaves a turned curve that was cut off at the axis as it is, and repairs it with a hole in its side", { timeout: 120000 }, () => {
    const at = (x: number, y: number) => ({ x, y, z: 0 });
    const face = cad.makeFace(cad.makeWire([
      cad.makeBezierEdge([at(-4, -14), at(30, -20), at(30, 20), at(-4, 14)]),
      cad.makeLineEdge(at(-4, 14), at(-4, -14)),
    ]));
    const [half] = cad.getSubShapes(cad.common(face, cad.translate(cad.makeRectangle(60, 80), 0, -40, 0)), "face");
    const whole = cad.revolve(half, { point: at(0, 0), direction: { x: 0, y: 1, z: 0 } }, 2 * Math.PI);
    const back = (body: ShapeHandle) => cad.importStep(cad.exportStep(body));
    expect(share(back(whole), meshVolume(whole))).toBeLessThan(0.001);
    expect(repairedPoleFacesBrep(cad, whole)).toBeNull();
    const holed = cad.cut(whole, cad.translate(cad.makeCylinder(2, 100), 0, 3, -50));
    expect(share(back(holed), meshVolume(holed))).toBeGreaterThan(0.9);
    const repaired = back(cad.fromBREP(repairedPoleFacesBrep(cad, holed)!));
    expect(cad.isValid(repaired)).toBe(true);
    expect(share(repaired, meshVolume(holed))).toBeLessThan(0.002);
  });

  it("does not try to repair a solid of very many faces", { timeout: 120000 }, () => {
    const rows = Array.from({ length: 300 }, (_, index) => cad.translate(cad.makeBox(1, 1, 40), -100 + (index % 30) * 2, -40 + Math.floor(index / 30) * 2, 0));
    const plate = cad.cutAll(cad.translate(cad.makeBox(180, 100, 6), -110, -50, -3), rows);
    const large = watched();
    expect(repairedPoleFacesBrep(large.kernel, cad.fuse(plate, cad.translate(brokenBall(), 30, 0, 0)))).toBeNull();
    // Nothing would come of the answer, so its two round faces, above and below the plate, are not asked either.
    expect(large.calls.filter((call) => /exportStep|generalTransform|split|tessellate/.test(call))).toEqual([]);
  });

  it("leaves the body as it is once the export's time for it is used up", () => {
    const budget = { leftMs: 0 };
    const late = watched();
    expect(repairedPoleFacesBrep(late.kernel, brokenBall(), budget)).toBeNull();
    expect(late.calls).toEqual([]);
  });
});
