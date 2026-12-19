import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import {
  applySurfaceTexture,
  normalizeSurfaceTexture,
  surfaceTexturePositions,
  SURFACE_TEXTURE_PATTERNS,
  SURFACE_TEXTURE_PROFILES,
  SURFACE_TEXTURE_DIRECTIONS,
  SURFACE_TEXTURE_PROJECTIONS,
  SURFACE_TEXTURE_EVEN_PATTERNS,
  SURFACE_TEXTURE_FACE_NAMES,
  SURFACE_TEXTURE_BRICK_BONDS,
  SURFACE_TEXTURE_SIDING_BOARDS,
  SURFACE_TEXTURE_ROOF_TYPES,
  SURFACE_TEXTURE_TIMBER_BRACINGS,
  SURFACE_TEXTURE_BARK_TYPES,
  SURFACE_TEXTURE_WOOD_TYPES,
  SURFACE_TEXTURE_WOOD_CUTS,
  SURFACE_TEXTURE_CARBON_WEAVES,
  SURFACE_TEXTURE_CRACK_STYLES,
  SURFACE_TEXTURE_CRACK_STARTS,
  SURFACE_TEXTURE_TOPO_STYLES,
  SURFACE_TEXTURE_TILINGS,
  type SurfaceTexturePattern,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { SURFACE_TEXTURE_IMAGE_PRESETS } from "@/lib/surfaceTextureImages";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { surfaceTextOutline } from "@/lib/surfaceTextOutline";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFont } from "@/lib/textFonts";
import { curvedTextFootprint } from "@/lib/textGeometry";
import { waveTextPath } from "@/lib/textPath";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshForShape } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const randRange = (rng: () => number, min: number, max: number) => min + rng() * (max - min);

function soupVolume(positions: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
}

function soupArea(positions: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ux = positions[i + 3] - positions[i], uy = positions[i + 4] - positions[i + 1], uz = positions[i + 5] - positions[i + 2];
    const vx = positions[i + 6] - positions[i], vy = positions[i + 7] - positions[i + 1], vz = positions[i + 8] - positions[i + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    sum += 0.5 * Math.hypot(cx, cy, cz);
  }
  return sum;
}

function indexedToManifold(runtime: ManifoldToplevel, vertices: ArrayLike<number>, indices: ArrayLike<number>) {
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(vertices),
    triVerts: Uint32Array.from(indices),
  });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function soupToManifold(runtime: ManifoldToplevel, positions: ArrayLike<number>) {
  const count = Math.floor(positions.length / 3);
  const triVerts = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) triVerts[i] = i;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts, tolerance: 1e-5 });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function makeHollowCylinder(runtime: ManifoldToplevel, outerR: number, wall: number, height: number): Float64Array {
  const outer = runtime.Manifold.cylinder(height, outerR, outerR, 36, false);
  const inner = runtime.Manifold.cylinder(height - wall, outerR - wall, outerR - wall, 36, false).translate([0, 0, wall]);
  const cup = outer.subtract(inner).rotate([-90, 0, 0]);
  const mesh = cup.getMesh();
  const tris = mesh.triVerts.length / 3;
  const out = new Float64Array(tris * 9);
  for (let t = 0; t < tris; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const vi = mesh.triVerts[t * 3 + k] * mesh.numProp;
      out[t * 9 + k * 3] = mesh.vertProperties[vi];
      out[t * 9 + k * 3 + 1] = mesh.vertProperties[vi + 1];
      out[t * 9 + k * 3 + 2] = mesh.vertProperties[vi + 2];
    }
  }
  outer.delete();
  inner.delete();
  cup.delete();
  return out;
}

let runtime: ManifoldToplevel;

describe("Audit gp15-27: seeded surface texture and text manifold invariants", () => {
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
  });

  it("keeps every surface texture pattern a single closed manifold across body kinds", async () => {
    const rng = makeRng(20261219);
    const bodyKinds = ["box", "cylinder", "sphere", "roundedBox", "hollowCyl", "rotated"] as const;
    const faceMap: Record<string, { at: [number, number, number]; normal: [number, number, number] }> = {
      top: { at: [0.5, 1, 0.5], normal: [0, 1, 0] },
      bottom: { at: [0.5, 0, 0.5], normal: [0, -1, 0] },
      front: { at: [0.5, 0.5, 1], normal: [0, 0, 1] },
      back: { at: [0.5, 0.5, 0], normal: [0, 0, -1] },
      left: { at: [0, 0.5, 0.5], normal: [-1, 0, 0] },
      right: { at: [1, 0.5, 0.5], normal: [1, 0, 0] },
    };
    const textOutline = await surfaceTextOutline({ content: "AB", font: "Multilanguage", size: 8 });

    for (let i = 0; i < SURFACE_TEXTURE_PATTERNS.length; i += 1) {
      const pattern: SurfaceTexturePattern = SURFACE_TEXTURE_PATTERNS[i];
      const kind = bodyKinds[i % bodyKinds.length];
      let positions: Float64Array;
      if (kind === "box") {
        positions = surfaceTextureInput(canonicalizeShape({ id: "b", name: "Box", kind: "box", color: "#888888", x: 0, z: 0, width: 24, depth: 20, size: 24, height: 18, rotation: 0 }));
      } else if (kind === "cylinder") {
        positions = surfaceTextureInput(canonicalizeShape({ id: "c", name: "Cyl", kind: "cylinder", color: "#888888", x: 0, z: 0, width: 24, depth: 24, size: 24, height: 20, rotation: 0, segments: 36 }));
      } else if (kind === "sphere") {
        positions = surfaceTextureInput(canonicalizeShape({ id: "s", name: "Sph", kind: "sphere", color: "#888888", x: 0, z: 0, width: 26, depth: 26, size: 26, height: 26, rotation: 0 }));
      } else if (kind === "roundedBox") {
        positions = surfaceTextureInput(canonicalizeShape({ id: "rb", name: "RBox", kind: "roundedBox", color: "#888888", x: 0, z: 0, width: 24, depth: 20, size: 24, height: 18, rotation: 0, bevel: 2 }));
      } else if (kind === "hollowCyl") {
        positions = makeHollowCylinder(runtime, 14, 3, 20);
      } else {
        positions = surfaceTextureInput(canonicalizeShape({ id: "rot", name: "Rot", kind: "box", color: "#888888", x: 0, z: 0, width: 22, depth: 18, size: 22, height: 16, rotation: 35, rotationX: 15, rotationZ: -10 }));
      }

      const direction = pick(rng, SURFACE_TEXTURE_DIRECTIONS);
      const availProj = SURFACE_TEXTURE_EVEN_PATTERNS.includes(pattern)
        ? SURFACE_TEXTURE_PROJECTIONS
        : SURFACE_TEXTURE_PROJECTIONS.filter((p) => p !== "even");
      const raw: Partial<SurfaceTextureSettings> = {
        pattern,
        direction,
        depth: Math.round(randRange(rng, 0.3, 1.2) * 100) / 100,
        spacing: Math.round(randRange(rng, 4, 10) * 100) / 100,
        width: Math.round(randRange(rng, 0.3, 0.85) * 100) / 100,
        angle: Math.round(randRange(rng, -60, 60)),
        seed: Math.floor(randRange(rng, 1, 999)),
        profile: pick(rng, SURFACE_TEXTURE_PROFILES),
        projection: pick(rng, availProj),
        detail: "coarse",
        faces: rng() < 0.3 ? [faceMap[pick(rng, SURFACE_TEXTURE_FACE_NAMES)]] : [],
      };
      if (pattern === "bricks") raw.brickBond = pick(rng, SURFACE_TEXTURE_BRICK_BONDS);
      if (pattern === "siding") raw.sidingBoards = pick(rng, SURFACE_TEXTURE_SIDING_BOARDS);
      if (pattern === "roof") raw.roofType = pick(rng, SURFACE_TEXTURE_ROOF_TYPES);
      if (pattern === "timber") raw.timberBracing = pick(rng, SURFACE_TEXTURE_TIMBER_BRACINGS);
      if (pattern === "carbon") raw.carbonWeave = pick(rng, SURFACE_TEXTURE_CARBON_WEAVES);
      if (pattern === "bark") raw.barkType = pick(rng, SURFACE_TEXTURE_BARK_TYPES);
      if (pattern === "wood") {
        raw.woodType = pick(rng, SURFACE_TEXTURE_WOOD_TYPES);
        raw.woodCut = pick(rng, SURFACE_TEXTURE_WOOD_CUTS);
      }
      if (pattern === "topographic") raw.topoStyle = pick(rng, SURFACE_TEXTURE_TOPO_STYLES);
      if (pattern === "cracks") {
        raw.crackStyle = pick(rng, SURFACE_TEXTURE_CRACK_STYLES);
        raw.crackStart = pick(rng, SURFACE_TEXTURE_CRACK_STARTS);
        raw.crackCount = 3;
      }
      if (pattern === "image") {
        raw.image = pick(rng, SURFACE_TEXTURE_IMAGE_PRESETS);
        raw.imageTiling = pick(rng, SURFACE_TEXTURE_TILINGS);
      }
      if (pattern === "text") {
        raw.textContent = "AB";
        raw.textFont = "Multilanguage";
        raw.textSize = 8;
        raw.textOutline = textOutline;
      }

      const settings = normalizeSurfaceTexture(raw);
      const t0 = performance.now();
      const result = applySurfaceTexture(positions, settings, { maxTriangles: 100_000 });
      const elapsed = performance.now() - t0;

      expect(elapsed, `${pattern} on ${kind} took ${elapsed}ms`).toBeLessThan(10_000);
      expect(surfaceMeshReport(result.indices, result.vertices.length / 3), `${pattern} on ${kind}`).toEqual({
        shells: 1,
        openEdges: 0,
        nonManifoldEdges: 0,
      });

      const manifold = indexedToManifold(runtime, result.vertices, result.indices);
      try {
        expect(manifold.status(), `${pattern} on ${kind}`).toBe("NoError");
        const components = manifold.decompose();
        expect(components.length, `${pattern} on ${kind}`).toBe(1);
        components.forEach((c) => c.delete());
      } finally {
        manifold.delete();
      }

      if (kind !== "sphere" || settings.direction !== "outward") {
        const baseVol = soupVolume(positions);
        const baseArea = soupArea(positions);
        const outVol = soupVolume(surfaceTexturePositions(result));
        expect(Math.abs(outVol - baseVol), `${pattern} on ${kind}`).toBeLessThanOrEqual(settings.depth * baseArea * 1.05 + 1e-2);
      }

      if (i % 5 === 0) {
        const again = applySurfaceTexture(positions, settings, { maxTriangles: 100_000 });
        expect(again.vertices.length).toBe(result.vertices.length);
        expect(again.indices.length).toBe(result.indices.length);
      }
    }
  });

  it("keeps seeded text shapes (built-in, custom font, curved, wave, fill, curved-face) manifold", async () => {
    registerCustomFont({
      id: "custom:0123456789abcdef",
      name: "AuditCustom",
      data: textFont("Serif").data as unknown as FontData,
    }, true);

    try {
      const rng = makeRng(20261220);
      const fonts = ["Multilanguage", "Sans", "Serif", "Script", "Monospace", "Rounded", "Stencil", "custom:0123456789abcdef"];
      const strokes = [undefined, { mode: "outside" as const, width: 0.6 }, { mode: "center" as const, width: 0.6 }, { mode: "wider" as const, width: 0.8 }];

      for (let i = 0; i < 16; i += 1) {
        const font = fonts[i % fonts.length];
        const textCurved = i % 2 === 0;
        const useWave = textCurved && i % 4 === 0;
        const base: WorkplaneShape = canonicalizeShape({
          id: `t-${i}`,
          name: "Text",
          kind: "text",
          color: "#ff0000",
          x: 0,
          z: 0,
          size: 40,
          width: 40,
          depth: 20,
          height: Math.round(randRange(rng, 0.5, 6) * 10) / 10,
          rotation: 0,
          text: pick(rng, ["HI", "TEST", "Grüße", "A B", "012"]),
          font,
          textSize: Math.round(randRange(rng, 2.5, 12) * 10) / 10,
          textCurved,
          textRadius: Math.round(randRange(rng, 10, 50)),
          textInward: textCurved && rng() < 0.4,
          textFlipped: textCurved && rng() < 0.3,
          textFullCircle: textCurved && !useWave && rng() < 0.25,
          textPath: useWave ? waveTextPath(40, 8) : undefined,
          textStroke: pick(rng, strokes),
          textSilhouette: rng() < 0.25,
          textPlate: !textCurved && rng() < 0.2,
        });
        const shape = textCurved ? canonicalizeShape({ ...base, ...curvedTextFootprint(base) }) : base;
        const t0 = performance.now();
        const mesh = meshForShape(shape);
        expect(performance.now() - t0).toBeLessThan(10_000);
        expect(mesh.faces.length).toBeGreaterThan(0);

        const flat = new Float64Array(mesh.faces.length * 9);
        for (let f = 0; f < mesh.faces.length; f += 1) {
          const [a, b, c] = mesh.faces[f];
          flat.set(mesh.vertices[a], f * 9);
          flat.set(mesh.vertices[b], f * 9 + 3);
          flat.set(mesh.vertices[c], f * 9 + 6);
        }
        const manifold = soupToManifold(runtime, flat);
        try {
          expect(manifold.status()).toBe("NoError");
          expect(manifold.volume()).toBeGreaterThan(0);
        } finally {
          manifold.delete();
        }
      }

      // Raised and sunk text on a curved cylinder face
      const cyl = surfaceTextureInput(canonicalizeShape({
        id: "cyl", name: "Cyl", kind: "cylinder", color: "#888888", x: 0, z: 0,
        width: 28, depth: 28, size: 28, height: 24, rotation: 0, segments: 36,
      }));
      const outline = await surfaceTextOutline({ content: "OK", font: "custom:0123456789abcdef", size: 8 });
      for (const direction of ["outward", "inward"] as const) {
        const res = applySurfaceTexture(cyl, normalizeSurfaceTexture({
          pattern: "text",
          direction,
          depth: 0.6,
          textContent: "OK",
          textFont: "custom:0123456789abcdef",
          textSize: 8,
          textOutline: outline,
          detail: "coarse",
        }), { maxTriangles: 100_000 });
        const manifold = indexedToManifold(runtime, res.vertices, res.indices);
        try {
          expect(manifold.status()).toBe("NoError");
          const comps = manifold.decompose();
          expect(comps.length).toBe(1);
          comps.forEach((c) => c.delete());
        } finally {
          manifold.delete();
        }
      }

      // Hollow cylinder (outerR=16, wall=1.5, h=24): grooves 2.5 & sunk text 2.5 warn tooDeep; depth 0.8 fits cleanly.
      const hollowCyl = makeHollowCylinder(runtime, 16, 1.5, 24);
      const groovesDeep = applySurfaceTexture(hollowCyl, normalizeSurfaceTexture({
        pattern: "grooves", direction: "inward", depth: 2.5, spacing: 5, detail: "coarse",
      }), { maxTriangles: 100_000 });
      expect(groovesDeep.stats.tooDeep).toBe(true);

      const textDeep = applySurfaceTexture(hollowCyl, normalizeSurfaceTexture({
        pattern: "text", direction: "inward", depth: 2.5, textContent: "OK",
        textFont: "custom:0123456789abcdef", textSize: 8, textOutline: outline, detail: "coarse",
      }), { maxTriangles: 100_000 });
      expect(textDeep.stats.text?.placed).toBe(true);
      expect(textDeep.stats.tooDeep).toBe(true);

      const groovesFit = applySurfaceTexture(hollowCyl, normalizeSurfaceTexture({
        pattern: "grooves", direction: "inward", depth: 0.8, spacing: 5, detail: "coarse",
      }), { maxTriangles: 100_000 });
      expect(groovesFit.stats.tooDeep).toBe(false);
      const fitManifold = indexedToManifold(runtime, groovesFit.vertices, groovesFit.indices);
      try {
        expect(fitManifold.status()).toBe("NoError");
        expect(fitManifold.volume()).toBeGreaterThan(0);
      } finally {
        fitManifold.delete();
      }
    } finally {
      resetCustomFontsForTests();
    }
  });
});
