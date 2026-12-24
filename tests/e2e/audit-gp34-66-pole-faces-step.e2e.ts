import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";

import type { WorkplaneShape } from "@/types/layerling";
import { cad, exact, stepBody } from "./exactBodyChecks";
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
  it.each(["whole", "slip", "click", "screw"] as EggParts[])("egg, %s: comes back whole", { timeout: 240000 }, async (eggParts) => {
    for (const [eggWidth, eggHeight] of [[45, 60], [57, 60], [90, 60], [120, 60]]) {
      const fields = { eggParts, eggWidth, eggHeight, eggWidest: 0.42 };
      const egg = canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: "egg", ...fields, ...eggFootprint(fields) } as WorkplaneShape);
      const own = eggParts === "whole" ? profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(eggPlan(fields)))], height: 1 }) : exact(egg);
      const back = await stepBody([egg]);
      const what = `${eggWidth} x ${eggHeight}`;
      expect(cad.isValid(back), what).toBe(true);
      expect(share(back, meshVolume(own)), what).toBeLessThan(0.002);
      expect(cad.getSubShapes(back, "solid").length, what).toBe(eggParts === "whole" ? 1 : 2);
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
});
