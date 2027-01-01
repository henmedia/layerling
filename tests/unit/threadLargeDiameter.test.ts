import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import {
  MAX_THREAD_DIAMETER,
  THREAD_DIAMETER_SLIDER_MAX,
  createThreadGeometry,
  threadCollarDiameterLimits,
  threadCollarHeightLimits,
  threadDepthLimits,
  threadHeadChamferLimits,
  threadHeadHeightLimits,
  threadNaturalFootprint,
  threadNutSizeLimits,
  threadQualityForDiameter,
  threadSettings,
} from "@/lib/threadGeometry";
import type { ThreadHead, ThreadRole } from "@/types/layerling";

// A jar lid or a pipe fitting is wider than 160 mm: typed, a thread now goes to 500 mm.
describe("threads wider than 160 mm", () => {
  it("keeps a typed diameter up to the new limit and clamps beyond it", () => {
    expect(THREAD_DIAMETER_SLIDER_MAX).toBe(160);
    expect(MAX_THREAD_DIAMETER).toBe(500);
    expect(threadSettings({ threadRole: "rod", threadDiameter: 250, threadPitch: 4 }).diameter).toBe(250);
    expect(threadSettings({ threadRole: "rod", threadDiameter: 900, threadPitch: 4 }).diameter).toBe(MAX_THREAD_DIAMETER);
  });

  it.each<ThreadRole>(["rod", "nut"])("builds a 300 mm %s as wide as asked", (role) => {
    const overrides = { threadRole: role, threadDiameter: 300, threadPitch: 4 };
    const footprint = threadNaturalFootprint(threadSettings(overrides));
    expect(footprint.width).toBeGreaterThanOrEqual(300);
    const geometry = createThreadGeometry({ width: footprint.width, depth: footprint.depth, height: 20, ...overrides });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeGreaterThan(299);
    expect(geometry.getAttribute("position").count).toBeGreaterThan(0);
  });

  it("keeps a wide thread as round as one of 160 mm", () => {
    const off = (diameter: number) => (diameter / 2) * (1 - Math.cos(Math.PI / threadQualityForDiameter(diameter)));
    expect(threadQualityForDiameter(160)).toBe(96);
    for (const diameter of [161, 200, 250, 300, 400, 500]) {
      expect(threadQualityForDiameter(diameter) % 12).toBe(0);
      expect(off(diameter)).toBeLessThanOrEqual(off(160) * 1.001);
    }
    expect(threadQualityForDiameter(500)).toBe(180);
  });

  it("does not shrink a wide thread when the shape is tidied", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
    const shape = canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, { threadRole: "rod", threadDiameter: 220, threadPitch: 3 }));
    expect(shape.threadDiameter).toBe(220);
  });

  it("opens a saved project with a 220 mm thread", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
    const shapes = [makeShapeFromAsset(asset, { x: 0, z: 0 }, { threadRole: "nut", threadDiameter: 220, threadPitch: 3 })];
    expect(shapes[0].threadQuality).toBeGreaterThan(96);
    const bytes = await exportLylProject({
      projectId: "project-wide-thread",
      projectName: "Wide thread",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].threadDiameter).toBe(220);
  });

  it("keeps a wide default thread diameter in the shape settings", () => {
    const map = normalizeShapeCustomizations({ thread: { threadDiameter: 240 } });
    expect(map.thread?.threadDiameter).toBe(240);
  });

  it("round-trips a 500 mm screw with every head, a knob nut, a wing nut, a collar, and a custom profile at greatest depth", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
    const heads: ThreadHead[] = ["cylinder", "countersunk", "hex", "square", "flange", "wing", "knob", "round", "hammer"];
    const d = MAX_THREAD_DIAMETER;
    const pitch = 12;
    const maxHeadHeight = threadHeadHeightLimits({ role: "screw", head: "cylinder", diameter: d, pitch }).max;
    const maxDepth = threadDepthLimits(pitch, d, 10).max;
    const maxHeadChamfer = threadHeadChamferLimits({ role: "screw", head: "cylinder", diameter: d, pitch, headHeight: maxHeadHeight, headDiameter: d * 4 }).max;
    const maxCollarHeight = threadCollarHeightLimits({ role: "screw", head: "cylinder", diameter: d, pitch }).max;
    const maxCollarDiameter = threadCollarDiameterLimits({ role: "screw", head: "cylinder", diameter: d, pitch, headHeight: maxHeadHeight, headDiameter: d * 4 }).max;

    const shapes = [
      ...heads.map((threadHead) => makeShapeFromAsset(asset, { x: 0, z: 0 }, {
        threadRole: "screw",
        threadHead,
        threadDiameter: d,
        threadPitch: pitch,
        threadHeadHeight: threadHead === "cylinder" ? maxHeadHeight : undefined,
        threadHeadChamfer: threadHead === "cylinder" ? maxHeadChamfer : undefined,
      })),
      makeShapeFromAsset(asset, { x: 0, z: 0 }, {
        threadRole: "nut",
        threadHead: "knob",
        threadDiameter: d,
        threadPitch: pitch,
        threadNutSize: threadNutSizeLimits({ head: "knob", diameter: d, pitch }).max,
      }),
      makeShapeFromAsset(asset, { x: 0, z: 0 }, {
        threadRole: "nut",
        threadHead: "wing",
        threadDiameter: d,
        threadPitch: pitch,
        threadNutSize: threadNutSizeLimits({ head: "wing", diameter: d, pitch }).max,
      }),
      makeShapeFromAsset(asset, { x: 0, z: 0 }, {
        threadRole: "screw",
        threadHead: "cylinder",
        threadDiameter: d,
        threadPitch: pitch,
        threadHeadDiameter: d * 4,
        threadHeadHeight: maxHeadHeight,
        threadCollarHeight: maxCollarHeight,
        threadCollarDiameter: maxCollarDiameter,
      }),
      makeShapeFromAsset(asset, { x: 0, z: 0 }, {
        threadRole: "rod",
        threadProfile: "custom",
        threadDiameter: d,
        threadPitch: pitch,
        threadFlankAngle: 10,
        threadDepth: maxDepth,
      }),
    ].map(canonicalizeShape);

    const bytes = await exportLylProject({
      projectId: "project-500mm-roundtrip",
      projectName: "500 mm round trip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(restored.shapes).toHaveLength(shapes.length);
    for (let i = 0; i < shapes.length; i += 1) {
      expect(workplaneShapesEqual(restored.shapes[i], shapes[i])).toBe(true);
    }

    const custom = normalizeShapeCustomizations({
      thread: {
        threadDiameter: d,
        threadDepth: maxDepth,
        threadHeadHeight: maxHeadHeight,
        threadHeadChamfer: maxHeadChamfer,
        threadHeadDiameter: d * 8,
        threadNutSize: d * 8,
        threadCollarHeight: maxCollarHeight,
        threadCollarDiameter: maxCollarDiameter,
      },
    }).thread!;
    expect(custom.threadDepth).toBeCloseTo(maxDepth, 6);
    expect(custom.threadHeadHeight).toBe(maxHeadHeight);
    expect(custom.threadHeadChamfer).toBeCloseTo(maxHeadChamfer, 6);
    expect(custom.threadHeadDiameter).toBe(d * 8);
    expect(custom.threadNutSize).toBe(d * 8);
    expect(custom.threadCollarHeight).toBe(maxCollarHeight);
    expect(custom.threadCollarDiameter).toBeCloseTo(maxCollarDiameter, 6);
  });

  it("grows the vertex budget proportionally above 160 mm for rod and nut alike, leaving <=160 mm unchanged", () => {
    const countCols = (opts: Parameters<typeof createThreadGeometry>[0]) => {
      const g = createThreadGeometry(opts);
      const pos = g.getAttribute("position");
      const angles = new Set<number>();
      let best = 0;
      const byY = new Map<number, Set<number>>();
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        if (Math.hypot(x, z) < 1) continue;
        const y = Math.round(pos.getY(i) * 1000);
        const a = Math.round(Math.atan2(z, x) * 10000);
        let set = byY.get(y);
        if (!set) { set = new Set(); byY.set(y, set); }
        set.add(a);
        if (set.size > best) best = set.size;
      }
      g.dispose();
      void angles;
      return best;
    };

    // At 160 mm (slider max), the 140k vertex cap is unchanged (42 columns at V P=0.2 H=160).
    const cols160 = countCols({ threadRole: "nut", threadProfile: "v", threadDiameter: 160, threadPitch: 0.2, threadQuality: 180, height: 160 });
    expect(cols160).toBe(42);

    // At 500 mm, the budget scales by 500 / 160 = 3.125x, identically for rod and nut.
    const nut500 = countCols({ threadRole: "nut", threadProfile: "v", threadDiameter: 500, threadPitch: 0.2, threadQuality: 180, height: 160 });
    const rod500 = countCols({ threadRole: "rod", threadProfile: "v", threadDiameter: 500, threadPitch: 0.2, threadQuality: 180, height: 160 });
    expect(nut500).toBe(132);
    expect(rod500).toBe(nut500);
  });
});
