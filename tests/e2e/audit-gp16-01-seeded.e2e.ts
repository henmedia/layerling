import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};
import Module from "manifold-3d";
import {
  normalizeHolePattern,
  rectangleOutline,
  type HoleArrangement,
  type HoleForm,
  type HolePatternSettings,
  type HoleType,
} from "@/lib/holePattern";
import { holePatternShapes, type PerforableFace } from "@/lib/holePatternShapes";
import { articulateSolid, normalizeFlexiOptions, type FlexiAxis, type FlexiBend, type FlexiOptions } from "@/lib/flexiJoints";
import {
  cookieCutterFillets,
  cookieCutterProfiles,
  normalizeCookieCutterOptions,
  type CookieCutterOptions,
} from "@/lib/cookieCutter";
import {
  normalizeToolInsertSettings,
  pocketOutline,
  toolField,
  toolInsertPlan,
  TOOL_INSERT_DEFAULTS,
  type ToolInsertSettings,
  type ToolPicture,
} from "@/lib/toolInsert";
import { pocketBevelPositions } from "@/lib/toolInsertBevel";
import { toolInsertShape } from "@/lib/editorToolInsert";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

// Extrude traced pocket outlines with Manifold CrossSection so the e2e test exercises the real geometry without a browser worker.
vi.mock("@/lib/editorSketchCad", async () => {
  const { createLocalId } = await import("@/lib/localIds");
  const { getManifoldRuntime: getRt } = await import("@/lib/editorMeshCore");
  return {
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number) => {
      const rt = await getRt();
      const byId = new Map(sketchProfile.points.map((p) => [p.id, p]));
      const nextByStart = new Map(sketchProfile.segments.map((s) => [s.startId, s]));
      const visited = new Set<string>();
      const polys: Array<Array<[number, number]>> = [];
      for (const seg of sketchProfile.segments) {
        if (visited.has(seg.id)) continue;
        const poly: Array<[number, number]> = [];
        let cur: typeof seg | undefined = seg;
        while (cur && !visited.has(cur.id)) {
          visited.add(cur.id);
          const a = byId.get(cur.startId);
          const b = byId.get(cur.endId);
          if (a && b) {
            if (cur.kind === "bezier" && a.handleOut && b.handleIn) {
              const p0x = a.x, p0z = a.z;
              const p1x = a.x + a.handleOut.x, p1z = a.z + a.handleOut.z;
              const p2x = b.x + b.handleIn.x, p2z = b.z + b.handleIn.z;
              const p3x = b.x, p3z = b.z;
              for (let step = 0; step < 4; step += 1) {
                const t = step / 4;
                const mt = 1 - t;
                poly.push([
                  mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x,
                  -(mt * mt * mt * p0z + 3 * mt * mt * t * p1z + 3 * mt * t * t * p2z + t * t * t * p3z),
                ]);
              }
            } else {
              poly.push([a.x, -a.z]);
            }
          }
          cur = nextByStart.get(cur.endId);
        }
        if (poly.length >= 3) polys.push(poly);
      }
      const cs = new rt.CrossSection(polys, "EvenOdd");
      const ext = cs.extrude(height);
      const oriented = ext.rotate([-90, 0, 0]);
      const box = oriented.boundingBox();
      const cx = (box.min[0] + box.max[0]) / 2;
      const cz = (box.min[2] + box.max[2]) / 2;
      const centered = oriented.translate([-cx, -box.min[1], -cz]);
      const mesh = centered.getMesh();
      const positions = new Float32Array(mesh.triVerts.length * 3);
      for (let i = 0; i < mesh.triVerts.length; i += 1) {
        const v = mesh.triVerts[i] * mesh.numProp;
        positions[i * 3] = mesh.vertProperties[v];
        positions[i * 3 + 1] = mesh.vertProperties[v + 1];
        positions[i * 3 + 2] = mesh.vertProperties[v + 2];
      }
      const bw = box.max[0] - box.min[0];
      const bd = box.max[2] - box.min[2];
      cs.delete();
      ext.delete();
      oriented.delete();
      centered.delete();
      return {
        id: createLocalId("sketch-extrusion"),
        name: "Sketch",
        kind: "mesh",
        color: "#888888",
        x: cx,
        z: cz,
        elevation: 0,
        size: bw,
        width: bw,
        depth: bd,
        height,
        rotation: 0,
        sketchProfile,
        sketchOperation: "extrude",
        importedMesh: { positions, baseWidth: bw, baseHeight: height, baseDepth: bd, triangleCount: positions.length / 9 },
      };
    },
  };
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

const pick = <T,>(rng: () => number, items: readonly T[]): T => items[Math.floor(rng() * items.length)];
const randRange = (rng: () => number, min: number, max: number) => min + rng() * (max - min);

function signedVolume(positions: ArrayLike<number>) {
  let vol = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(vol);
}

async function roundTripLyl(shapes: WorkplaneShape[], id: string) {
  const bytes = await exportLylProject({
    projectId: id,
    projectName: id,
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_000_000,
    shapes,
    history: [editorHistoryEntry(shapes, [])],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  return importLylProject(bytes);
}

describe("Audit gp16-01: seeded property checks with real Manifold kernel and save/open", () => {
  it("holePattern & holePatternShapes: 24 seeded cases obey normalizer, determinism, manifold, bounds, and save/open laws", async () => {
    const rng = mulberry32(2026121901);
    const forms: HoleForm[] = ["round", "square", "rectangle", "hexagon", "teardrop", "slot"];
    const arrangements: HoleArrangement[] = ["grid", "staggered", "perimeter", "corners", "random"];
    const holeTypes: HoleType[] = ["plain", "counterbore", "countersink"];
    let built = 0;

    for (let i = 0; i < 24; i += 1) {
      const isRack = i === 0;
      const width = isRack ? 482.6 : Math.round(randRange(rng, 25, 90) * 10) / 10;
      const depth = isRack ? 88.9 : Math.round(randRange(rng, 25, 90) * 10) / 10;
      const height = Math.round(randRange(rng, 4, 16) * 10) / 10;
      const form = pick(rng, forms);
      const arrangement = isRack ? "corners" : pick(rng, arrangements);
      const holeType = form === "round" ? pick(rng, holeTypes) : "plain";
      const size = Math.round(randRange(rng, 2, 10) * 10) / 10;
      const raw: Partial<HolePatternSettings> = {
        form,
        size,
        height: Math.round(randRange(rng, 2, 10) * 10) / 10,
        holeAngle: Math.round(randRange(rng, -90, 90)),
        holeTilt: i % 3 === 0 ? Math.round(randRange(rng, -45, 45)) : 0,
        spacing: Math.round(randRange(rng, size + 2, 24) * 10) / 10,
        arrangement,
        margin: Math.round(randRange(rng, 1, 6) * 10) / 10,
        holeType,
        headSize: holeType !== "plain" ? size + 3 : undefined,
        headDepth: holeType === "counterbore" ? 2 : undefined,
        headAngle: holeType === "countersink" ? 90 : undefined,
        headOnFarSide: holeType !== "plain" && i % 2 === 0,
        perimeterBy: "count",
        perimeterCount: 6,
        cornerCount: 4,
        rack: isRack,
        rackUnits: isRack ? 2 : undefined,
        randomCount: 6,
        randomSeed: i + 1,
        depth: i % 3 === 0 ? null : Math.round(randRange(rng, 1, height - 1) * 10) / 10,
      };
      const norm = normalizeHolePattern(raw);
      expect(normalizeHolePattern(norm)).toEqual(norm);

      const face: PerforableFace = {
        workplane: { origin: { x: 0, y: height, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } },
        outline: rectangleOutline(-width / 2, -depth / 2, width / 2, depth / 2),
        thickness: height,
      };
      const plan1 = holePatternShapes(face, norm, "Hole", `s-${i}`);
      const plan2 = holePatternShapes(face, norm, "Hole", `s-${i}`);
      expect(plan2.holes.length).toBe(plan1.holes.length);
      if (plan1.tooMany || plan1.holes.length === 0) continue;

      const box = canonicalizeShape({
        id: `box-${i}`, name: "Plate", kind: "box", color: "#3388cc", x: 0, z: 0, elevation: 0,
        size: width, width, depth, height, rotation: 0,
      });
      const res = await buildGroupedShapeFromSelection([box, ...plan1.holes], 250_000);
      expect(res.group?.importedMesh).toBeTruthy();
      const vol = signedVolume(res.group!.importedMesh!.positions);
      expect(vol).toBeGreaterThan(0);
      expect(vol).toBeLessThanOrEqual(width * depth * height + 1e-2);
      built += 1;
      if (built <= 4) {
        const restored = await roundTripLyl([canonicalizeShape({ ...res.group!, id: `hp-${i}` })], `hp-${i}`);
        expect(restored.shapes).toHaveLength(1);
        expect(restored.shapes[0].groupedShapes?.length).toBe(res.group!.groupedShapes?.length);
      }
    }
    expect(built).toBeGreaterThan(10);
  });

  it("flexiJoints: 20 seeded cases obey normalizer, determinism, manifold, clearance, and save/open laws", async () => {
    const kernel = await Module();
    kernel.setup();
    const rng = mulberry32(2026121902);
    let built = 0;

    for (let i = 0; i < 20; i += 1) {
      const axis: FlexiAxis = pick(rng, ["x", "z"]);
      const bend: FlexiBend = pick(rng, ["side", "fold"]);
      const len = Math.round(randRange(rng, 50, 100));
      const wid = Math.round(randRange(rng, 16, 30));
      const hgt = Math.round(randRange(rng, 6, 14));
      const raw: Partial<Record<keyof FlexiOptions, unknown>> = {
        axis,
        bend,
        joints: pick(rng, [undefined, 1, 2, 3]),
        clearance: Math.round(randRange(rng, 0.2, 0.6) * 100) / 100,
        swing: Math.round(randRange(rng, 15, 45)),
      };
      const norm = normalizeFlexiOptions(raw);
      expect(normalizeFlexiOptions(norm)).toEqual(norm);

      const sx = axis === "x" ? len : wid;
      const sz = axis === "x" ? wid : len;
      const bar = kernel.Manifold.cube([sx, hgt, sz], true).translate([0, hgt / 2, 0]);
      const created: Array<{ delete?: () => void }> = [bar];
      try {
        const res1 = articulateSolid(kernel, bar, norm);
        if ("error" in res1) continue;
        created.push(...res1.links);
        const res2 = articulateSolid(kernel, bar, norm);
        expect("error" in res2).toBe(false);
        if (!("error" in res2)) {
          created.push(...res2.links);
          expect(res2.links.length).toBe(res1.links.length);
        }
        for (let k = 0; k < res1.links.length; k += 1) {
          expect(res1.links[k].status()).toBe("NoError");
          expect(res1.links[k].volume()).toBeGreaterThan(0);
          if (k + 1 < res1.links.length) {
            expect(res1.links[k].minGap(res1.links[k + 1], 2)).toBeGreaterThan(norm.clearance * 0.45);
          }
        }
        built += 1;
        if (built <= 3) {
          const shapes: WorkplaneShape[] = res1.links.map((lk, k) => {
            const b = lk.boundingBox();
            const m = lk.getMesh();
            const pos = new Float32Array(m.triVerts.length * 3);
            for (let t = 0; t < m.triVerts.length; t += 1) {
              const v = m.triVerts[t] * m.numProp;
              pos[t * 3] = m.vertProperties[v];
              pos[t * 3 + 1] = m.vertProperties[v + 1];
              pos[t * 3 + 2] = m.vertProperties[v + 2];
            }
            const bw = b.max[0] - b.min[0], bh = b.max[1] - b.min[1], bd = b.max[2] - b.min[2];
            return canonicalizeShape({
              id: `fl-${i}-${k}`, name: `Link ${k}`, kind: "mesh", color: "#33aa77",
              x: (b.min[0] + b.max[0]) / 2, z: (b.min[2] + b.max[2]) / 2, elevation: b.min[1],
              size: bw, width: bw, depth: bd, height: bh, rotation: 0,
              importedMesh: { positions: pos, baseWidth: bw, baseHeight: bh, baseDepth: bd, triangleCount: pos.length / 9 },
            });
          });
          const restored = await roundTripLyl(shapes, `fl-${i}`);
          expect(restored.shapes).toHaveLength(shapes.length);
        }
      } finally {
        Array.from(new Set(created)).forEach((s) => s?.delete?.());
      }
    }
    expect(built).toBeGreaterThan(10);
  });

  it("cookieCutter: 20 seeded cases obey normalizer, determinism, manifold fillet, bounds, and save/open laws", async () => {
    const runtime = await Module();
    runtime.setup();
    const rng = mulberry32(2026121903);
    let fillets = 0;

    for (let i = 0; i < 20; i += 1) {
      const r = Math.round(randRange(rng, 16, 35));
      const hr = Math.round(r * 0.4);
      const profile: SketchProfile = {
        points: [
          { id: "o0", x: -r, z: -r, mode: "corner" }, { id: "o1", x: r, z: -r, mode: "corner" },
          { id: "o2", x: r, z: r, mode: "corner" }, { id: "o3", x: -r, z: r, mode: "corner" },
          { id: "h0", x: -hr, z: -hr, mode: "corner" }, { id: "h1", x: hr, z: -hr, mode: "corner" },
          { id: "h2", x: hr, z: hr, mode: "corner" }, { id: "h3", x: -hr, z: hr, mode: "corner" },
        ],
        segments: [
          { id: "s0", startId: "o0", endId: "o1", kind: "line" }, { id: "s1", startId: "o1", endId: "o2", kind: "line" },
          { id: "s2", startId: "o2", endId: "o3", kind: "line" }, { id: "s3", startId: "o3", endId: "o0", kind: "line" },
          { id: "sh0", startId: "h0", endId: "h1", kind: "line" }, { id: "sh1", startId: "h1", endId: "h2", kind: "line" },
          { id: "sh2", startId: "h2", endId: "h3", kind: "line" }, { id: "sh3", startId: "h3", endId: "h0", kind: "line" },
        ],
      };
      const height = Math.round(randRange(rng, 8, 25));
      const raw: Partial<Record<keyof CookieCutterOptions, unknown>> = {
        wall: Math.round(randRange(rng, 0.8, 3) * 10) / 10,
        height,
        rim: Math.round(randRange(rng, 2, 8) * 10) / 10,
        rimHeight: Math.round(randRange(rng, 1, 4) * 10) / 10,
        imprint: i % 2 === 0 ? Math.round(randRange(rng, 0, height * 0.4) * 10) / 10 : 0,
        bridgeCount: pick(rng, [1, 2, 3]),
        bridge: 3,
        bridgeHeight: 2.5,
        plate: i % 3 === 0 ? 1.5 : 0,
        fillet: Math.round(randRange(rng, 0.5, 3) * 10) / 10,
        mirror: i % 2 === 0,
        inner: true,
      };
      const norm = normalizeCookieCutterOptions(raw);
      expect(normalizeCookieCutterOptions(norm)).toEqual(norm);

      const p1 = cookieCutterProfiles(profile, norm);
      const p2 = cookieCutterProfiles(profile, norm);
      expect(p2.wall.points.length).toBe(p1.wall.points.length);

      const mesh = cookieCutterFillets(runtime, p1, norm);
      if (mesh) {
        fillets += 1;
        let maxY = -Infinity;
        for (let k = 1; k < mesh.positions.length; k += 3) maxY = Math.max(maxY, mesh.positions[k]);
        expect(maxY).toBeLessThanOrEqual(norm.height + 1e-4);
        const solid = new runtime.Manifold(new runtime.Mesh({ numProp: 3, vertProperties: mesh.positions, triVerts: mesh.indices }));
        expect(solid.status()).toBe("NoError");
        expect(solid.volume()).toBeGreaterThan(0);
        solid.delete();
        if (fillets <= 3) {
          const pos = new Float32Array(mesh.indices.length * 3);
          for (let t = 0; t < mesh.indices.length; t += 1) {
            const vi = mesh.indices[t] * 3;
            pos[t * 3] = mesh.positions[vi];
            pos[t * 3 + 1] = mesh.positions[vi + 1];
            pos[t * 3 + 2] = mesh.positions[vi + 2];
          }
          const shape = canonicalizeShape({
            id: `cc-${i}`, name: "Cutter", kind: "mesh", color: "#cc8833", x: 0, z: 0, elevation: 0,
            size: 2 * r, width: 2 * r, depth: 2 * r, height: norm.height, rotation: 0,
            sketchProfile: p1.wall,
            importedMesh: { positions: pos, baseWidth: 2 * r, baseHeight: norm.height, baseDepth: 2 * r, triangleCount: pos.length / 9 },
          });
          const restored = await roundTripLyl([shape], `cc-${i}`);
          expect(restored.shapes).toHaveLength(1);
        }
      }
    }
    expect(fillets).toBeGreaterThan(10);
  });

  it("toolInsert & toolInsertBevel: seeded cases and high-chamfer bevel stay fast and exact", async () => {
    const runtime = await getManifoldRuntime();
    const rng = mulberry32(2026121904);

    // Synthetic 2-tool picture (100 x 80 mm at 2 px/mm)
    const ppm = 2, pw = 200, ph = 160;
    const data = new Uint8ClampedArray(pw * ph * 4);
    data.fill(245);
    for (let k = 3; k < data.length; k += 4) data[k] = 255;
    for (let row = 0; row < ph; row += 1) {
      const ym = (row + 0.5) / ppm;
      for (let col = 0; col < pw; col += 1) {
        const xm = (col + 0.5) / ppm;
        if (Math.hypot((xm - 35) / 16, (ym - 40) / 12) <= 1 || Math.hypot((xm - 68) / 14, (ym - 42) / 14) <= 1) {
          const idx = (row * pw + col) * 4;
          data[idx] = 35; data[idx + 1] = 38; data[idx + 2] = 42;
        }
      }
    }
    const pic: ToolPicture = { pixels: { width: pw, height: ph, data }, pixelsPerMm: ppm };
    const field = toolField(pic, 60);

    // Regression: high-chamfer bevel (23 steps) must build without stacking 23 coplanar top caps at y = chamfer + overshoot,
    // keeping identical solid volume and a clean top cap (old code took >2.4s / >10s on 2-3 tools and put >10k tris on y = top).
    const highOutline = pocketOutline(field, 0.5, 0);
    const highPlan = toolInsertPlan(normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, chamfer: 4.6, pocketDepth: 10, floor: 2, rim: 4 }), highOutline.box);
    const bevelPos = pocketBevelPositions(runtime, highOutline, highPlan.centre, 4.6, 0.2)!;
    expect(bevelPos).not.toBeNull();
    expect(signedVolume(bevelPos)).toBeGreaterThan(1000);
    // Count triangles lying entirely on the top plane y = 4.8: with only the final step reaching top, there are no stacked
    // interior coplanar rings on y = top (old code had >10,000 triangles on y = 4.8; new code has <1,000).
    let topCapTris = 0;
    for (let k = 0; k < bevelPos.length; k += 9) {
      if (Math.abs(bevelPos[k + 1] - 4.8) < 1e-4 && Math.abs(bevelPos[k + 4] - 4.8) < 1e-4 && Math.abs(bevelPos[k + 7] - 4.8) < 1e-4) {
        topCapTris += 1;
      }
    }
    expect(topCapTris).toBeGreaterThan(0);
    expect(topCapTris).toBeLessThan(1500);

    // 10 seeded toolInsertShape builds + save/open
    for (let i = 0; i < 10; i += 1) {
      const raw: Partial<ToolInsertSettings> = {
        ...TOOL_INSERT_DEFAULTS,
        base: i % 3 === 0 ? "gridfinity" : "box",
        clearance: Math.round(randRange(rng, 0.2, 2) * 10) / 10,
        smoothing: i % 2 === 0 ? Math.round(randRange(rng, 0, 3) * 10) / 10 : 0,
        pocketDepth: Math.round(randRange(rng, 4, 14)),
        floor: 2,
        chamfer: i % 2 === 0 ? Math.round(randRange(rng, 0.5, 4.5) * 10) / 10 : 0,
        rim: Math.round(randRange(rng, 2, 8)),
        cornerRadius: i % 2 === 0 ? 3 : 0,
        gripDiameter: 18,
        gripShape: i % 2 === 0 ? "round" : "straight",
        grips: i % 2 === 0 ? [{ id: "g0", x: 50, y: 40 }] : [],
      };
      const norm = normalizeToolInsertSettings(raw);
      expect(normalizeToolInsertSettings(norm)).toEqual(norm);

      const outline = pocketOutline(field, norm.clearance, norm.smoothing);
      const plan = toolInsertPlan(norm, outline.box);
      if (plan.problem) continue;
      const insert = await toolInsertShape(outline, norm, 250_000);
      expect(signedVolume(insert.importedMesh!.positions)).toBeGreaterThan(0);
      if (i < 3) {
        const restored = await roundTripLyl([insert], `ti-${i}`);
        expect(restored.shapes).toHaveLength(1);
        expect(restored.shapes[0].groupedShapes?.length).toBe(insert.groupedShapes?.length);
      }
    }
  });
});
