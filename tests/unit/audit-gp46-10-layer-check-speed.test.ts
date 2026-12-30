import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers, isThickConvexIsland } from "@/lib/layerCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ASSETS = new Map(toolbarShapeAssets.map((a) => [a.kind, a]));
const makeKind = (kind: string, id: string, extra: Partial<WorkplaneShape>): WorkplaneShape => {
  const asset = ASSETS.get(kind as WorkplaneShape["kind"]) ?? ASSETS.get("box")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, ...extra });
};

beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  await getManifoldRuntime();
}, 60_000);

describe("audit gp46-10: layerCheck thick convex island skip", () => {
  it("never skips any polygon whose exact Clipper2 opening leaves non-zero area across 240 seeded polygons", async () => {
    const runtime = await getManifoldRuntime();
    let skipped = 0;
    let kept = 0;
    for (let seed = 1; seed <= 240; seed += 1) {
      const rand = mulberry32(seed * 7919);
      const erode = [0.196, 0.392, 0.588, 0.98, 1.47][seed % 5];
      const kind = seed % 6;
      const rings: Array<Array<[number, number]>> = [];
      if (kind === 0) {
        // Rectangle (thin or thick)
        const w = rand() < 0.4 ? 0.5 + rand() * 2.5 : 4 + rand() * 20;
        const h = rand() < 0.4 ? 0.5 + rand() * 2.5 : 4 + rand() * 20;
        rings.push([[0, 0], [w, 0], [w, h], [0, h]]);
      } else if (kind === 1) {
        // Noisy ellipse (simulating float32 slice of sphere/cone/cylinder)
        const n = 24 + Math.floor(rand() * 48);
        const rx = 0.5 + rand() * 12;
        const ry = 0.5 + rand() * 12;
        const wobble = rand() < 0.5 ? 0.002 : 0.03;
        const ring: Array<[number, number]> = [];
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * Math.PI * 2;
          const r = 1 + (rand() - 0.5) * (wobble / Math.max(rx, ry));
          ring.push([Math.cos(a) * rx * r, Math.sin(a) * ry * r]);
        }
        rings.push(ring);
      } else if (kind === 2) {
        // Elliptical annulus (simulating torus / tube)
        const n = 32 + Math.floor(rand() * 32);
        const rx = 4 + rand() * 12;
        const ry = 4 + rand() * 12;
        const wall = 0.3 + rand() * 4.5;
        const irx = Math.max(0.4, rx - wall);
        const iry = Math.max(0.4, ry - wall);
        const outer: Array<[number, number]> = [];
        const inner: Array<[number, number]> = [];
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * Math.PI * 2;
          outer.push([Math.cos(a) * rx, Math.sin(a) * ry]);
        }
        for (let i = n - 1; i >= 0; i -= 1) {
          const a = (i / n) * Math.PI * 2;
          inner.push([Math.cos(a) * irx, Math.sin(a) * iry]);
        }
        rings.push(outer, inner);
      } else if (kind === 3) {
        // Sharp triangle / wedge (acute angles must not be skipped)
        const base = 3 + rand() * 10;
        const height = 3 + rand() * 12;
        rings.push([[0, 0], [base, 0], [base * (0.1 + rand() * 0.8), height]]);
      } else if (kind === 4) {
        // Non-convex L-shape (must never be skipped)
        const w = 6 + rand() * 8;
        const t = 0.4 + rand() * 3;
        rings.push([[0, 0], [w, 0], [w, t], [t, t], [t, w], [0, w]]);
      } else {
        // Regular n-gon (5..12 sides)
        const n = 5 + Math.floor(rand() * 8);
        const r = 1 + rand() * 10;
        const ring: Array<[number, number]> = [];
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * Math.PI * 2;
          ring.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        rings.push(ring);
      }

      const cs = new runtime.CrossSection(rings);
      try {
        const islands = cs.decompose();
        try {
          for (const island of islands) {
            const canSkip = isThickConvexIsland(island, island.bounds(), erode);
            if (canSkip) {
              skipped += 1;
              const eroded = island.offset(-erode, "Round", 2, 32);
              try {
                expect(eroded.isEmpty()).toBe(false);
                const grown = eroded.offset(erode + 0.02, "Miter", 2, 32);
                const thin = island.subtract(grown);
                try {
                  expect(thin.area()).toBe(0);
                } finally {
                  thin.delete();
                  grown.delete();
                }
              } finally {
                eroded.delete();
              }
            } else {
              kept += 1;
            }
          }
        } finally {
          for (const island of islands) island.delete();
        }
      } finally {
        cs.delete();
      }
    }
    expect(skipped).toBeGreaterThan(40);
    expect(kept).toBeGreaterThan(40);
  });

  it("still detects thin walls on a thin strip next to a thick box", async () => {
    const thickBox = makeKind("box", "b1", { width: 16, depth: 16, height: 8, size: 16, x: -12, z: 0 });
    const thinStrip = makeKind("box", "t1", { width: 0.45, depth: 12, height: 8, size: 12, x: 12, z: 0 });
    const res = await checkLayers([thickBox, thinStrip], { layerHeight: 0.5, minimumWall: 0.8 });
    expect(res.findings.some((f) => f.kind === "thinWall")).toBe(true);
  });
});
