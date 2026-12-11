import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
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
      "pipeClampDiameter2",
      "pipeClampScrewRows",
    ] as const;
    for (const key of keys) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["pipeClamp"]);
    }
  });
});

/** Closed directed mesh edges: every edge of the geometry is met once each way. */
function openEdges(geometry: ReturnType<typeof createPipeClampGeometry>) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const key = (at: number) => `${Math.round(p[at] * 1e3)},${Math.round(p[at + 1] * 1e3)},${Math.round(p[at + 2] * 1e3)}`;
  const count = new Map<string, number>();
  for (let t = 0; t < p.length; t += 9) {
    const ids = [key(t), key(t + 3), key(t + 6)];
    for (let e = 0; e < 3; e += 1) {
      const edge = `${ids[e]}|${ids[(e + 1) % 3]}`;
      count.set(edge, (count.get(edge) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, n] of count) {
    const [from, to] = edge.split("|");
    if ((count.get(`${to}|${from}`) ?? 0) !== n) open += 1;
  }
  return open;
}

describe("pipe clamp with screws side by side (Discussion #2613)", () => {
  it("keeps one screw as before and spreads several evenly along the width", () => {
    expect(pipeClampPlan({}).screwYs).toEqual([6]);
    expect(pipeClampPlan({}).screwRows).toBe(1);
    const plan = pipeClampPlan({ pipeClampScrewRows: 3, height: 60 });
    expect(plan.screwYs).toHaveLength(3);
    const gaps = [plan.screwYs[0], plan.screwYs[1] - plan.screwYs[0], plan.screwYs[2] - plan.screwYs[1], plan.height - plan.screwYs[2]];
    expect(gaps[1]).toBeCloseTo(gaps[2], 6);
    expect(gaps[0]).toBeCloseTo(gaps[3], 6);
    expect(plan.screwCount).toBe(3);
    expect(pipeClampPlan({ pipeClampScrewRows: 3, pipeClampParts: "twoHalves" }).screwCount).toBe(6);
  });

  it("grows the width to hold the screws and keeps the material between them", () => {
    const one = pipeClampPlan({});
    const four = pipeClampPlan({ pipeClampScrewRows: 4, height: 10 });
    expect(four.tooNarrow).toBe(true);
    expect(four.height).toBeGreaterThan(one.height * 3);
    const pocket = Math.max(four.fastener.shaft, four.fastener.headDiameter, four.fastener.nutAcrossFlats);
    for (let k = 1; k < 4; k += 1) expect(four.screwYs[k] - four.screwYs[k - 1] - pocket).toBeGreaterThanOrEqual(1.2 - 1e-6);
    expect(four.screwYs[0] - pocket / 2).toBeGreaterThanOrEqual(1.2 - 1e-6);
  });

  it("builds a closed body with every screw hole, one piece and two halves", () => {
    for (const parts of ["onePiece", "twoHalves"] as const) {
      const fields = { pipeClampParts: parts, pipeClampScrewRows: 3, height: 60 } as const;
      const { mesh } = pipeClampMesh(fields, 48);
      mesh.orient();
      expect(mesh.volume()).toBeGreaterThan(0);
      const geometry = createPipeClampGeometry(fields, 48);
      expect(openEdges(geometry), parts).toBe(0);
      const single = createPipeClampGeometry({ pipeClampParts: parts, height: 60 }, 48);
      // Three screws' holes and pockets take material off.
      const volume = (g: typeof geometry) => {
        const p = g.getAttribute("position").array as Float32Array;
        let v = 0;
        for (let t = 0; t < p.length; t += 9) {
          v += (p[t] * (p[t + 4] * p[t + 8] - p[t + 5] * p[t + 7]) - p[t + 1] * (p[t + 3] * p[t + 8] - p[t + 5] * p[t + 6]) + p[t + 2] * (p[t + 3] * p[t + 7] - p[t + 4] * p[t + 6])) / 6;
        }
        return Math.abs(v);
      };
      expect(volume(geometry)).toBeLessThan(volume(single));
    }
  });
});

describe("pipe clamp for two pipes (Discussion #2613)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("is one pipe unless a second diameter is given", () => {
    expect(pipeClampPlan({}).double).toBe(false);
    expect(pipeClampPlan({ pipeClampDiameter2: 0 }).double).toBe(false);
    expect(pipeClampPlan({ pipeClampDiameter2: -3 }).double).toBe(false);
    expect(pipeClampPlan({ pipeClampDiameter2: 2 }).rings[1].pipeDiameter).toBe(4);
    expect(pipeClampPlan({ pipeClampDiameter2: 500 }).rings[1].pipeDiameter).toBe(200);
  });

  it("puts the rings side by side with one wall between the bores and the ears at the two ends", () => {
    const plan = pipeClampPlan({ pipeClampDiameter2: 32 });
    const [a, b] = plan.rings;
    expect(plan.double).toBe(true);
    expect(plan.screwCount).toBe(2);
    expect(b.centerZ - a.centerZ - a.rIn - b.rIn).toBeCloseTo(plan.wall, 6);
    expect(a.direction).toBe(-1);
    expect(b.direction).toBe(1);
    expect(plan.depth).toBeCloseTo(a.earOuterZ + b.centerZ + b.earOuterZ, 2);
    expect(plan.width).toBeGreaterThanOrEqual(2 * b.rOut - 1e-6);
  });

  it("builds a closed body of the planned size, one piece and two halves, with different diameters and rows", () => {
    for (const parts of ["onePiece", "twoHalves"] as const) {
      for (const extra of [{}, { pipeClampDiameter2: 10, pipeClampScrewRows: 2, height: 40 }, { pipeClampDiameter2: 60, pipeClampWall: 8 }]) {
        const fields = { pipeClampDiameter: 25, pipeClampDiameter2: 25, pipeClampParts: parts, ...extra } as const;
        const plan = pipeClampPlan(fields);
        const geometry = createPipeClampGeometry(fields, 48);
        expect(openEdges(geometry), `${parts} ${JSON.stringify(extra)}`).toBe(0);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;
        expect(box.min.y).toBeCloseTo(0, 4);
        expect(box.max.y).toBeCloseTo(plan.height, 4);
        expect(Math.abs(box.max.z - box.min.z - plan.depth)).toBeLessThan(0.2);
        expect(Math.abs(box.max.x - box.min.x - plan.width)).toBeLessThan(0.2);
      }
    }
  });

  /** How many separate pieces the geometry falls into (vertices at the same place are one). */
  function pieces(geometry: ReturnType<typeof createPipeClampGeometry>) {
    const p = geometry.getAttribute("position").array as Float32Array;
    const ids = new Map<string, number>();
    const parent: number[] = [];
    const find = (a: number): number => (parent[a] === a ? a : (parent[a] = find(parent[a])));
    const id = (at: number) => {
      const key = `${Math.round(p[at] * 1e3)},${Math.round(p[at + 1] * 1e3)},${Math.round(p[at + 2] * 1e3)}`;
      if (!ids.has(key)) {
        ids.set(key, parent.length);
        parent.push(parent.length);
      }
      return ids.get(key)!;
    };
    for (let t = 0; t < p.length; t += 9) {
      const a = id(t), b = id(t + 3), c = id(t + 6);
      parent[find(b)] = find(a);
      parent[find(c)] = find(a);
    }
    return new Set(parent.map((_, i) => find(i))).size;
  }

  it("keeps the ears on the rings where they are wider than a small ring (Antigravity round 1)", () => {
    for (const extra of [{ pipeClampDiameter: 4, pipeClampDiameter2: 4, pipeClampWall: 1.2, pipeClampScrewSize: "M8" as const }, { pipeClampDiameter: 4, pipeClampDiameter2: 200, pipeClampWall: 1.2, pipeClampScrewSize: "M8" as const }, { pipeClampDiameter: 25, pipeClampDiameter2: 8, pipeClampWall: 2, pipeClampGap: 8, pipeClampScrewSize: "M8" as const }]) {
      expect(pieces(createPipeClampGeometry({ ...extra, pipeClampParts: "onePiece" }, 48)), JSON.stringify(extra)).toBe(1);
      expect(pieces(createPipeClampGeometry({ ...extra, pipeClampParts: "twoHalves" }, 48)), JSON.stringify(extra)).toBe(2);
    }
  });

  it("keeps the two halves of a clamp for two pipes joined across the waist whatever the gap (Antigravity round 1)", () => {
    for (const extra of [{ pipeClampGap: 16 }, { pipeClampWall: 2, pipeClampGap: 12 }, { pipeClampDiameter: 10, pipeClampDiameter2: 10, pipeClampWall: 1.2, pipeClampGap: 6 }]) {
      const fields = { pipeClampDiameter: 25, pipeClampDiameter2: 25, pipeClampParts: "twoHalves" as const, ...extra };
      expect(pipeClampPlan(fields).gap).toBeLessThan(extra.pipeClampGap);
      expect(pieces(createPipeClampGeometry(fields, 48)), JSON.stringify(extra)).toBe(2);
    }
  });

  it("holds the two halves apart by the gap along the whole body", () => {
    const geometry = createPipeClampGeometry({ pipeClampDiameter2: 25, pipeClampParts: "twoHalves", pipeClampGap: 3 }, 48);
    const p = geometry.getAttribute("position").array as Float32Array;
    let nearGap = 0;
    for (let at = 0; at < p.length; at += 3) if (Math.abs(p[at]) < 1.5 - 1e-3) nearGap += 1;
    expect(nearGap).toBe(0);
  });

  it("keeps a clamp for two pipes through a saved project", () => {
    const shape = makeShapeFromAsset(toolbarShapeAssets.find((item) => item.id === "pipeClamp")!, undefined, { pipeClampDiameter2: 16, pipeClampScrewRows: 2 });
    expect(shape.pipeClampDiameter2).toBe(16);
    expect(shape.pipeClampScrewRows).toBe(2);
    expect(shape.width).toBeCloseTo(pipeClampPlan(shape).width, 2);
    expect(shape.depth).toBeCloseTo(pipeClampPlan(shape).depth, 2);
    expect(shape.height).toBeCloseTo(pipeClampPlan(shape).height, 2);
  });
});
