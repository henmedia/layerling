import { expect } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, exact, stepBody } from "../exactBodyChecks";
import { eggFootprint, eggLoop, eggPlan, eggWholeOutline, type EggParts } from "@/lib/eggPlan";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";

export { cad, exact, stepBody };

/** The volume of the body's mesh: the kernel's own figure is a little off for ellipses read back, wide or not. */
export function meshVolume(body: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(body, { linearDeflection: 0.02, angularDeflection: 0.1 });
  let six = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    six += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return six / 6;
}

export const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
export const share = (body: ShapeHandle, volume: number) => Math.abs(meshVolume(body) / volume - 1);

/** A ball of these half axes turned from one arc, as the edge tool gets it. */
export const turnedBall = (rx: number, rz: number) => profileExtrusionSolid(cad, {
  kind: "revolution",
  height: 1,
  loops: [{ x: 0, z: -rz, segments: [
    { kind: "arc", x: 0, z: rz, cx: 0, cz: 0, rx, rz, start: -Math.PI / 2, end: Math.PI / 2 },
    { kind: "line", x: 0, z: -rz },
  ] }],
} as Parameters<typeof profileExtrusionSolid>[1]);

export const profileEdges = (profile: Parameters<typeof profileExtrusionSolid>[1], forStep: boolean) =>
  cad.getSubShapes(profileExtrusionSolid(cad, profile, { forStep }), "edge").map((edge) => cad.getBoundingBox(edge));

export async function verifyEggPoleStepRoundtrip(eggParts: EggParts) {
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
}
