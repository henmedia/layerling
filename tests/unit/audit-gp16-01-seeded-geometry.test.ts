import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  cookieCutterFillets,
  cookieCutterProfiles,
  normalizeCookieCutterOptions,
  type CookieCutterOptions,
} from "@/lib/cookieCutter";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import {
  articulateSolid,
  normalizeFlexiOptions,
  type FlexiOptions,
} from "@/lib/flexiJoints";
import {
  normalizeHolePattern,
  type HoleArrangement,
  type HoleForm,
  type HoleType,
} from "@/lib/holePattern";
import { holePatternShapes, readHolePatternFace, type HolePatternFace } from "@/lib/holePatternShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import {
  drawingPicture,
  normalizeToolInsertSettings,
  pocketOutline,
  pocketRingPoints,
  pocketSketchProfile,
  toolField,
  toolInsertChamfer,
  toolInsertPlan,
  type ToolInsertSettings,
} from "@/lib/toolInsert";
import { pocketBevelPositions } from "@/lib/toolInsertBevel";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

// The work itself takes a few seconds, and longer beside other tests.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: () => number, items: readonly T[]): T => items[Math.floor(rng() * items.length)];
const randNum = (rng: () => number, min: number, max: number) => Math.round((min + rng() * (max - min)) * 100) / 100;
const randInt = (rng: () => number, min: number, max: number) => Math.floor(min + rng() * (max - min + 1));

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUndefined) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function shapeToManifold(runtime: ManifoldToplevel, shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  const vertProperties = new Float32Array(mesh.vertices.length * 3);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    vertProperties[i * 3] = mesh.vertices[i][0];
    vertProperties[i * 3 + 1] = mesh.vertices[i][1];
    vertProperties[i * 3 + 2] = mesh.vertices[i][2];
  }
  const triVerts = new Uint32Array(mesh.faces.length * 3);
  for (let i = 0; i < mesh.faces.length; i += 1) {
    triVerts[i * 3] = mesh.faces[i][0];
    triVerts[i * 3 + 1] = mesh.faces[i][1];
    triVerts[i * 3 + 2] = mesh.faces[i][2];
  }
  const m = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  m.merge();
  return new runtime.Manifold(m);
}

async function roundtripShapes(projectId: string, shapes: WorkplaneShape[]) {
  const canonicals = shapes.map((s) => canonicalizeShape(s));
  const bytes = await exportLylProject({
    projectId,
    projectName: projectId,
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_000_000,
    shapes: canonicals,
    history: [editorHistoryEntry(canonicals, [])],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  const reopened = await importLylProject(bytes);
  expect(isDeepStrictEqual(stripUndefined(reopened.shapes), stripUndefined(canonicals))).toBe(true);
}

describe("Audit gp16-01: seeded geometry laws (holePattern, flexiJoints, cookieCutter, toolInsert)", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("apps/web/public") + path.sep).href);
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("flexiJoints: never splits link 0 into disconnected pieces when joint 1 is near the body start", () => {
    const cases: Array<{ length: number; width: number; height: number; opts: Partial<FlexiOptions> }> = [
      // Shrunk reproducer from gp16-01 seeded fuzz (seed 19 / seed 76 / minimal start)
      { length: 60, width: 20, height: 8, opts: { clearance: 0.4, swing: 30, joints: 1, start: 5 } },
      { length: 108.52, width: 15.23, height: 8.49, opts: { clearance: 0.4, swing: 30, axis: "z" } },
      { length: 119.06, width: 26.61, height: 12.89, opts: { clearance: 0.61, swing: 22.6, joints: 1, start: 6.56 } },
    ];
    for (const c of cases) {
      const solid = runtime.Manifold.cube([c.length, c.height, c.width], true).translate([0, c.height / 2, 0]);
      try {
        const res = articulateSolid(runtime, solid, normalizeFlexiOptions(c.opts));
        if ("error" in res) {
          expect(res.error.code).toBe("tooShort");
        } else {
          try {
            res.links.forEach((link) => {
              expect(link.status()).toBe("NoError");
              expect(link.volume()).toBeGreaterThan(0);
              const pieces = link.decompose();
              const count = pieces.length;
              pieces.forEach((p) => p.delete());
              expect(count).toBe(1);
            });
          } finally {
            res.links.forEach((l) => l.delete());
          }
        }
      } finally {
        solid.delete();
      }
    }

    // Borderline sound case: neck still joins the wings at start 8.75, so knuckle must stay at 6.0.
    const bar24 = runtime.Manifold.cube([60, 8, 24], true).translate([0, 4, 0]);
    try {
      const sound = articulateSolid(runtime, bar24, normalizeFlexiOptions({ joints: 1, start: 8.75 }));
      expect("error" in sound).toBe(false);
      if (!("error" in sound)) {
        try {
          expect(sound.plans[0].knuckle).toBe(6);
          for (const link of sound.links) {
            const pieces = link.decompose();
            const count = pieces.length;
            pieces.forEach((p) => p.delete());
            expect(count).toBe(1);
          }
        } finally {
          sound.links.forEach((l) => l.delete());
        }
      }

      // Unavoidable link-0 split at start 4 on a 24 mm wide bar must refuse with tooShort (not tooThin).
      const refused = articulateSolid(runtime, bar24, normalizeFlexiOptions({ joints: 1, start: 4 }));
      expect("error" in refused).toBe(true);
      if ("error" in refused) {
        expect(refused.error.code).toBe("tooShort");
      }
    } finally {
      bar24.delete();
    }
  });

  it("flexiJoints: small seeded suite (25 cases) obeys manifold, single-piece, gap, and idempotence laws", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const rng = makeRng(seed * 2654435761 + 31);
      const length = randNum(rng, 35, 130);
      const width = randNum(rng, 12, 35);
      const height = randNum(rng, 4, 18);
      const bend = pick(rng, ["side", "fold"] as const);
      const raw: Partial<Record<keyof FlexiOptions, unknown>> = {
        axis: pick(rng, [undefined, "x", "z"] as const),
        bend,
        joints: rng() < 0.7 ? randInt(rng, 1, 5) : undefined,
        clearance: randNum(rng, 0.2, 0.9),
        swing: bend === "fold" ? randNum(rng, 10, 80) : randNum(rng, 10, 55),
        start: rng() < 0.3 ? randNum(rng, 5, 15) : undefined,
      };
      const n1 = normalizeFlexiOptions(raw);
      expect(normalizeFlexiOptions(n1)).toEqual(n1);

      const solid = runtime.Manifold.cube([length, height, width], true).translate([0, height / 2, 0]);
      const origVol = solid.volume();
      try {
        const res = articulateSolid(runtime, solid, n1);
        if (!("error" in res)) {
          try {
            let totalVol = 0;
            for (const link of res.links) {
              expect(link.status()).toBe("NoError");
              expect(link.volume()).toBeGreaterThan(0);
              totalVol += link.volume();
              const pieces = link.decompose();
              const count = pieces.length;
              pieces.forEach((p) => p.delete());
              expect(count).toBe(1);
            }
            expect(totalVol).toBeLessThan(origVol);
            for (let i = 0; i + 1 < res.links.length; i += 1) {
              expect(res.links[i].minGap(res.links[i + 1], 2)).toBeGreaterThan(0);
            }
          } finally {
            res.links.forEach((l) => l.delete());
          }
        }
      } finally {
        solid.delete();
      }
    }
  }, 30_000);

  it("holePattern: small seeded suite (20 cases) obeys manifold, bounds, determinism, and save/open laws", async () => {
    const boxAsset = toolbarShapeAssets.find((e) => e.kind === "box")!;
    const host = canonicalizeShape({
      ...makeShapeFromAsset({ ...boxAsset, name: "plate" }, { x: 0, z: 0, elevation: 0 }, { width: 80, depth: 60, height: 12 }),
      id: "gp16-hp-plate",
      width: 80,
      depth: 60,
      height: 12,
    } as WorkplaneShape);
    const mesh = meshForShape(host);
    const positions = new Float64Array(mesh.faces.flatMap((f) => f.flatMap((i) => mesh.vertices[i])));
    const read = readHolePatternFace(positions, new THREE.Vector3(0, 12, 0), new THREE.Vector3(0, 1, 0));
    if (!read.ok) throw new Error(read.reason);
    const face: HolePatternFace = read.face;

    const forms: readonly HoleForm[] = ["round", "square", "rectangle", "hexagon", "teardrop", "slot"];
    const arrs: readonly HoleArrangement[] = ["grid", "staggered", "perimeter", "corners", "random"];
    const types: readonly HoleType[] = ["plain", "counterbore", "countersink"];

    for (let seed = 1; seed <= 20; seed += 1) {
      const rng = makeRng(seed * 2654435761 + 17);
      const form = pick(rng, forms);
      const holeType = form === "round" ? pick(rng, types) : "plain";
      const size = randNum(rng, 3, 10);
      const raw = {
        form,
        size,
        height: randNum(rng, 3, 12),
        spacing: randNum(rng, size + 3, size + 16),
        rowSpacing: randNum(rng, 10, 22),
        arrangement: pick(rng, arrs),
        margin: randNum(rng, 2, 8),
        depth: rng() < 0.5 ? null : randNum(rng, 2, 8),
        holeType,
        headSize: holeType !== "plain" ? size + 3 : undefined,
        headDepth: holeType === "counterbore" ? 2 : undefined,
        headOnFarSide: rng() < 0.4,
        holeTilt: rng() < 0.35 ? randNum(rng, -35, 35) : 0,
        holeAngle: rng() < 0.4 ? randNum(rng, -60, 60) : 0,
        randomCount: 6,
        randomSeed: seed,
      };
      const n1 = normalizeHolePattern(raw);
      expect(normalizeHolePattern(n1)).toEqual(n1);
      const p1 = holePatternShapes(face, n1, "Hole", `s-${seed}`);
      const p2 = holePatternShapes(face, n1, "Hole", `s-${seed}`);
      expect(p1.holes.length).toBe(p2.holes.length);

      if (p1.holes.length > 0 && p1.holes.length <= 16 && seed <= 6) {
        const grouped = await buildGroupedShapeFromSelection([host, ...p1.holes]);
        expect(grouped.group).toBeTruthy();
        const m = shapeToManifold(runtime, grouped.group!);
        try {
          expect(m.status()).toBe("NoError");
          expect(m.volume()).toBeGreaterThan(0);
          expect(m.volume()).toBeLessThan(80 * 60 * 12);
        } finally {
          m.delete();
        }
        if (seed <= 3) await roundtripShapes(`hp-${seed}`, [grouped.group!]);
      }
    }
  });

  it("cookieCutter: small seeded suite (25 cases) obeys manifold fillet, determinism, and save/open laws", async () => {
    const ring = (h: number, p: string) => ({
      points: [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z], i) => ({ id: `${p}${i}`, x, z, mode: "corner" as const })),
      segments: [0, 1, 2, 3].map((i) => ({ id: `${p}s${i}`, startId: `${p}${i}`, endId: `${p}${(i + 1) % 4}`, kind: "line" as const })),
    });
    const r0 = ring(24, "o");
    const r1 = ring(10, "i");
    const framed: SketchProfile = { points: [...r0.points, ...r1.points], segments: [...r0.segments, ...r1.segments] };

    for (let seed = 1; seed <= 25; seed += 1) {
      const rng = makeRng(seed * 2654435761 + 53);
      const wall = randNum(rng, 0.8, 3.0);
      const height = randNum(rng, 6, 25);
      const raw: Partial<Record<keyof CookieCutterOptions, unknown>> = {
        wall,
        height,
        rim: randNum(rng, 1, 8),
        rimHeight: randNum(rng, 1, 5),
        edge: rng() < 0.5 ? randNum(rng, 0, wall * 0.8) : 0,
        mirror: rng() < 0.5,
        inner: rng() < 0.8,
        imprint: rng() < 0.5 ? randNum(rng, 0, 5) : 0,
        bridgeCount: randInt(rng, 1, 4),
        bridge: randNum(rng, 1.5, 5),
        bridgeHeight: randNum(rng, 1, 5),
        plate: rng() < 0.35 ? randNum(rng, 0.6, 3) : 0,
        fillet: rng() < 0.6 ? randNum(rng, 0.4, 2.5) : 0,
      };
      const n1 = normalizeCookieCutterOptions(raw);
      expect(normalizeCookieCutterOptions(n1)).toEqual(n1);
      const p1 = cookieCutterProfiles(framed, n1);
      expect(cookieCutterProfiles(framed, n1)).toEqual(p1);
      if (n1.fillet > 0 && seed <= 10) {
        const fm = cookieCutterFillets(runtime, p1, n1);
        if (fm) {
          const m = new runtime.Mesh({ numProp: 3, vertProperties: fm.positions, triVerts: fm.indices });
          m.merge();
          const solid = new runtime.Manifold(m);
          try {
            expect(solid.status()).toBe("NoError");
            expect(solid.volume()).toBeGreaterThan(0);
          } finally {
            solid.delete();
          }
        }
      }
      if (seed <= 3) {
        await roundtripShapes(`cc-${seed}`, [
          canonicalizeShape({
            id: `cc-w-${seed}`,
            name: "Wall",
            kind: "sketch",
            color: "#e05a47",
            x: 0,
            z: 0,
            elevation: 0,
            size: 48,
            width: 48,
            depth: 48,
            height: n1.height,
            rotation: 0,
            sketchProfile: p1.wall,
          }),
        ]);
      }
    }
  });

  it("toolInsert: small seeded suite (25 cases) obeys bevel manifold, plan bounds, and save/open laws", async () => {
    const barProfile: SketchProfile = {
      points: [
        { id: "p0", x: -25, z: -10, mode: "corner" },
        { id: "p1", x: 25, z: -10, mode: "corner" },
        { id: "p2", x: 25, z: 10, mode: "corner" },
        { id: "p3", x: -25, z: 10, mode: "corner" },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p0", kind: "line" },
      ],
    };
    const field = toolField(drawingPicture(barProfile, 50)!, 60);

    for (let seed = 1; seed <= 25; seed += 1) {
      const rng = makeRng(seed * 2654435761 + 97);
      const raw: Partial<ToolInsertSettings> = {
        base: pick(rng, ["box", "gridfinity"] as const),
        clearance: randNum(rng, 0.2, 3.5),
        smoothing: rng() < 0.5 ? randNum(rng, 0, 2.5) : 0,
        pocketDepth: randNum(rng, 3, 20),
        floor: randNum(rng, 1, 5),
        chamfer: rng() < 0.6 ? randNum(rng, 0.4, 3) : 0,
        rim: randNum(rng, 2, 10),
        fixedSize: false,
        cornerRadius: randNum(rng, 0, 8),
        gripDiameter: randNum(rng, 10, 24),
        gripShape: pick(rng, ["straight", "round"] as const),
        grips: [],
      };
      const n1 = normalizeToolInsertSettings(raw);
      expect(normalizeToolInsertSettings(n1)).toEqual(n1);
      const o1 = pocketOutline(field, n1.clearance, n1.smoothing);
      const plan = toolInsertPlan(n1, o1.box);
      expect(plan.problem).toBeNull();
      expect(plan.height).toBeGreaterThanOrEqual(n1.pocketDepth + n1.floor - 1e-6);

      const depth = Math.min(n1.pocketDepth, plan.height - 0.2);
      const chamfer = toolInsertChamfer(n1, plan, depth);
      if (chamfer > 0 && seed <= 10) {
        const bevelPos = pocketBevelPositions(runtime, o1, plan.centre, chamfer, 0.5);
        expect(bevelPos && bevelPos.length >= 9).toBe(true);
        const triCount = bevelPos!.length / 9;
        const triVerts = new Uint32Array(triCount * 3);
        for (let i = 0; i < triCount * 3; i += 1) triVerts[i] = i;
        const bm = new runtime.Mesh({ numProp: 3, vertProperties: bevelPos!, triVerts });
        bm.merge();
        const solid = new runtime.Manifold(bm);
        try {
          expect(solid.status()).toBe("NoError");
          expect(solid.volume()).toBeGreaterThan(0);
        } finally {
          solid.delete();
        }
      }
      if (seed <= 3) {
        let seq = 0;
        const profile = pocketSketchProfile(o1, plan.centre, (p) => `${p}-${++seq}`);
        expect(pocketRingPoints(o1.rings[0]).length).toBeGreaterThanOrEqual(3);
        await roundtripShapes(`ti-${seed}`, [
          canonicalizeShape({
            id: `ti-p-${seed}`,
            name: "Insert pockets",
            kind: "sketch",
            color: "#5f6b76",
            x: 0,
            z: 0,
            elevation: plan.height - depth,
            size: Math.max(plan.width, plan.depth),
            width: plan.width,
            depth: plan.depth,
            height: depth + 0.5,
            rotation: 0,
            hole: true,
            sketchProfile: profile,
          }),
        ]);
      }
    }
  });
});
