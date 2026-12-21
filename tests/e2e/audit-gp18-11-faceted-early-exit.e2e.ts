import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import type { OcctKernel } from "occt-wasm";
import { exactSolidFromMesh, EXACT_MESH_FREEFORM_MESSAGE, EXACT_MESH_TIME_MESSAGE } from "@/lib/cadMeshExact";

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

/** Watertight perturbed torus with 5,712 triangles (42 x 68 x 2). */
function noisyTorus(radius = 20, tube = 6, radialSegs = 42, tubularSegs = 68, amp = 0.25, seed = 42) {
  const geo = new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const idx = geo.getIndex()!;
  // Perturb by welded vertex position so seam vertices move identically (stays watertight).
  const rng = mulberry32(seed);
  const jitter = new Map<string, [number, number, number]>();
  const positions = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let d = jitter.get(key);
    if (!d) {
      d = [(rng() - 0.5) * 2 * amp, (rng() - 0.5) * 2 * amp, (rng() - 0.5) * 2 * amp];
      jitter.set(key, d);
    }
    positions[i * 3] = x + d[0];
    positions[i * 3 + 1] = y + d[1];
    positions[i * 3 + 2] = z + d[2];
  }
  const indices = Uint32Array.from(idx.array as ArrayLike<number>);
  geo.dispose();
  return { positions, indices };
}

/** Disjoint large box + small noisy torus: box dominates area (doubtful < 50%), torus dominates triangle/region count (> 4000). */
function boxPlusNoisyTorus() {
  const torus = noisyTorus(4, 1.2, 46, 76, 0.12, 99); // ~6,992 tris
  const boxGeo = new THREE.BoxGeometry(120, 120, 120);
  const bPos = boxGeo.getAttribute("position") as THREE.BufferAttribute;
  const bIdx = boxGeo.getIndex()!;
  const positions = new Float32Array((bPos.count + torus.positions.length / 3) * 3);
  for (let i = 0; i < bPos.count; i += 1) {
    positions[i * 3] = bPos.getX(i);
    positions[i * 3 + 1] = bPos.getY(i);
    positions[i * 3 + 2] = bPos.getZ(i);
  }
  const offset = bPos.count;
  for (let i = 0; i < torus.positions.length; i += 3) {
    positions[offset * 3 + i] = torus.positions[i] + 100;
    positions[offset * 3 + i + 1] = torus.positions[i + 1];
    positions[offset * 3 + i + 2] = torus.positions[i + 2];
  }
  const indices = new Uint32Array(bIdx.count + torus.indices.length);
  for (let i = 0; i < bIdx.count; i += 1) indices[i] = bIdx.getX(i);
  for (let i = 0; i < torus.indices.length; i += 1) indices[bIdx.count + i] = torus.indices[i] + offset;
  boxGeo.dispose();
  return { positions, indices };
}

describe("audit gp18-11: early FACETED_MESH_TRIANGLES check before attempt 0", () => {
  it("returns null quickly for a watertight noisy torus (>4000 tris) with refuseFreeform: false", () => {
    const { positions, indices } = noisyTorus();
    const debug: string[] = [];
    const t0 = performance.now();
    const res = exactSolidFromMesh(cad, positions, indices, {
      refuseFreeform: false,
      budgetMs: 8000,
      debug: (m) => debug.push(m),
    });
    const ms = performance.now() - t0;
    expect(res).toBeNull();
    expect(ms, `noisy torus took ${Math.round(ms)} ms`).toBeLessThan(5000);
    expect(debug.some((m) => m.includes("not built"))).toBe(true);
  });

  it("refuses a box + noisy torus mix (>4000 tris, low area-doubtful) before buildSolid with an existing message", () => {
    const { positions, indices } = boxPlusNoisyTorus();
    const debug: string[] = [];
    const t0 = performance.now();
    let caught: Error | null = null;
    try {
      exactSolidFromMesh(cad, positions, indices, {
        refuseFreeform: true,
        budgetMs: 8000,
        debug: (m) => debug.push(m),
      });
    } catch (error) {
      caught = error as Error;
    }
    const ms = performance.now() - t0;
    expect(caught).not.toBeNull();
    expect(
      caught!.message.includes(EXACT_MESH_FREEFORM_MESSAGE) || caught!.message.includes(EXACT_MESH_TIME_MESSAGE),
      `unexpected message: ${caught!.message}`,
    ).toBe(true);
    expect(ms, `box + noisy torus took ${Math.round(ms)} ms`).toBeLessThan(5000);
    expect(debug.some((m) => m.includes("not built"))).toBe(true);
  });
});
