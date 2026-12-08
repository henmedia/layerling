import { describe, expect, it } from "vitest";
import {
  DEFAULT_PIPE_CLAMP_DIAMETER,
  DEFAULT_PIPE_CLAMP_GAP,
  DEFAULT_PIPE_CLAMP_PLAY,
  DEFAULT_PIPE_CLAMP_SCREW_SIZE,
  DEFAULT_PIPE_CLAMP_WALL,
  DEFAULT_PIPE_CLAMP_WIDTH,
  PIPE_CLAMP_SCREW_SIZES,
  createPipeClampGeometry,
  pipeClampFastener,
  pipeClampMesh,
  pipeClampPlan,
  type PipeClampFields,
} from "@/lib/pipeClamp";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

/** Verify a triangle mesh from IndexedMesh is a closed, watertight manifold with positive volume. */
function expectClosedManifold(fields: PipeClampFields, label: string) {
  const { mesh, plan } = pipeClampMesh(fields, 64);
  mesh.orient();
  expect(mesh.volume(), `${label} volume`).toBeGreaterThan(0);

  const edgeCounts = new Map<string, number>();
  const I = mesh.indices;
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]];
    for (let e = 0; e < 3; e += 1) {
      const a = tri[e], b = tri[(e + 1) % 3];
      const directed = `${a}->${b}`;
      edgeCounts.set(directed, (edgeCounts.get(directed) ?? 0) + 1);
    }
  }
  let unmatched = 0;
  for (const [edge, count] of edgeCounts.entries()) {
    const [a, b] = edge.split("->");
    if (count !== 1 || edgeCounts.get(`${b}->${a}`) !== 1) unmatched += 1;
  }
  expect(unmatched, `${label} unmatched directed edges`).toBe(0);

  const geom = createPipeClampGeometry(fields, 64);
  geom.computeBoundingBox();
  const box = geom.boundingBox!;
  expect(box.min.y, `${label} sits on y=0`).toBeCloseTo(0, 4);
  expect(box.max.y, `${label} height`).toBeCloseTo(plan.height, 4);
  expect(Math.abs((box.max.x - box.min.x) - plan.width), `${label} width`).toBeLessThan(Math.max(0.15, plan.width * 0.002));
  expect(Math.abs((box.max.z - box.min.z) - plan.depth), `${label} depth`).toBeLessThan(Math.max(0.15, plan.depth * 0.002));
  geom.dispose();
  return plan;
}

describe("pipeClamp geometry and plan", () => {
  it("matches ISO 273 medium, DIN 974-1, and ISO 4032 + 0.4 mm for every screw size", () => {
    const expected = {
      M3: { shaft: 3.4, headDiameter: 6.5, headDepth: 3.4, nutAcrossFlats: 5.9, nutPocketDepth: 2.8 },
      M4: { shaft: 4.5, headDiameter: 8, headDepth: 4.4, nutAcrossFlats: 7.4, nutPocketDepth: 3.6 },
      M5: { shaft: 5.5, headDiameter: 10, headDepth: 5.4, nutAcrossFlats: 8.4, nutPocketDepth: 5.1 },
      M6: { shaft: 6.6, headDiameter: 11, headDepth: 6.4, nutAcrossFlats: 10.4, nutPocketDepth: 5.6 },
      M8: { shaft: 9, headDiameter: 15, headDepth: 8.4, nutAcrossFlats: 13.4, nutPocketDepth: 7.2 },
    } as const;

    for (const size of PIPE_CLAMP_SCREW_SIZES) {
      const f = pipeClampFastener(size);
      expect(f.shaft, `${size} shaft`).toBeCloseTo(expected[size].shaft, 4);
      expect(f.headDiameter, `${size} headDiameter`).toBeCloseTo(expected[size].headDiameter, 4);
      expect(f.headDepth, `${size} headDepth`).toBeCloseTo(expected[size].headDepth, 4);
      expect(f.nutAcrossFlats, `${size} nutAcrossFlats`).toBeCloseTo(expected[size].nutAcrossFlats, 4);
      expect(f.nutPocketDepth, `${size} nutPocketDepth`).toBeCloseTo(expected[size].nutPocketDepth, 4);
      expect(f.nutAcrossCorners, `${size} nutAcrossCorners`).toBeCloseTo(expected[size].nutAcrossFlats / Math.cos(Math.PI / 6), 4);
    }
  });

  it("keeps at least 2 mm of ear material towards the gap and recommends a fitting ISO 4762 screw", () => {
    const plan = pipeClampPlan({});
    expect(plan.pipeDiameter).toBe(DEFAULT_PIPE_CLAMP_DIAMETER);
    expect(plan.play).toBe(DEFAULT_PIPE_CLAMP_PLAY);
    expect(plan.wall).toBe(DEFAULT_PIPE_CLAMP_WALL);
    expect(plan.gap).toBe(DEFAULT_PIPE_CLAMP_GAP);
    expect(plan.screwSize).toBe(DEFAULT_PIPE_CLAMP_SCREW_SIZE);
    expect(plan.height).toBe(DEFAULT_PIPE_CLAMP_WIDTH);
    expect(plan.tooNarrow).toBe(false);
    expect(plan.earThickness - plan.headDepth).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(plan.earThickness - plan.nutDepth).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(plan.screwLength).toBe(12);
    expect(plan.screwCount).toBe(1);
  });

  it("produces a closed manifold across all extreme setting combinations", () => {
    const cases: Array<[string, PipeClampFields]> = [
      ["default 25 mm M4 onePiece", {}],
      ["twoHalves default", { pipeClampParts: "twoHalves" }],
      ["smallest pipe + largest screw onePiece", { pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 3, pipeClampScrewSize: "M8", height: 20 }],
      ["smallest pipe + largest screw twoHalves", { pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 3, pipeClampScrewSize: "M8", height: 20, pipeClampParts: "twoHalves" }],
      ["smallest pipe + max gap (20 mm)", { pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 20, pipeClampScrewSize: "M3" }],
      ["largest pipe + max wall + M8", { pipeClampDiameter: 200, pipeClampPlay: 3, pipeClampWall: 20, pipeClampGap: 20, pipeClampScrewSize: "M8", height: 30 }],
      ["plain holes (both pockets off)", { pipeClampSinkHead: false, pipeClampNutPocket: false }],
      ["head pocket only", { pipeClampSinkHead: true, pipeClampNutPocket: false }],
      ["nut pocket only", { pipeClampSinkHead: false, pipeClampNutPocket: true }],
      ["too narrow height stays closed", { pipeClampScrewSize: "M8", height: 6 }],
    ];
    for (const [label, fields] of cases) {
      const plan = expectClosedManifold(fields, label);
      // Pockets never cut into the pipe bore.
      const maxPocketR = Math.max(
        plan.fastener.shaft / 2,
        plan.sinkHead ? plan.fastener.headDiameter / 2 : 0,
        plan.nutPocket ? plan.fastener.nutAcrossCorners / 2 : 0,
      );
      expect(plan.zScrew - maxPocketR, `${label} pocket clears bore`).toBeGreaterThan(plan.rIn + 1);
    }
  });

  it("reports tooNarrow and minHeight when requested width cannot hold the screw pockets", () => {
    const narrow = pipeClampPlan({ pipeClampScrewSize: "M8", height: 10 });
    expect(narrow.tooNarrow).toBe(true);
    expect(narrow.minHeight).toBeCloseTo(17.4, 4);
    expect(narrow.height).toBeCloseTo(17.4, 4);
  });

  it("never stretches screw holes or nut pockets when box width/depth are changed", () => {
    const a = pipeClampPlan({ width: 33.4, depth: 44.4, height: 12 });
    const b = pipeClampPlan({ width: 90, depth: 15, height: 12 });
    expect(b.width).toBeCloseTo(a.width, 6);
    expect(b.depth).toBeCloseTo(a.depth, 6);
    expect(b.fastener).toEqual(a.fastener);
  });
});

describe("pipeClamp .lyl save/open and MCP registration", () => {
  it("round-trips all pipeClamp fields through .lyl serialization", async () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp");
    expect(asset).toBeDefined();
    const shape = canonicalizeShape({
      ...makeShapeFromAsset(asset!, 0, 0, 1),
      pipeClampDiameter: 32,
      pipeClampPlay: 0.6,
      pipeClampWall: 5,
      pipeClampGap: 4,
      pipeClampScrewSize: "M6" as const,
      pipeClampSinkHead: false,
      pipeClampNutPocket: true,
      pipeClampParts: "twoHalves" as const,
      height: 16,
    });
    const pack = await exportLylProject({
      projectId: "p-clamp",
      projectName: "Pipe clamp test",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const parsed = await importLylProject(pack);
    expect(parsed.shapes).toHaveLength(1);
    const loaded = parsed.shapes[0];
    expect(loaded.kind).toBe("pipeClamp");
    expect(workplaneShapesEqual(shape, loaded)).toBe(true);
    expect(loaded.pipeClampDiameter).toBe(32);
    expect(loaded.pipeClampPlay).toBe(0.6);
    expect(loaded.pipeClampWall).toBe(5);
    expect(loaded.pipeClampGap).toBe(4);
    expect(loaded.pipeClampScrewSize).toBe("M6");
    expect(loaded.pipeClampSinkHead).toBe(false);
    expect(loaded.pipeClampNutPocket).toBe(true);
    expect(loaded.pipeClampParts).toBe("twoHalves");
  });

  it("keeps the box at the body's own size and minimum height in canonicalizeShape", () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const base = makeShapeFromAsset(asset, 0, 0, 1);
    const planM4 = pipeClampPlan(base);

    // Resized width/depth/size (drag, typed size, scale, MCP, file load) always snap back to the clamp's own box.
    const resized = canonicalizeShape({ ...base, width: 51, depth: 52, size: 52 });
    expect(resized.width).toBeCloseTo(planM4.width, 6);
    expect(resized.depth).toBeCloseTo(planM4.depth, 6);
    expect(resized.size).toBeCloseTo(Math.max(planM4.width, planM4.depth), 6);
    expect(resized.height).toBeCloseTo(base.height, 6);

    // Height below minHeight is raised to the smallest width that works for the screw and pockets.
    const narrowM4 = canonicalizeShape({ ...base, height: 4 });
    expect(narrowM4.height).toBeCloseTo(10.4, 4);

    const narrowM8 = canonicalizeShape({ ...base, pipeClampScrewSize: "M8", height: 4 });
    expect(narrowM8.height).toBeCloseTo(17.4, 4);
    const planM8 = pipeClampPlan(narrowM8);
    expect(narrowM8.width).toBeCloseTo(planM8.width, 6);
    expect(narrowM8.depth).toBeCloseTo(planM8.depth, 6);

    // Shapes that carry importedMesh, cadBrep or groupedShapes are left alone.
    const withMesh = canonicalizeShape({
      ...base,
      width: 60,
      depth: 70,
      height: 5,
      importedMesh: { positions: [0, 0, 0], baseWidth: 60, baseDepth: 70, baseHeight: 5 },
    });
    expect(withMesh.width).toBe(60);
    expect(withMesh.depth).toBe(70);
    expect(withMesh.height).toBe(5);

    const withBrep = canonicalizeShape({ ...base, width: 61, depth: 71, height: 5, cadBrep: "BREP" });
    expect(withBrep.width).toBe(61);
    expect(withBrep.depth).toBe(71);
    expect(withBrep.height).toBe(5);

    const withGroup = canonicalizeShape({ ...base, width: 62, depth: 72, height: 5, groupedShapes: [base] });
    expect(withGroup.width).toBe(62);
    expect(withGroup.depth).toBe(72);
    expect(withGroup.height).toBe(5);
  });

  it("exposes all pipeClamp settings in MCP", () => {
    const keys = [
      "pipeClampDiameter",
      "pipeClampPlay",
      "pipeClampWall",
      "pipeClampGap",
      "pipeClampScrewSize",
      "pipeClampSinkHead",
      "pipeClampNutPocket",
      "pipeClampParts",
    ] as const;
    for (const key of keys) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["pipeClamp"]);
    }
  });
});
