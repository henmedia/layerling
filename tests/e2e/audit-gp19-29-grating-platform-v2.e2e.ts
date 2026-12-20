import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { gratingPlatformNaturalSize, gratingPlatformSettings, type GratingPlatformFields } from "@/lib/gratingPlatform";
import { gratingPlatformTriangles } from "@/lib/gratingPlatformGeometry";
import { gratingPlatformCellCount, gratingPlatformSolid, GRATING_EXACT_MAX_CELLS } from "@/lib/modelPartSolid";

let rt: ManifoldToplevel;
let cad: OcctKernel;

beforeAll(async () => {
  rt = await manifoldModule();
  rt.setup();
  rememberManifoldRuntime(rt);
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
}, 60_000);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function signedVolume(positions: Float32Array) {
  let vol6 = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const x0 = positions[i], y0 = positions[i + 1], z0 = positions[i + 2];
    const x1 = positions[i + 3], y1 = positions[i + 4], z1 = positions[i + 5];
    const x2 = positions[i + 6], y2 = positions[i + 7], z2 = positions[i + 8];
    vol6 += x0 * (y1 * z2 - y2 * z1) + y0 * (z1 * x2 - z2 * x1) + z0 * (x1 * y2 - x2 * y1);
  }
  return Math.abs(vol6) / 6;
}

function solidOf(positions: Float32Array) {
  const count = positions.length / 3;
  const indices = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) indices[i] = i;
  const mesh = new rt.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices });
  mesh.merge();
  return rt.Manifold.ofMesh(mesh);
}

function seededCases(count: number) {
  const rng = mulberry32(20261219);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;
  const num = (min: number, max: number) => Math.round((min + rng() * (max - min)) * 100) / 100;
  const list: Array<GratingPlatformFields & { width: number; depth: number; height: number }> = [];
  const edgeCases: GratingPlatformFields[] = [
    {},
    { platformGrating: "open" },
    { platformGrating: "relief", platformReliefDepth: 0.02 },
    { platformGrating: "relief", platformReliefDepth: 1.0 },
    { platformGrating: "open", platformBarsAlong: "width", platformRailFront: false, platformRailBack: false, platformRailLeft: false, platformRailRight: false },
    { platformGrating: "open", platformFrame: 4 },
    { platformGrating: "open", platformRailHeight: 0.5, platformRailThickness: 2, platformToePlate: false, platformMidrail: false },
    { platformGrating: "open", platformWidth: 1, platformRailThickness: 2, platformOpening: "none" },
    { platformGrating: "open", platformLength: 3, platformFrame: 0.5, platformCrossSpacing: 1, platformCrossBar: 5 },
    { platformGrating: "open", platformFrame: 0.2, platformRailThickness: 0.6, platformToePlate: false, platformMidrail: true },
  ];
  for (const extra of edgeCases) {
    const s = gratingPlatformSettings(extra);
    list.push({ ...s, ...gratingPlatformNaturalSize(s) });
  }
  while (list.length < count) {
    const platformLength = num(3, 50);
    const platformWidth = num(3, 35);
    const platformThickness = num(0.3, 3);
    const platformFrame = rng() < 0.08 ? num(Math.max(platformLength, platformWidth) / 2, Math.max(platformLength, platformWidth) / 2 + 2) : num(0.15, Math.min(platformLength, platformWidth) * 0.4);
    const s = gratingPlatformSettings({
      platformLength,
      platformWidth,
      platformThickness,
      platformFrame,
      platformGrating: pick(["open", "relief"] as const),
      platformBarsAlong: pick(["length", "width"] as const),
      platformBar: num(0.15, 1.5),
      platformGap: num(0.5, 5),
      platformCrossBar: num(0.1, 1.2),
      platformCrossSpacing: num(1.5, 15),
      platformReliefDepth: rng() < 0.1 ? platformThickness + 0.5 : num(0.05, Math.max(0.06, platformThickness - 0.1)),
      platformRailFront: rng() > 0.25,
      platformRailBack: rng() > 0.25,
      platformRailLeft: rng() > 0.25,
      platformRailRight: rng() > 0.25,
      platformRailHeight: num(0.5, 15),
      platformRailThickness: rng() < 0.1 ? num(0.8, 3) : num(0.2, 0.9),
      platformPostSpacing: num(1, 20),
      platformMidrail: rng() > 0.4,
      platformToePlate: rng() > 0.4,
      platformToeHeight: num(0.1, 3),
      platformOpening: pick(["none", "front", "back", "left", "right"] as const),
      platformOpeningWidth: num(0.2, Math.max(1, platformLength * 0.6)),
      platformOpeningOffset: num(0, Math.max(1, platformLength * 0.6)),
    });
    const n = gratingPlatformNaturalSize(s);
    const stretch = rng() < 0.25;
    list.push({
      ...s,
      width: stretch ? n.width * num(0.7, 1.5) : n.width,
      depth: stretch ? n.depth * num(0.7, 1.5) : n.depth,
      height: stretch ? n.height * num(0.7, 1.5) : n.height,
    });
  }
  return list;
}

describe("audit gp19-29: platformV2 fast rectilinear deck and CrossSection railings", () => {
  it("matches legacy outline and volume within 0.1% across 50 seeded settings with valid exact solids", () => {
    const cases = seededCases(50);
    for (let i = 0; i < cases.length; i += 1) {
      const c = cases[i]!;
      const legTri = gratingPlatformTriangles(c);
      const v2Fields = { ...c, platformV2: true as const };
      const v2Tri = gratingPlatformTriangles(v2Fields);
      const legVol = signedVolume(legTri);
      const v2RawVol = signedVolume(v2Tri);
      const legSolid = solidOf(legTri);
      const v2Solid = solidOf(v2Tri);
      try {
        expect(v2Solid.status(), `case ${i} status`).toBe("NoError");
        const parts = v2Solid.decompose();
        expect(parts.length, `case ${i} solid count`).toBe(1);
        parts.forEach((p) => p.delete());
        expect(Math.abs(v2Solid.volume() - legVol) / Math.max(1e-9, legVol), `case ${i} vol`).toBeLessThan(0.001);
        expect(Math.abs(v2RawVol - legVol) / Math.max(1e-9, legVol), `case ${i} raw vol`).toBeLessThan(0.001);
        const legBox = legSolid.boundingBox();
        const v2Box = v2Solid.boundingBox();
        for (let k = 0; k < 3; k += 1) {
          expect(Math.abs(v2Box.min[k] - legBox.min[k]), `case ${i} min[${k}]`).toBeLessThan(1e-4);
          expect(Math.abs(v2Box.max[k] - legBox.max[k]), `case ${i} max[${k}]`).toBeLessThan(1e-4);
        }
      } finally {
        legSolid.delete();
        v2Solid.delete();
      }
      if (i < 12 && gratingPlatformCellCount(c) <= GRATING_EXACT_MAX_CELLS) {
        const mark = cad.checkpoint();
        try {
          const solid = gratingPlatformSolid(cad, v2Fields);
          expect(cad.isValid(solid), `case ${i} OCCT valid`).toBe(true);
          expect(Math.abs(cad.getVolume(solid) - legVol) / Math.max(1e-9, legVol), `case ${i} OCCT vol`).toBeLessThan(0.001);
        } finally {
          cad.releaseSince(mark);
        }
      }
    }
  });

  it("builds dense 200x200 and 500x500 open and relief v2 platforms watertight under 10 s", () => {
    const dense: GratingPlatformFields[] = [
      { platformLength: 200, platformWidth: 200, platformGrating: "open", platformBar: 0.5, platformGap: 1, platformCrossBar: 0.5, platformCrossSpacing: 1, platformPostSpacing: 1 },
      { platformLength: 200, platformWidth: 200, platformGrating: "relief", platformBar: 0.5, platformGap: 1, platformCrossBar: 0.5, platformCrossSpacing: 1, platformPostSpacing: 1 },
      { platformLength: 500, platformWidth: 500, platformGrating: "open", platformBar: 0.05, platformGap: 0.05, platformCrossBar: 0.05, platformCrossSpacing: 0.2, platformPostSpacing: 0.5 },
      { platformLength: 500, platformWidth: 500, platformGrating: "relief", platformBar: 0.05, platformGap: 0.05, platformCrossBar: 0.05, platformCrossSpacing: 0.2, platformPostSpacing: 0.5 },
    ];
    for (const extra of dense) {
      const s = gratingPlatformSettings({ ...extra, platformV2: true });
      const n = gratingPlatformNaturalSize(s);
      const t0 = performance.now();
      const tri = gratingPlatformTriangles({ ...s, ...n });
      const ms = performance.now() - t0;
      const solid = solidOf(tri);
      try {
        expect(solid.status()).toBe("NoError");
        const parts = solid.decompose();
        expect(parts.length).toBe(1);
        parts.forEach((p) => p.delete());
        expect(ms).toBeLessThan(10_000);
      } finally {
        solid.delete();
      }
    }
  });
});
