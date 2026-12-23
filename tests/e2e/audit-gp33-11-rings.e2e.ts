import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

/*
 * Audit gp33-11: a ring is cut in two round its axis and along its own plane. The two halves of the first cut lie
 * nearly in one plane, and the corner where the cuts cross could come onto the far side's: the ring did not close and
 * Make exact gave nothing (15 of 44 rings), or a facet for every triangle.
 */
let cad: OcctKernel;
beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

/** The ring as an STL has it: three corners a triangle, in single precision. */
function ringSoup(major: number, minor: number, linearDeflection: number, angularDeflection: number) {
  const source = cad.makeTorus(major, minor);
  const mesh = cad.tessellate(source, { linearDeflection, angularDeflection });
  const soup = new Float32Array(mesh.indices.length * 3);
  for (let i = 0; i < mesh.indices.length; i += 1) for (let k = 0; k < 3; k += 1) soup[i * 3 + k] = mesh.positions[mesh.indices[i] * 3 + k];
  return { source, soup };
}

describe("audit gp33-11: Make exact on whole rings", () => {
  for (const [major, minor, linearDeflection, angularDeflection] of [[21.5, 2.5, 0.05, 0.3], [15, 1, 0.05, 0.3], [15, 1, 0.2, 0.7], [12, 4, 0.02, 0.2]]) {
    it(`rebuilds a ring of ${major}/${minor} mm meshed at ${linearDeflection}/${angularDeflection} as one torus`, () => {
      const { source, soup } = ringSoup(major, minor, linearDeflection, angularDeflection);
      const exact = exactSolidFromMesh(cad, soup, undefined, { freeNumbers: true });
      expect(exact).not.toBeNull();
      expect(exact!.report).toMatchObject({ torus: 1, facets: 0 });
      expect(exact!.report.faces).toBeLessThanOrEqual(6);
      expect(cad.isValid(exact!.solid)).toBe(true);
      expect(Math.abs(cad.getVolume(exact!.solid) / cad.getVolume(source) - 1)).toBeLessThan(0.001);
    }, 30_000);
  }

  it("leaves a ring that closed before as it was: its faces keep their numbers", () => {
    // Its corners lie on the far side's cut as well, and the kernel closed it all the same, in six faces.
    const exact = exactSolidFromMesh(cad, ringSoup(30, 10, 0.05, 0.3).soup, undefined, { freeNumbers: true });
    expect(exact!.report).toMatchObject({ torus: 1, facets: 0, faces: 6 });
  }, 30_000);
});
