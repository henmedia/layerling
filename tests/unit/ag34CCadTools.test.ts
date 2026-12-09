import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { cadTreatmentLostFaces } from "@/lib/cadLostFaces";
import { cadFlatFaceMeshStraysFromOutline } from "@/lib/cadFaceOutline";
import { lidNeckFitPatch } from "@/lib/lidTool";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 34, fork C: the lost-face check of the edge tool asked by position (8), the flat-face check stopping
 * past its limit (8), a STEP tree that refers back to itself (13), and the neck fit keeping to round tubes (4.4).
 */

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
let cad: OcctKernel;

beforeAll(async () => {
  const { OcctKernel } = await import("occt-wasm");
  cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") } as Parameters<typeof OcctKernel.init>[0]);
}, 120_000);

/** A sphere of flat triangles as an OCCT solid: every triangle a face of its own. */
function meshSphere(radius: number, segments: number, rings: number): ShapeHandle {
  const points: number[][] = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const theta = (ring / rings) * Math.PI;
    for (let segment = 0; segment < segments; segment += 1) {
      const phi = (segment / segments) * Math.PI * 2;
      points.push([radius * Math.sin(theta) * Math.cos(phi), radius * Math.cos(theta), radius * Math.sin(theta) * Math.sin(phi)]);
    }
  }
  const at = (ring: number, segment: number) => (ring === 0 ? 0 : ring === rings ? rings * segments : ring * segments + (segment % segments));
  const triangles: number[][] = [];
  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = at(ring, segment);
      const b = at(ring + 1, segment);
      const c = at(ring + 1, segment + 1);
      const d = at(ring, segment + 1);
      if (ring > 0) triangles.push([a, b, d]);
      if (ring < rings - 1) triangles.push([d, b, c]);
    }
  }
  const lines = ["solid s"];
  for (const triangle of triangles) {
    lines.push("facet normal 0 0 0", "outer loop", ...triangle.map((index) => `vertex ${points[index].join(" ")}`), "endloop", "endfacet");
  }
  lines.push("endsolid s");
  const imported = cad.importStl(lines.join("\n"));
  return cad.sewAndSolidify(cad.getSubShapes(imported, "face"), 1e-4);
}

describe("the lost-face check asked by position (round 34, 8)", () => {
  it("counts as the hash-based check did, on a box, a rounded tray and a mesh sphere", () => {
    const cases: Array<{ solid: ShapeHandle; edges: number[]; result: ShapeHandle; reach: number }> = [];
    // A box with one edge filleted.
    const box = cad.makeBox(20, 10, 30);
    const boxEdges = cad.getSubShapes(box, "edge");
    cases.push({ solid: box, edges: [0], result: cad.fillet(box, [boxEdges[0]], 1), reach: 1.25 });
    // A box cut by another: the faces it removed are lost unless near the edges.
    cases.push({ solid: box, edges: [3, 5], result: cad.cut(box, cad.translate(cad.makeBox(30, 4, 8), -5, 8, -1)), reach: 0.5 });
    // A tray rounded at its four upright corners: the top rim runs on smoothly round them.
    const tray = cad.fillet(box, cad.getSubShapes(box, "edge").filter((edge) => {
      const range = cad.curveParameters(edge);
      const a = cad.curvePointAtParam(edge, range.first);
      const b = cad.curvePointAtParam(edge, range.last);
      return Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6;
    }), 3);
    cases.push({ solid: tray, edges: [1], result: cad.translate(cad.makeBox(1, 1, 1), 100, 0, 0), reach: 1 });
    cases.push({ solid: tray, edges: [2, 7], result: tray, reach: 1 });
    // A sphere of 1,200 flat faces against a sphere cut open.
    const sphere = meshSphere(10, 40, 31);
    const sphereEdges = cad.getSubShapes(sphere, "edge").length;
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cutSphere = cad.cut(sphere, cad.translate(cad.makeBox(30, 30, 30), -15, 4, -15));
    for (let trial = 0; trial < 6; trial += 1) {
      const picked = Array.from({ length: 1 + Math.floor(random() * 4) }, () => Math.floor(random() * sphereEdges));
      cases.push({ solid: sphere, edges: picked, result: trial % 2 ? cutSphere : sphere, reach: random() * 3 });
    }
    const counts = cases.map(({ solid, edges, result, reach }) => {
      const all = cad.getSubShapes(solid, "edge");
      return cadTreatmentLostFaces(cad, solid, edges.map((index) => all[index]), result, reach);
    });
    // The counts the hash-based check gave for the same cases (compared side by side when this was built).
    expect(counts).toEqual([0, 0, 6, 0, 0, 920, 0, 898, 0, 856]);
  }, 120_000);

  it("falls back to the hashes for an edge that is not the solid's own", () => {
    const box = cad.makeBox(10, 10, 10);
    const other = cad.getSubShapes(cad.makeBox(5, 5, 5), "edge")[0];
    expect(cadTreatmentLostFaces(cad, box, [other], box, 1)).toBe(0);
  });

  it("says no past 600 flat faces without asking the rest, as before", () => {
    const sphere = meshSphere(10, 40, 31);
    expect(cad.getSubShapes(sphere, "face").length).toBeGreaterThan(600);
    const surfaceType = vi.spyOn(cad, "surfaceType");
    expect(cadFlatFaceMeshStraysFromOutline(cad, sphere)).toBe(false);
    expect(surfaceType.mock.calls.length).toBe(601);
    surfaceType.mockRestore();
    // A box's flat faces are judged as before.
    expect(cadFlatFaceMeshStraysFromOutline(cad, cad.makeBox(10, 20, 30))).toBe(false);
  }, 120_000);
});

describe("a STEP tree that refers back to itself (round 34, 13)", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/brepKernel");
    vi.resetModules();
  });

  async function readWith(children: (label: number) => number[], referred: (label: number) => number | null) {
    vi.resetModules();
    const getLabelInfo = vi.fn((label: number) => ({ isComponent: referred(label) !== null, name: `n${label}`, hasColor: false }));
    const doc = {
      getRoots: () => [1],
      getLabelInfo,
      getReferredLabel: (label: number) => referred(label),
      getLocation: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      getChildren: (label: number) => children(label),
      close: vi.fn(),
    };
    const kernel = { importXCAFFromSTEP: () => doc, release: vi.fn(), getSubShapes: () => [] };
    vi.doMock("@/lib/brepKernel", () => ({ loadBrepWithOcct: async () => undefined, occtKernel: () => kernel, dropOcctKernel: vi.fn() }));
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    const result = await importedStepFileWithXcaf("loop.step", new TextEncoder().encode("ISO-10303-21;").buffer);
    return { result, visits: getLabelInfo.mock.calls.length, closed: doc.close.mock.calls.length };
  }

  it("comes in the plain way when a component refers to the assembly it lies in", async () => {
    // Assembly 1 holds component 2, which refers to assembly 1 again.
    const { result, closed } = await readWith((label) => (label === 1 ? [2] : []), (label) => (label === 2 ? 1 : null));
    expect(result).toBeNull();
    expect(closed).toBe(1);
  });

  it("stops at a deep tree of empty assemblies shared over and over", async () => {
    // Assembly n holds two components that both refer to assembly n + 1: 2^60 entries walked without a cap.
    const { result, visits } = await readWith(
      (label) => (label % 2 === 1 && label < 120 ? [label * 1000, label * 1000 + 1] : []),
      (label) => (label >= 1000 ? Math.floor(label / 1000) + 2 : null),
    );
    expect(result).toBeNull();
    expect(visits).toBeLessThan(60_000);
  });
});

describe("Fit the body to the neck keeps to round tubes (round 34, 4.4)", () => {
  const tube = (overrides: Partial<WorkplaneShape> = {}) =>
    ({ id: "t", name: "Tube", kind: "tube", color: "#d97813", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 60, rotation: 0, bevel: 3, ...overrides }) as WorkplaneShape;

  it("fits a round tube, a round one with no bore, and leaves square, hexagonal and washer tubes alone", () => {
    expect(lidNeckFitPatch(tube(), "gl45")).toEqual({ width: 41.9, depth: 41.9, size: 41.9 });
    expect(lidNeckFitPatch(tube({ bentTubeInnerProfile: "none" }), "gl45")).not.toBeNull();
    expect(lidNeckFitPatch(tube({ bentTubeProfile: "square" }), "gl45")).toBeNull();
    expect(lidNeckFitPatch(tube({ bentTubeProfile: "octagon" }), "gl45")).toBeNull();
    expect(lidNeckFitPatch(tube({ bentTubeInnerProfile: "hexagon" }), "gl45")).toBeNull();
    expect(lidNeckFitPatch(tube({ kind: "ring", bentTubeProfile: "hexagon", height: 12 }), "gl45")).toBeNull();
    expect(lidNeckFitPatch(tube({ washer: true, height: 1.6 }), "gl45")).toBeNull();
  });
});
