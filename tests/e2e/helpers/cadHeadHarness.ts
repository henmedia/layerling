import { beforeAll, expect } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import { headSection } from "@/lib/headShape";

export let cad: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

export function head(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "test-head", name: "Head", kind: "head", x: 0, z: 0, elevation: 0, size: 150, width: 150, depth: 190, height: 230, rotation: 0, color: "#d9a066", headCrown: 0.45, headJaw: 0.72, headNeck: 0.62, headTop: 0, ...extra } as WorkplaneShape;
}

/** The volume of the turned section, pi times the integral of r^2 dy along its curves, by Simpson's rule, stretched to the depth. */
export function sectionVolume(source: WorkplaneShape) {
  const width = source.width ?? 150;
  const section = headSection(width, source.height, source.headCrown, source.headJaw, source.headNeck, source.headTop, source.headNeckStraight);
  let volume = 0;
  for (const { from, control, to } of section.curves) {
    const at = (s: number) => {
      const r = (1 - s) ** 2 * from.x + 2 * (1 - s) * s * control.x + s * s * to.x;
      const dy = 2 * (1 - s) * (control.z - from.z) + 2 * s * (to.z - control.z);
      return r * r * dy;
    };
    const steps = 2000;
    let sum = at(0) + at(1);
    for (let index = 1; index < steps; index += 1) sum += at(index / steps) * (index % 2 ? 4 : 2);
    volume += (Math.PI * sum) / (3 * steps);
  }
  // The neck's disc closes the bottom and carries no volume; a flat top closes the crown the same way.
  return volume * ((source.depth ?? width) / width);
}

export const HEAD_STYLES: Array<[string, Partial<WorkplaneShape>]> = [
  ["egg", {}],
  ["bell", { headJaw: 1, headNeck: 1 }],
  ["straight helmet", { headJaw: 0.9, headNeck: 0.85, headTop: 0.7, headCrown: 0.3 }],
  ["narrow neck", { headJaw: 0.4, headNeck: 0.25, headCrown: 0.6 }],
  ["straight neck", { headNeckStraight: true }],
  ["straight neck as wide as the jaw", { headNeck: 0.72, headNeckStraight: true }],
  ["straight neck wider than the jaw", { headNeck: 0.9, headNeckStraight: true }],
  ["straight tube", { headJaw: 1, headNeck: 1, headNeckStraight: true }],
];

const builtHeads = new Map<string, { solid: ReturnType<typeof profileExtrusionSolid>; expected: ReturnType<typeof cadProfileExpectation> }>();

export function headBody(source: WorkplaneShape) {
  const key = JSON.stringify(source);
  const cached = builtHeads.get(key);
  if (cached) return cached;
  const profile = cadModifierProfileForShape(source);
  expect(profile).not.toBeNull();
  const mesh = meshForShape(source);
  const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
  const part = { ...(profile as CadModifierProfilePart), expected };
  const local = profileExtrusionSolid(cad, part);
  const transform = part.transform;
  const solid = !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
  expect(cad.isSolid(solid)).toBe(true);
  expect(cad.isValid(solid)).toBe(true);
  const built = { solid, expected };
  builtHeads.set(key, built);
  return built;
}
