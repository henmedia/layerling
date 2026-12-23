import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

/*
 * Audit gp33-11: a cone that comes to a point, turned and moved, read back from an STL. The mesh's tip lies a few
 * nanometres above or below the fitted one; above, the kernel refused the cone and the body came out as 462 facets.
 */
let cad: OcctKernel;
beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

describe("audit gp33-11: Make exact on pointed cones anywhere in space", () => {
  it("rebuilds every one of twelve turned pointed cones with one cone and one flat face", () => {
    const found: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      const radius = 6 + i, height = 25 - i;
      const turned = cad.rotate(cad.makeCone(radius, 0, height), { point: { x: 0, y: 0, z: 0 }, direction: { x: 0.3 + i * 0.1, y: -0.4, z: 0.2 } }, 0.7 + i * 0.35);
      const source = cad.translate(turned, 23 - 3 * i, -21.5 + 5 * i, -13.5);
      const mesh = cad.tessellate(source, { linearDeflection: 0.05, angularDeflection: 0.3 });
      const soup = new Float32Array(mesh.indices.length * 3);
      for (let k = 0; k < mesh.indices.length; k += 1) for (let c = 0; c < 3; c += 1) soup[k * 3 + c] = mesh.positions[mesh.indices[k] * 3 + c];
      const exact = exactSolidFromMesh(cad, soup, undefined, { freeNumbers: true })!;
      const kinds = exact.report;
      found.push(`${kinds.cone} cone ${kinds.plane} plane ${kinds.facets} facets`);
      expect(cad.isValid(exact.solid)).toBe(true);
      expect(Math.abs(cad.getVolume(exact.solid) / cad.getVolume(source) - 1)).toBeLessThan(0.001);
    }
    expect(found).toEqual(Array.from({ length: 12 }, () => "1 cone 1 plane 0 facets"));
  }, 60_000);
});
