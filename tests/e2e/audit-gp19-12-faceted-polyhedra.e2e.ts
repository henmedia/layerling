import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let cad: OcctKernel;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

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

/** Watertight W x D x H block whose top and bottom are N x N random heightfields. */
function heightfieldBlock(w: number, d: number, h: number, n: number, amp: number, seed: number) {
  const rng = mulberry32(seed);
  const stride = n + 1;
  const topStart = 0;
  const botStart = stride * stride;
  const positions = new Float32Array(2 * stride * stride * 3);
  const setV = (idx: number, x: number, y: number, z: number) => {
    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;
  };
  for (let iy = 0; iy <= n; iy += 1) {
    for (let ix = 0; ix <= n; ix += 1) {
      const x = (ix / n - 0.5) * w;
      const y = (iy / n - 0.5) * d;
      const interior = ix > 0 && ix < n && iy > 0 && iy < n;
      const dzTop = interior ? (rng() - 0.5) * 2 * amp : 0;
      const dzBot = interior ? (rng() - 0.5) * 2 * amp : 0;
      setV(topStart + iy * stride + ix, x, y, h / 2 + dzTop);
      setV(botStart + iy * stride + ix, x, y, -h / 2 + dzBot);
    }
  }
  const indices: number[] = [];
  const pushTri = (a: number, b: number, c: number) => {
    indices.push(a, b, c);
  };
  for (let iy = 0; iy < n; iy += 1) {
    for (let ix = 0; ix < n; ix += 1) {
      const a = topStart + iy * stride + ix;
      pushTri(a, a + 1, a + stride + 1);
      pushTri(a, a + stride + 1, a + stride);
    }
  }
  for (let iy = 0; iy < n; iy += 1) {
    for (let ix = 0; ix < n; ix += 1) {
      const a = botStart + iy * stride + ix;
      pushTri(a, a + stride + 1, a + 1);
      pushTri(a, a + stride, a + stride + 1);
    }
  }
  for (let ix = 0; ix < n; ix += 1) {
    const t0 = topStart + ix, t1 = t0 + 1, b0 = botStart + ix, b1 = b0 + 1;
    pushTri(b0, b1, t1);
    pushTri(b0, t1, t0);
    const t2 = topStart + n * stride + ix, t3 = t2 + 1, b2 = botStart + n * stride + ix, b3 = b2 + 1;
    pushTri(b2, t3, b3);
    pushTri(b2, t2, t3);
  }
  for (let iy = 0; iy < n; iy += 1) {
    const t0 = topStart + iy * stride, t1 = t0 + stride, b0 = botStart + iy * stride, b1 = b0 + stride;
    pushTri(b0, t1, b1);
    pushTri(b0, t0, t1);
    const t2 = topStart + iy * stride + n, t3 = t2 + stride, b2 = botStart + iy * stride + n, b3 = b2 + stride;
    pushTri(b2, b3, t3);
    pushTri(b2, t3, t2);
  }
  return { positions, indices: new Uint32Array(indices) };
}

function meshVolume(positions: Float32Array, indices: Uint32Array): number {
  let v = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    v += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(v);
}

describe("audit gp19-12: polyhedral meshes >4000 tris are not falsely refused as free-form", () => {
  it("builds a 60x60x200 block with 34x34 planar heightfield caps (4,896 tris) within budget", () => {
    const { positions, indices } = heightfieldBlock(60, 60, 200, 34, 2, 11);
    expect(indices.length / 3).toBe(4896);
    const expectedVol = meshVolume(positions, indices);
    const res = exactSolidFromMesh(cad, positions, indices, {
      budgetMs: 90_000,
      refuseFreeform: true,
      maxTriangles: 200_000,
    });
    expect(res).not.toBeNull();
    expect(cad.isSolid(res!.solid)).toBe(true);
    expect(cad.isValid(res!.solid)).toBe(true);
    expect(res!.report.faces).toBeGreaterThan(4000);
    expect(Math.abs(cad.getVolume(res!.solid) / expectedVol - 1)).toBeLessThan(0.001);
  });

  it("builds a 60x60x200 block with 32x32 planar heightfield caps (4,352 tris) within budget", () => {
    const { positions, indices } = heightfieldBlock(60, 60, 200, 32, 1, 5);
    expect(indices.length / 3).toBe(4352);
    const expectedVol = meshVolume(positions, indices);
    const res = exactSolidFromMesh(cad, positions, indices, {
      budgetMs: 90_000,
      refuseFreeform: true,
      maxTriangles: 200_000,
    });
    expect(res).not.toBeNull();
    expect(cad.isSolid(res!.solid)).toBe(true);
    expect(cad.isValid(res!.solid)).toBe(true);
    expect(res!.report.faces).toBeGreaterThan(3500);
    expect(Math.abs(cad.getVolume(res!.solid) / expectedVol - 1)).toBeLessThan(0.001);
  });
});
