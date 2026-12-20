import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

let cad: OcctKernel;
beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomRotationMatrix(rng: () => number): number[] {
  const u1 = rng(), u2 = rng() * Math.PI * 2, u3 = rng() * Math.PI * 2;
  const s1 = Math.sqrt(1 - u1), s2 = Math.sqrt(u1);
  const qx = s1 * Math.sin(u2), qy = s1 * Math.cos(u2), qz = s2 * Math.sin(u3), qw = s2 * Math.cos(u3);
  return [
    1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw),
    2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw),
    2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy),
  ];
}

function rotatePositions(pos: ArrayLike<number>, mat: number[]): Float64Array {
  const out = new Float64Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    out[i] = mat[0] * x + mat[1] * y + mat[2] * z;
    out[i + 1] = mat[3] * x + mat[4] * y + mat[5] * z;
    out[i + 2] = mat[6] * x + mat[7] * y + mat[8] * z;
  }
  return out;
}

const FINE = { linearDeflection: 0.015, angularDeflection: 0.12 };

describe("Audit gp18-03: circular arc midpoint stays on walked arc when corner overshoots chain midpoint", () => {
  it("rebuilds rotated fused spheres where a solved corner overshoots the chain midpoint", () => {
    const mark = cad.checkpoint();
    const source = cad.fuse(cad.makeSphere(10), cad.translate(cad.makeSphere(8), 11, 0, 0));
    const expectedVol = cad.getVolume(source);
    const mesh = cad.tessellate(source, FINE);

    const rng = mulberry32(101);
    const mats: number[][] = [];
    for (let r = 0; r <= 4; r += 1) mats.push(randomRotationMatrix(rng));

    // rot#1 already worked before; rot#4 wrapped chain 22 by 346.8° the wrong way and returned null.
    for (const idx of [1, 4]) {
      const pos = rotatePositions(mesh.positions, mats[idx]);
      const exact = exactSolidFromMesh(cad, pos, mesh.indices, { budgetMs: 8000, refuseFreeform: true });
      expect(exact, `fusedSpheres rot#${idx}`).not.toBeNull();
      expect(cad.isSolid(exact!.solid)).toBe(true);
      expect(cad.isValid(exact!.solid)).toBe(true);
      expect(exact!.report.sphere).toBe(2);
      expect(exact!.report.facets).toBe(0);
      expect(Math.abs(cad.getVolume(exact!.solid) / expectedVol - 1)).toBeLessThan(0.002);
    }
    cad.releaseSince(mark);
  });

  it("rebuilds rotated sphere with bore where a solved corner overshoots the chain midpoint", () => {
    const mark = cad.checkpoint();
    const source = cad.cut(cad.makeSphere(12), cad.translate(cad.makeCylinder(4, 30), 0, 0, -15));
    const expectedVol = cad.getVolume(source);
    const mesh = cad.tessellate(source, FINE);

    const rng = mulberry32(2026);
    const mats: number[][] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
    for (let r = 1; r <= 4; r += 1) mats.push(randomRotationMatrix(rng));

    // rot#0 already worked before; rot#2 and rot#4 wrapped a sphere/cylinder intersection arc the wrong way.
    for (const idx of [0, 2, 4]) {
      const pos = rotatePositions(mesh.positions, mats[idx]);
      const exact = exactSolidFromMesh(cad, pos, mesh.indices, { budgetMs: 8000, refuseFreeform: true });
      expect(exact, `sphereWithBore rot#${idx}`).not.toBeNull();
      expect(cad.isSolid(exact!.solid)).toBe(true);
      expect(cad.isValid(exact!.solid)).toBe(true);
      expect(exact!.report.sphere).toBe(1);
      expect(exact!.report.cylinder).toBe(1);
      expect(exact!.report.facets).toBe(0);
      expect(Math.abs(cad.getVolume(exact!.solid) / expectedVol - 1)).toBeLessThan(0.002);
    }
    cad.releaseSince(mark);
  });
});
