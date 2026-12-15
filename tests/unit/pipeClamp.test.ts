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
  PIPE_CLAMP_MIN_EAR_MATERIAL,
  PIPE_CLAMP_SCREW_SIZES,
  createPipeClampGeometry,
  normalizePipeClampParts,
  pipeClampFastener,
  pipeClampMesh,
  pipeClampNeedsKernel,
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
      "pipeClampSingleEar",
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

describe("pipe clamp as a wall strap (Discussion #2648)", () => {
  it("normalises pipeClampParts with strap, keeping unknown values as onePiece", () => {
    expect(normalizePipeClampParts("strap")).toBe("strap");
    expect(normalizePipeClampParts("twoHalves")).toBe("twoHalves");
    expect(normalizePipeClampParts("onePiece")).toBe("onePiece");
    expect(normalizePipeClampParts("unknown")).toBe("onePiece");
    expect(normalizePipeClampParts(undefined)).toBe("onePiece");
  });

  it("ignores nut pocket, gap and second pipe, places wall plane tangent at rIn, and computes width/depth and min width", () => {
    const strap = pipeClampPlan({ pipeClampParts: "strap", pipeClampNutPocket: true, pipeClampDiameter2: 32, pipeClampGap: 12 });
    const strapSmallGap = pipeClampPlan({ pipeClampParts: "strap", pipeClampNutPocket: false, pipeClampGap: 0.5 });
    expect(strap.parts).toBe("strap");
    expect(strap.nutPocket).toBe(false);
    expect(strap.nutDepth).toBe(0);
    expect(strap.gap).toBe(0);
    expect(strap.halfGap).toBe(0);
    expect(strap.double).toBe(false);
    expect(strap.rings).toHaveLength(1);
    expect(strap.screwCount).toBe(2);
    expect(strap.earThickness - strap.headDepth).toBeGreaterThanOrEqual(PIPE_CLAMP_MIN_EAR_MATERIAL - 1e-9);
    // Wall plane is tangent to the pipe bore at raw x = +rIn; arch apex is at raw x = -rOut -> width = rOut + rIn.
    expect(strap.width).toBeCloseTo(strap.rOut + strap.rIn, 3);
    expect(strap.depth).toBeCloseTo(2 * strap.earOuterZ, 3);
    expect(strap.xShift).toBeCloseTo((strap.rOut - strap.rIn) / 2, 6);
    expect(strap.zShift).toBeCloseTo(0, 6);
    expect(strap.zScrew - strap.fastener.headDiameter / 2).toBeGreaterThan(strap.rOut);
    expect(pipeClampNeedsKernel({ pipeClampParts: "strap", pipeClampDiameter2: 32 })).toBe(false);

    // Changing pipeClampGap has zero effect on the strap plan or display mesh.
    expect(strap.width).toBeCloseTo(strapSmallGap.width, 6);
    expect(strap.depth).toBeCloseTo(strapSmallGap.depth, 6);
    expect(strap.xShift).toBeCloseTo(strapSmallGap.xShift, 6);
    expect(strap.earThickness).toBeCloseTo(strapSmallGap.earThickness, 6);
    const { mesh: meshA } = pipeClampMesh({ pipeClampParts: "strap", pipeClampGap: 0.5 }, 48);
    const { mesh: meshB } = pipeClampMesh({ pipeClampParts: "strap", pipeClampGap: 18 }, 48);
    expect(meshA.positions).toEqual(meshB.positions);

    // Wall plane sits at x = +rIn + xShift, ear outer face at x = rIn - earThickness + xShift,
    // and counterbore seat sits headDepth inward from the ear outer face (still >= 2 mm before wall plane).
    const xWall = strap.rIn + strap.xShift;
    const xEarOuter = strap.rIn - strap.earThickness + strap.xShift;
    const geomDefault = createPipeClampGeometry({ pipeClampParts: "strap" }, 64);
    geomDefault.computeBoundingBox();
    expect(geomDefault.boundingBox!.max.x).toBeCloseTo(xWall, 4);
    expect(geomDefault.boundingBox!.min.x).toBeCloseTo(-strap.rOut + strap.xShift, 4);
    // Ear hole vertices exist on both the wall plane and the ear outer face.
    const pos = geomDefault.getAttribute("position").array as Float32Array;
    let wallHoleVerts = 0;
    let outerHeadVerts = 0;
    let seatVerts = 0;
    const xSeat = xEarOuter + strap.headDepth;
    for (let i = 0; i < pos.length; i += 3) {
      const vx = pos[i], vy = pos[i + 1], vz = pos[i + 2];
      const dz = Math.abs(vz) - strap.zScrew;
      const dy = vy - strap.yScrew;
      const radial = Math.hypot(dy, dz);
      if (Math.abs(vx - xWall) < 1e-3 && Math.abs(radial - strap.fastener.shaft / 2) < 1e-2) wallHoleVerts += 1;
      if (Math.abs(vx - xEarOuter) < 1e-3 && Math.abs(radial - strap.fastener.headDiameter / 2) < 1e-2) outerHeadVerts += 1;
      if (Math.abs(vx - xSeat) < 1e-3 && Math.abs(radial - strap.fastener.shaft / 2) < 1e-2) seatVerts += 1;
    }
    expect(wallHoleVerts).toBeGreaterThan(0);
    expect(outerHeadVerts).toBeGreaterThan(0);
    expect(seatVerts).toBeGreaterThan(0);
    geomDefault.dispose();

    // Multi-row strap: 2 * screwRows wall screws.
    const multi = pipeClampPlan({ pipeClampParts: "strap", pipeClampScrewRows: 3, height: 60 });
    expect(multi.screwCount).toBe(6);
    expect(multi.screwYs).toHaveLength(3);

    // Minimum width uses counterbore when sinkHead is on, and shaft only when sinkHead is off (never nut pocket).
    const m8PlainStrap = pipeClampPlan({ pipeClampParts: "strap", pipeClampScrewSize: "M8", pipeClampSinkHead: false, pipeClampNutPocket: true, height: 8 });
    const m8PlainClamp = pipeClampPlan({ pipeClampParts: "onePiece", pipeClampScrewSize: "M8", pipeClampSinkHead: false, pipeClampNutPocket: true, height: 8 });
    expect(m8PlainStrap.tooNarrow).toBe(true);
    expect(m8PlainStrap.minHeight).toBeCloseTo(11.4, 4); // M8 shaft 9 + 2 * 1.2
    expect(m8PlainClamp.minHeight).toBeCloseTo(15.8, 4); // M8 nutAcrossFlats 13.4 + 2 * 1.2
    expect(m8PlainStrap.minHeight).toBeLessThan(m8PlainClamp.minHeight);

    const m8SunkStrap = pipeClampPlan({ pipeClampParts: "strap", pipeClampScrewSize: "M8", pipeClampSinkHead: true, height: 8 });
    expect(m8SunkStrap.tooNarrow).toBe(true);
    expect(m8SunkStrap.minHeight).toBeCloseTo(17.4, 4); // M8 headDiameter 15 + 2 * 1.2
  });

  it("builds a single watertight display mesh centred on X and Z across strap variants", () => {
    const cases: Array<[string, PipeClampFields]> = [
      ["default strap", { pipeClampParts: "strap" }],
      ["strap plain holes", { pipeClampParts: "strap", pipeClampSinkHead: false }],
      ["strap ear outer meets arch (-rOut < xEarOuter < 0)", { pipeClampParts: "strap", pipeClampDiameter: 12, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M8", height: 20 }],
      ["strap ear outer at x = 0", { pipeClampParts: "strap", pipeClampDiameter: 12.4, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M4", height: 12 }],
      ["strap small pipe + M8 (xEarOuter <= -rOut)", { pipeClampParts: "strap", pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 2, pipeClampScrewSize: "M8", height: 20 }],
      ["strap 3 rows", { pipeClampParts: "strap", pipeClampScrewRows: 3, height: 60 }],
      ["strap ignores second pipe", { pipeClampParts: "strap", pipeClampDiameter2: 25 }],
    ];
    for (const [label, fields] of cases) {
      expectClosedManifold(fields, label);
      const geom = createPipeClampGeometry(fields, 48);
      expect(openEdges(geom), `${label} open edges`).toBe(0);
      geom.computeBoundingBox();
      const box = geom.boundingBox!;
      expect(Math.abs((box.min.x + box.max.x) / 2), `${label} centred on X`).toBeLessThan(0.05);
      expect(Math.abs((box.min.z + box.max.z) / 2), `${label} centred on Z`).toBeLessThan(0.05);
      geom.dispose();
    }
  });

  it("round-trips strap through .lyl and normalises second pipe to 0 in canonicalizeShape", async () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const shape = canonicalizeShape({
      ...makeShapeFromAsset(asset, 0, 0, 1),
      pipeClampParts: "strap" as const,
      pipeClampDiameter2: 25,
      pipeClampScrewRows: 2,
      height: 30,
    });
    expect(shape.pipeClampParts).toBe("strap");
    expect(shape.pipeClampDiameter2).toBe(0);

    const pack = await exportLylProject({
      projectId: "p-strap",
      projectName: "Wall strap test",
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
    expect(parsed.shapes[0].pipeClampParts).toBe("strap");
    expect(workplaneShapesEqual(shape, parsed.shapes[0])).toBe(true);
  });

  it("supports single-ear wall strap (Discussion #2648): plan, normalizer, counts, bounds, and watertight mesh", async () => {
    const twoEar = pipeClampPlan({ pipeClampParts: "strap" });
    const oneEar = pipeClampPlan({ pipeClampParts: "strap", pipeClampSingleEar: true });
    expect(twoEar.singleEar).toBe(false);
    expect(oneEar.singleEar).toBe(true);
    expect(oneEar.screwCount).toBe(1);
    expect(oneEar.width).toBeCloseTo(twoEar.width, 4);
    expect(oneEar.xShift).toBeCloseTo(twoEar.xShift, 4);
    expect(oneEar.depth).toBeCloseTo(oneEar.rOut + oneEar.earOuterZ, 3);
    expect(oneEar.depth).toBeLessThan(twoEar.depth);
    expect(oneEar.zShift).toBeCloseTo(-(oneEar.earOuterZ - oneEar.rOut) / 2, 4);

    // Other modes ignore pipeClampSingleEar.
    for (const parts of ["onePiece", "twoHalves"] as const) {
      const base = pipeClampPlan({ pipeClampParts: parts });
      const withFlag = pipeClampPlan({ pipeClampParts: parts, pipeClampSingleEar: true });
      expect(withFlag.singleEar).toBe(false);
      expect(withFlag.depth).toBeCloseTo(base.depth, 4);
      expect(withFlag.screwCount).toBe(base.screwCount);
    }

    // Multi-row single-ear strap: 1 * screwRows wall screws.
    const multi = pipeClampPlan({ pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampScrewRows: 2, height: 40 });
    expect(multi.screwCount).toBe(2);
    expect(multi.screwYs).toHaveLength(2);

    // Hole vertices sit only on the +Z ear, none on the -Z side.
    const xWall = oneEar.rIn + oneEar.xShift;
    const geom = createPipeClampGeometry({ pipeClampParts: "strap", pipeClampSingleEar: true }, 64);
    const pos = geom.getAttribute("position").array as Float32Array;
    let posZHoleVerts = 0;
    let negZHoleVerts = 0;
    const screwZPos = oneEar.zScrew + oneEar.zShift;
    const screwZNeg = -oneEar.zScrew + oneEar.zShift;
    for (let i = 0; i < pos.length; i += 3) {
      const vx = pos[i], vy = pos[i + 1], vz = pos[i + 2];
      if (Math.abs(vx - xWall) < 1e-3) {
        if (Math.abs(Math.hypot(vy - oneEar.yScrew, vz - screwZPos) - oneEar.fastener.shaft / 2) < 1e-2) posZHoleVerts += 1;
        if (Math.abs(Math.hypot(vy - oneEar.yScrew, vz - screwZNeg) - oneEar.fastener.shaft / 2) < 1e-2) negZHoleVerts += 1;
      }
    }
    expect(posZHoleVerts).toBeGreaterThan(0);
    expect(negZHoleVerts).toBe(0);
    geom.dispose();

    // Closed manifold and centred on X and Z across all xEarOuter transitions.
    const cases: Array<[string, PipeClampFields]> = [
      ["single-ear default", { pipeClampParts: "strap", pipeClampSingleEar: true }],
      ["single-ear plain hole", { pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampSinkHead: false }],
      ["single-ear ear outer meets arch (-rOut < xEarOuter < 0)", { pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampDiameter: 12, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M8", height: 20 }],
      ["single-ear ear outer at x = 0", { pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampDiameter: 12.4, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M4", height: 12 }],
      ["single-ear small pipe + M8 (xEarOuter <= -rOut)", { pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampScrewSize: "M8", height: 20 }],
      ["single-ear 2 rows", { pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampScrewRows: 2, height: 40 }],
    ];
    for (const [label, fields] of cases) {
      expectClosedManifold(fields, label);
      const g = createPipeClampGeometry(fields, 48);
      expect(openEdges(g), `${label} open edges`).toBe(0);
      g.computeBoundingBox();
      const box = g.boundingBox!;
      const p = pipeClampPlan(fields);
      expect(Math.abs((box.min.x + box.max.x) / 2), `${label} centred on X`).toBeLessThan(0.05);
      expect(Math.abs((box.min.z + box.max.z) / 2), `${label} centred on Z`).toBeLessThan(0.05);
      expect(box.max.z - box.min.z, `${label} depth`).toBeCloseTo(p.depth, 1);
      g.dispose();
    }

    // Round-trip through .lyl preserves pipeClampSingleEar.
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const shape = canonicalizeShape({
      ...makeShapeFromAsset(asset, 0, 0, 1),
      pipeClampParts: "strap" as const,
      pipeClampSingleEar: true,
    });
    expect(shape.pipeClampSingleEar).toBe(true);
    const pack = await exportLylProject({
      projectId: "p-strap-one",
      projectName: "Single-ear strap test",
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
    expect(parsed.shapes[0].pipeClampSingleEar).toBe(true);
    expect(workplaneShapesEqual(shape, parsed.shapes[0])).toBe(true);
  });
});

describe("pipe clamp as a P-clip (Discussion #2648)", () => {
  it("normalises pClip and computes plan geometry, gap cap, least height and screw length", () => {
    expect(normalizePipeClampParts("pClip")).toBe("pClip");
    const plan = pipeClampPlan({ pipeClampParts: "pClip" });
    expect(plan.parts).toBe("pClip");
    expect(plan.double).toBe(false);
    expect(plan.sinkHead).toBe(false);
    expect(plan.nutPocket).toBe(false);
    expect(plan.singleEar).toBe(false);
    expect(plan.spacer).toBeNull();
    expect(plan.gap).toBe(3);
    expect(plan.xShift).toBe(0);
    expect(plan.width).toBeCloseTo(2 * plan.rOut, 3);
    expect(plan.zScrew).toBeCloseTo(plan.rOut + plan.fastener.headDiameter / 2 + 0.5, 6);
    expect(plan.earOuterZ).toBeCloseTo(plan.zScrew + 6, 6);
    expect(plan.tabCornerRadius).toBeCloseTo(6, 6);
    expect(plan.depth).toBeCloseTo(plan.earOuterZ + plan.rOut, 3);
    expect(plan.screwCount).toBe(1);
    // 2 * 4 + 3 = 11 -> next ISO length 12.
    expect(plan.screwLength).toBe(12);

    // Gap is capped at rIn so the upper tab never passes the middle of the ring.
    const capped = pipeClampPlan({ pipeClampParts: "pClip", pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampGap: 20 });
    expect(capped.gap).toBeCloseTo(capped.rIn, 6);

    // Least height: 1 row uses shaft, 2+ rows use headDiameter so heads fit side by side.
    const oneRow = pipeClampPlan({ pipeClampParts: "pClip", pipeClampScrewSize: "M4", pipeClampScrewRows: 1, height: 1 });
    expect(oneRow.minHeight).toBeCloseTo(Math.ceil((oneRow.fastener.shaft + 2 * 1.2) * 10) / 10, 6);
    const twoRows = pipeClampPlan({ pipeClampParts: "pClip", pipeClampScrewSize: "M4", pipeClampScrewRows: 2, height: 1 });
    expect(twoRows.minHeight).toBeCloseTo(Math.ceil((2 * twoRows.fastener.headDiameter + 3 * 1.2) * 10) / 10, 6);
    expect(twoRows.screwCount).toBe(2);

    // Ignored fields do not alter the plan.
    const ignored = pipeClampPlan({
      pipeClampParts: "pClip",
      pipeClampDiameter2: 30,
      pipeClampSinkHead: true,
      pipeClampNutPocket: true,
      pipeClampSingleEar: true,
      pipeClampSpacer: true,
      pipeClampSpacerThickness: 12,
    });
    expect(ignored.double).toBe(false);
    expect(ignored.sinkHead).toBe(false);
    expect(ignored.nutPocket).toBe(false);
    expect(ignored.singleEar).toBe(false);
    expect(ignored.spacer).toBeNull();
    expect(ignored.width).toBe(plan.width);
    expect(ignored.depth).toBe(plan.depth);
    expect(ignored.height).toBe(plan.height);
  });

  it("builds a closed 2-manifold mesh with no material inside the bore across the parameter grid", () => {
    const cases: Array<[string, PipeClampFields]> = [
      ["default", { pipeClampParts: "pClip" }],
      ["smallest pipe, thin wall, gap capped", { pipeClampParts: "pClip", pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 20, pipeClampScrewSize: "M3" }],
      ["smallest pipe, thick wall, M8, gap capped", { pipeClampParts: "pClip", pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 20, pipeClampGap: 20, pipeClampScrewSize: "M8" }],
      ["largest pipe, thin wall", { pipeClampParts: "pClip", pipeClampDiameter: 200, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 5, pipeClampScrewSize: "M6" }],
      ["largest pipe, thick wall, slots on", { pipeClampParts: "pClip", pipeClampDiameter: 200, pipeClampPlay: 0, pipeClampWall: 20, pipeClampGap: 10, pipeClampSlots: true, pipeClampSlotDepth: 12 }],
      ["1 row at minHeight", { pipeClampParts: "pClip", pipeClampScrewRows: 1, height: 1 }],
      ["3 rows", { pipeClampParts: "pClip", pipeClampScrewRows: 3, height: 40 }],
      ["default with flexible slots", { pipeClampParts: "pClip", pipeClampSlots: true }],
      ["large pipe with flexible slots and 3 rows", { pipeClampParts: "pClip", pipeClampDiameter: 60, pipeClampWall: 5, pipeClampSlots: true, pipeClampScrewRows: 3, height: 40 }],
      ["stored second pipe ignored", { pipeClampParts: "pClip", pipeClampDiameter2: 25 }],
    ];

    for (const [label, fields] of cases) {
      expectClosedManifold(fields, label);
      const plan = pipeClampPlan(fields);
      const geometry = createPipeClampGeometry(fields, 48);
      expect(openEdges(geometry), `${label} open edges`).toBe(0);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const sagitta = plan.rOut * (1 - Math.cos(Math.PI / 48)) + 0.05;
      expect(box.min.y, `${label} min y`).toBeCloseTo(0, 4);
      expect(box.max.y, `${label} max y`).toBeCloseTo(plan.height, 4);
      expect(Math.abs((box.min.x + box.max.x) / 2), `${label} centred X`).toBeLessThan(sagitta);
      expect(Math.abs((box.min.z + box.max.z) / 2), `${label} centred Z`).toBeLessThan(sagitta);
      expect(Math.abs(box.max.x - box.min.x - plan.width), `${label} width`).toBeLessThan(2 * sagitta);
      expect(Math.abs(box.max.z - box.min.z - plan.depth), `${label} depth`).toBeLessThan(2 * sagitta);

      // No material at a radius below rIn anywhere (pipe must always fit cleanly).
      const pos = geometry.getAttribute("position").array as Float32Array;
      for (let i = 0; i < pos.length; i += 3) {
        const rawX = pos[i] - plan.xShift;
        const rawZ = pos[i + 2] - plan.zShift;
        expect(Math.hypot(rawX, rawZ), `${label} vertex inside bore`).toBeGreaterThanOrEqual(plan.rIn - 1e-3);
      }
      geometry.dispose();
    }
  });

  it("round-trips pClip and stored settings through .lyl", async () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const shape = canonicalizeShape({
      ...makeShapeFromAsset(asset, 0, 0, 1),
      pipeClampParts: "pClip" as const,
      pipeClampDiameter2: 18,
      pipeClampSinkHead: true,
      pipeClampNutPocket: true,
      pipeClampSingleEar: true,
      pipeClampSpacer: true,
    });
    expect(shape.pipeClampParts).toBe("pClip");
    expect(shape.pipeClampDiameter2).toBe(18);
    const pack = await exportLylProject({
      projectId: "p-pclip",
      projectName: "P-clip test",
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
    expect(parsed.shapes[0].pipeClampParts).toBe("pClip");
    expect(parsed.shapes[0].pipeClampDiameter2).toBe(18);
    expect(workplaneShapesEqual(shape, parsed.shapes[0])).toBe(true);
  });
});
