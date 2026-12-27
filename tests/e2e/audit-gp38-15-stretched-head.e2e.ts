import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {
      ready = null;
      raw = null;
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let kernel: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let cadModifierProfileForShape: typeof import("@/lib/cadProfileExtrusion").cadModifierProfileForShape;
let profileExtrusionSolid: typeof import("@/lib/cadProfileSolid").profileExtrusionSolid;
let applyCadTransform: typeof import("@/lib/cadModifierRuntime").applyCadTransform;
let shellSolid: typeof import("@/lib/cadShell").shellSolid;
let meshForShape: typeof import("@/lib/editorMeshCore").meshForShape;
let sceneShape: typeof import("@/lib/shapeCatalog").sceneShape;
let canonicalizeShape: typeof import("@/lib/workplaneShapes").canonicalizeShape;

beforeAll(async () => {
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  kernel = brepKernel.occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ cadModifierProfileForShape } = await import("@/lib/cadProfileExtrusion"));
  ({ profileExtrusionSolid } = await import("@/lib/cadProfileSolid"));
  ({ applyCadTransform } = await import("@/lib/cadModifierRuntime"));
  ({ shellSolid } = await import("@/lib/cadShell"));
  ({ meshForShape } = await import("@/lib/editorMeshCore"));
  ({ sceneShape } = await import("@/lib/shapeCatalog"));
  ({ canonicalizeShape } = await import("@/lib/workplaneShapes"));
});

function drawnMeshVolume(shape: WorkplaneShape): number {
  const mesh = meshForShape(shape);
  const { vertices, faces } = mesh;
  let six = 0;
  for (const face of faces) {
    const [a, b, c] = [vertices[face[0]], vertices[face[1]], vertices[face[2]]];
    six += a[0] * (b[1] * c[2] - b[2] * c[1])
      - a[1] * (b[0] * c[2] - b[2] * c[0])
      + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return Math.abs(six / 6);
}

function edgeMidAndLength(k: OcctKernel, edge: ShapeHandle) {
  const range = k.curveParameters(edge) as { first: number; last: number };
  const mid = k.curvePointAtParam(edge, (range.first + range.last) / 2);
  const len = k.curveLength(edge);
  return { mid, len };
}

function makeHead(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const width = overrides.width ?? 150;
  const depth = overrides.depth ?? 190;
  const height = overrides.height ?? 230;
  return canonicalizeShape(sceneShape({
    name: "Head",
    kind: "head",
    color: "#d9a066",
    headCrown: 0.45,
    headJaw: 0.72,
    headNeck: 0.62,
    headTop: 0,
    headNeckStraight: true,
    ...overrides,
    width,
    depth,
    height,
    size: overrides.size ?? Math.max(width, depth),
  }));
}

describe("Audit gp38-15: stretched oval head stays valid in STEP and accepts fillet/chamfer", () => {
  it("leaves unstretched default head (width < depth) bit-identical", async () => {
    const head = makeHead();
    expect(head.width).toBe(150);
    expect(head.depth).toBe(190);
    expect(head.height).toBe(230);

    const profile = cadModifierProfileForShape(head, { single: true });
    expect(profile).not.toBeNull();
    expect(profile!.transform).toBeUndefined();

    const mark = kernel.checkpoint();
    try {
      const solid = applyCadTransform(kernel, profileExtrusionSolid(kernel, profile!), profile!.transform);
      expect(kernel.isValid(solid)).toBe(true);
      const edges = kernel.getSubShapes(solid, "edge");
      expect(edges).toHaveLength(3);
      const e0 = edgeMidAndLength(kernel, edges[0]);
      expect(e0.mid.y).toBeCloseTo(0, 2);
      expect(e0.len).toBeCloseTo(332.27, 1);

      const filleted = kernel.fillet(solid, [edges[0]], 1);
      expect(kernel.isValid(filleted)).toBe(true);
      const chamfered = kernel.chamfer(solid, [edges[0]], 1);
      expect(kernel.isValid(chamfered)).toBe(true);

      const exp = await exportShapesToStep([head]);
      const back = kernel.importStep(await exp.blob.text());
      expect(kernel.isValid(back)).toBe(true);
      const drawn = drawnMeshVolume(head);
      const stepVol = Math.abs(kernel.getVolume(back));
      expect(Math.abs(stepVol - drawn) / drawn).toBeLessThan(0.005);
    } finally {
      kernel.releaseSince(mark);
    }
  }, 60000);

  it("exports valid STEP within 0.5% volume for stretched wide heads", async () => {
    const cases: Array<{ label: string; shape: WorkplaneShape }> = [
      { label: "stretched (195x152x253)", shape: makeHead({ width: 195, depth: 152, height: 253 }) },
      { label: "stretched+turned+mirrorX", shape: makeHead({ width: 195, depth: 152, height: 253, rotation: 35, rotationX: 20, mirrorX: true }) },
      { label: "stretched+mirrorY", shape: makeHead({ width: 195, depth: 152, height: 253, mirrorY: true }) },
      { label: "mild-wide (152x150x230)", shape: makeHead({ width: 152, depth: 150, height: 230 }) },
      { label: "flat-top (headTop=0.3)", shape: makeHead({ width: 195, depth: 152, height: 253, headTop: 0.3 }) },
    ];

    for (const tc of cases) {
      const mark = kernel.checkpoint();
      try {
        const drawn = drawnMeshVolume(tc.shape);
        const exp = await exportShapesToStep([tc.shape]);
        const back = kernel.importStep(await exp.blob.text());
        expect(kernel.isValid(back), `${tc.label}: STEP read-back valid`).toBe(true);
        const stepVol = Math.abs(kernel.getVolume(back));
        expect(Math.abs(stepVol - drawn) / drawn, `${tc.label}: STEP volume within 0.5%`).toBeLessThan(0.005);
      } finally {
        kernel.releaseSince(mark);
      }
    }
  }, 60000);

  it("accepts fillet, chamfer, and hollow on stretched wide heads", () => {
    const cases: Array<{ label: string; shape: WorkplaneShape; checkHollow?: boolean }> = [
      { label: "stretched (195x152x253)", shape: makeHead({ width: 195, depth: 152, height: 253 }), checkHollow: true },
      { label: "stretched+turned+mirrorX", shape: makeHead({ width: 195, depth: 152, height: 253, rotation: 35, rotationX: 20, mirrorX: true }) },
      { label: "mild-wide (152x150x230)", shape: makeHead({ width: 152, depth: 150, height: 230 }) },
      { label: "flat-top (headTop=0.3)", shape: makeHead({ width: 195, depth: 152, height: 253, headTop: 0.3 }) },
    ];

    for (const tc of cases) {
      const mark = kernel.checkpoint();
      try {
        const profile = cadModifierProfileForShape(tc.shape, { single: true });
        expect(profile, tc.label).not.toBeNull();
        const solid = applyCadTransform(kernel, profileExtrusionSolid(kernel, profile!), profile!.transform);
        expect(kernel.isValid(solid), `${tc.label}: solid valid`).toBe(true);

        const edges = kernel.getSubShapes(solid, "edge");
        expect(edges.length, `${tc.label}: edge count`).toBeGreaterThanOrEqual(3);
        const filleted = kernel.fillet(solid, [edges[0]], 1);
        expect(kernel.isValid(filleted), `${tc.label}: fillet valid`).toBe(true);
        const chamfered = kernel.chamfer(solid, [edges[0]], 1);
        expect(kernel.isValid(chamfered), `${tc.label}: chamfer valid`).toBe(true);

        if (tc.checkHollow) {
          const hollowed = shellSolid(kernel, solid, 3, "bottom", "round");
          expect(kernel.isValid(hollowed), `${tc.label}: hollow valid`).toBe(true);
        }
      } finally {
        kernel.releaseSince(mark);
      }
    }
  }, 60000);

  it("keeps seam and edge numbering unchanged on wide stretched heads that worked before", () => {
    const oldNeck = makeHead({ width: 195, depth: 152, height: 253, headNeckStraight: false });
    const profile = cadModifierProfileForShape(oldNeck, { single: true });
    expect(profile).not.toBeNull();
    const mark = kernel.checkpoint();
    try {
      const solid = applyCadTransform(kernel, profileExtrusionSolid(kernel, profile!), profile!.transform);
      expect(kernel.isValid(solid)).toBe(true);
      const edges = kernel.getSubShapes(solid, "edge");
      expect(edges).toHaveLength(3);
      const e0 = edgeMidAndLength(kernel, edges[0]);
      const e1 = edgeMidAndLength(kernel, edges[1]);
      const e2 = edgeMidAndLength(kernel, edges[2]);
      expect(e0.mid.x).toBeCloseTo(-60.45, 1);
      expect(e0.mid.y).toBeCloseTo(0, 2);
      expect(e0.len).toBeCloseTo(339.24, 1);
      expect(e1.mid.x).toBeCloseTo(97.35, 1);
      expect(e1.mid.z).toBeCloseTo(0, 2);
      expect(e2.mid.y).toBeCloseTo(253, 2);
    } finally {
      kernel.releaseSince(mark);
    }
  }, 60000);

  it("keeps the edge numbers of a group with a wide head in it: there the head is lofted as before", () => {
    // Cut through by a bar, the turned loft gave the same edges in another order; saved fillets of the group name them.
    const head = makeHead({ width: 235.5, depth: 230.5, height: 276, headNeckStraight: false, headJaw: 0.84, headNeck: 1 });
    const profile = cadModifierProfileForShape(head)!;
    expect(profile.transform).toBeUndefined();
    const arc = profile.loops[0].segments[0] as { rx: number; rz: number };
    expect(arc.rx).toBeGreaterThan(arc.rz);
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(src.match(/cadModifierProfileForShape\((?:shape|partShape), \{ single: sourceParts\.length === 1 \}\)/g)).toHaveLength(2);
  });
});
