import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { OcctKernel } from "occt-wasm";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp29-09: buildScope previously cloned every overlapping hole across all bodies in the scope
 * up front (`holeSpares`) and kept all spares alive until the entire scope finished, plus cloned
 * every plain primitive body before plain cutBodies. Lazily rebuilding cheap analytic primitives on
 * fallback and cloning/releasing non-primitive hole spares per remaining use count eliminates spare
 * clones on successful primitive-hole cuts and bounds peak live spares for disjoint multi-body scenes.
 */

const stats = vi.hoisted(() => ({
  cloneCalls: 0,
  liveClones: 0,
  peakLiveClones: 0,
}));

let rawKernel: OcctKernel | null = null;
let cutAllHook: ((callIndex: number, orig: () => unknown) => unknown) | null = null;
let cutAllCalls = 0;

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => rawKernel,
    dropOcctKernel: () => {},
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        rawKernel = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return {
          ...brep,
          clone: ((...args: Parameters<typeof brep.clone>) => {
            stats.cloneCalls += 1;
            const res = brep.clone(...args);
            if (res.ok && res.value && typeof (res.value as { delete?: () => void }).delete === "function") {
              stats.liveClones += 1;
              if (stats.liveClones > stats.peakLiveClones) stats.peakLiveClones = stats.liveClones;
              const obj = res.value as { delete: () => void };
              const origDel = obj.delete.bind(obj);
              let deleted = false;
              obj.delete = () => {
                if (!deleted) {
                  deleted = true;
                  stats.liveClones -= 1;
                }
                origDel();
              };
            }
            return res;
          }) as typeof brep.clone,
          cutAll: ((...args: Parameters<typeof brep.cutAll>) => {
            cutAllCalls += 1;
            const orig = () => brep.cutAll(...args);
            return cutAllHook ? cutAllHook(cutAllCalls, orig) : orig();
          }) as typeof brep.cutAll,
        };
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

const resetStats = () => Object.assign(stats, { cloneCalls: 0, liveClones: 0, peakLiveClones: 0 });

describe("Audit gp29-09: STEP hole spare cloning lifecycle", () => {
  it("avoids upfront cloning on successful plain-primitive body and primitive holes", async () => {
    const board = sceneShape({ id: "board", name: "Board", kind: "box", x: 0, z: 0, elevation: 0, width: 100, depth: 100, height: 6, size: 100 });
    const holes: WorkplaneShape[] = [];
    for (let ix = 0; ix < 8; ix++) {
      for (let iz = 0; iz < 8; iz++) {
        holes.push(sceneShape({
          id: `c-${ix}-${iz}`, name: `C${ix}_${iz}`, kind: "cylinder", hole: true,
          x: -35 + ix * 10, z: -35 + iz * 10, elevation: -1, width: 4, depth: 4, height: 8, size: 4,
        }));
      }
    }
    resetStats();
    const out = await exportShapesToStep([board, ...holes]);
    expect(out.exportedCount).toBe(1);
    expect(out.skipped).toEqual([]);
    expect(stats.cloneCalls).toBe(0);
    expect(stats.peakLiveClones).toBe(0);

    const back = await brep.importSTEP(out.blob);
    expect(back.ok).toBe(true);
    const vol = brep.measureVolume((back as { ok: true; value: ReturnType<typeof brep.box> }).value);
    expect(vol.ok).toBe(true);
    const expectedVol = 100 * 100 * 6 - 64 * Math.PI * 2 * 2 * 6;
    expect((vol as { ok: true; value: number }).value).toBeCloseTo(expectedVol, 0);
  }, 60000);

  it("releases disjoint non-primitive hole spares as soon as each body finishes instead of holding all upfront", async () => {
    const bodies: WorkplaneShape[] = [];
    const holes: WorkplaneShape[] = [];
    for (let b = 0; b < 12; b++) {
      const bx = (b % 4) * 40, bz = Math.floor(b / 4) * 40;
      bodies.push(sceneShape({ id: `b-${b}`, name: `B${b}`, kind: "box", x: bx, z: bz, elevation: 0, width: 30, depth: 30, height: 8, size: 30 }));
      for (let h = 0; h < 3; h++) {
        holes.push(sceneShape({
          id: `ph-${b}-${h}`, name: `PH${b}_${h}`, kind: "polygon", hole: true, sides: 6,
          x: bx - 8 + h * 8, z: bz, elevation: -1, width: 4, depth: 4, height: 10, size: 4,
        }));
      }
    }
    resetStats();
    const out = await exportShapesToStep([...bodies, ...holes]);
    expect(out.exportedCount).toBe(12);
    expect(out.skipped).toEqual([]);
    // Only the 3 holes of the active body are cloned at once (not all 36 upfront).
    expect(stats.peakLiveClones).toBeLessThanOrEqual(3);
    expect(stats.liveClones).toBe(0);
  }, 60000);

  it("rebuilds primitive spares lazily on plain-cut failure and preserves shared non-primitive spares across bodies", async () => {
    // 1. Primitive body + primitive hole with forced plain-cut failure -> checkedCut succeeds cleanly
    const primBody = sceneShape({ id: "pb", name: "PB", kind: "box", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, size: 20 });
    const primHole = sceneShape({ id: "ph", name: "PH", kind: "cylinder", hole: true, x: 0, z: 0, elevation: -2, width: 6, depth: 6, height: 14, size: 6 });
    cutAllCalls = 0;
    cutAllHook = () => ({ ok: false, error: new Error("simulated plain cut failure") });
    try {
      const out = await exportShapesToStep([primBody, primHole]);
      expect(out.exportedCount).toBe(1);
      expect(out.skipped).toEqual([]);
      const back = await brep.importSTEP(out.blob);
      expect(back.ok).toBe(true);
      const vol = brep.measureVolume((back as { ok: true; value: ReturnType<typeof brep.box> }).value);
      expect((vol as { ok: true; value: number }).value).toBeCloseTo(20 * 20 * 10 - Math.PI * 3 * 3 * 10, 0);
    } finally {
      cutAllHook = null;
    }

    // 2. Shared non-primitive hole across 2 bodies: body 1's plain cut fails (marks hole poisoned), body 2 uses fresh clone of shared spare
    const sharedHole = sceneShape({ id: "sh", name: "SH", kind: "polygon", hole: true, sides: 6, x: 0, z: 0, elevation: -1, width: 30, depth: 6, height: 10, size: 30 });
    const body1 = sceneShape({ id: "sb1", name: "SB1", kind: "box", x: -8, z: 0, elevation: 0, width: 10, depth: 12, height: 8, size: 12 });
    const body2 = sceneShape({ id: "sb2", name: "SB2", kind: "box", x: 8, z: 0, elevation: 0, width: 10, depth: 12, height: 8, size: 12 });
    resetStats();
    cutAllCalls = 0;
    cutAllHook = (n, orig) => (n === 1 ? { ok: false, error: new Error("body 1 plain fail") } : orig());
    try {
      const out = await exportShapesToStep([body1, body2, sharedHole]);
      expect(out.exportedCount).toBe(2);
      expect(out.skipped).toEqual([]);
      // 1 shared hole spare + 1 temp fresh clone for body 2 after body 1 poisoned the hole.
      expect(stats.cloneCalls).toBe(2);
      expect(stats.liveClones).toBe(0);
    } finally {
      cutAllHook = null;
    }
  }, 60000);
});
