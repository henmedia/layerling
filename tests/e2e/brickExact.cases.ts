// The tests of brickExact.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 118, 223, 283]);
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";
import { loadedManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { BRICK_FIGURE_MAX_PLATES, BRICK_FIGURE_MIN_PLATES, BRICK_LIBRARY_ENTRIES, BRICK_TYPES, brickIsAdapter, brickNaturalSize, brickSettings, brickTakesPins, type BrickFields } from "@/lib/brick";
import { brickManifold } from "@/lib/brickGeometry";
import { brickPieceCount, BRICK_EXACT_MAX_PIECES, brickSolid } from "@/lib/brickSolid";

/*
 * Building bricks are exact bodies (Stefan's rule of 18.12.2026: every library shape is). Each library entry and the
 * hard cases of each type (one stud wide, one plate high, a corner, pin holes, an arch, the scales, the play) come out
 * as one solid with the volume and size of the mesh the editor draws, go into a STEP file as a part and as a hole, and
 * take the edge tools. A part with very many studs (a large baseplate) keeps its mesh.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;
let cad: OcctKernel;

beforeAll(async () => {
  // The meshes join their pieces with Manifold once it has loaded; without it they would be loose, overlapping pieces.
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  brep = await import("brepjs");
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function meshMetrics(mesh: MeshData) {
  let xmin = Infinity, ymin = Infinity, zmin = Infinity;
  let xmax = -Infinity, ymax = -Infinity, zmax = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    xmin = Math.min(xmin, x); ymin = Math.min(ymin, y); zmin = Math.min(zmin, z);
    xmax = Math.max(xmax, x); ymax = Math.max(ymax, y); zmax = Math.max(zmax, z);
  }
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return { vol: Math.abs(vol6) / 6, xmin, ymin, zmin, xmax, ymax, zmax, dx: xmax - xmin, dy: ymax - ymin, dz: zmax - zmin };
}

function brick(fields: BrickFields, box?: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  const base = { ...makeShapeFromAsset(asset), hole: false, ...fields } as WorkplaneShape;
  return { ...base, ...brickNaturalSize(base), size: undefined, ...box } as WorkplaneShape;
}

const TYPES = BRICK_TYPES;

const VARIANTS: Array<{ name: string; shape: () => WorkplaneShape }> = [
  ...BRICK_LIBRARY_ENTRIES.filter((entry) => brickPieceCount(entry.preset) <= BRICK_EXACT_MAX_PIECES).map((entry) => ({ name: entry.id, shape: () => brick(entry.preset) })),
  ...TYPES.flatMap((brickType) => [
    { name: `${brickType} 1 × 1, one plate`, shape: () => brick({ brickType, brickLength: 1, brickWidth: 1, brickPlates: 1 }) },
    { name: `${brickType} 1 wide`, shape: () => brick({ brickType, brickLength: 4, brickWidth: 1, brickPlates: 3 }) },
    { name: `${brickType} 3 × 3, tall`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 3, brickPlates: 6 }) },
    { name: `${brickType} 2 × 2, solid, large`, shape: () => brick({ brickType, brickLength: 2, brickWidth: 2, brickHollow: false, brickScale: "large" }) },
    { name: `${brickType} 2 × 2, free size`, shape: () => brick({ brickType, brickLength: 2, brickWidth: 2, brickScale: "free", brickPitch: 37.5 }) },
    { name: `${brickType} 4 × 2, mini, play`, shape: () => brick({ brickType, brickLength: 4, brickWidth: 2, brickScale: "mini", brickPlay: 0.3 }) },
    { name: `${brickType} 3 × 2, center stud`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 2, brickStuds: "center" }) },
  ]),
  { name: "gear, 16 teeth, cross hole turned by half a tooth", shape: () => brick({ brickType: "gear", brickLength: 2, brickPlates: 1, boreRotation: 11.25 }) },
  { name: "gear, 24 teeth, mini, play, cross hole turned", shape: () => brick({ brickType: "gear", brickLength: 3, brickPlates: 2, brickScale: "mini", brickPlay: 0.5, boreRotation: -30 }) },
  { name: "corner 4 × 3, arm 2", shape: () => brick({ brickType: "corner", brickLength: 4, brickWidth: 3, brickArm: 2 }) },
  { name: "pin-hole 1 long", shape: () => brick({ brickType: "pinHole", brickLength: 1, brickWidth: 1 }) },
  { name: "pin-hole 2 × 2", shape: () => brick({ brickType: "pinHole", brickLength: 2, brickWidth: 2 }) },
  { name: "arch 6 long, 2 plates", shape: () => brick({ brickType: "arch", brickLength: 6, brickWidth: 1, brickPlates: 2 }) },
  // Walls of the least and the most there can be, and pins with a fit of their own (Discussion #1865).
  ...TYPES.filter(brickTakesPins).flatMap((brickType) => [
    { name: `${brickType} 3 × 2, thick walls`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 2, brickWall: 1.8 }) },
    { name: `${brickType} 3 × 1, one plate, thick walls, thick pins`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 1, brickPlates: 1, brickWall: 1.8, brickPlayPins: -0.3 }) },
    { name: `${brickType} 3 × 2, mini, thin walls`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 2, brickScale: "mini", brickWall: 0.8 }) },
  ]),
  // The holes in the tubes, wide and narrow, and a round part's socket (Discussion #1865).
  ...TYPES.filter(brickTakesPins).map((brickType) => ({ name: `${brickType} 3 × 2, wide holes in the tubes`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 2, brickPlayBore: 0.5 }) })),
  ...(["block", "invertedSlope", "undersideHole"] as const).map((brickType) => ({ name: `${brickType} 3 × 2, mini, narrow holes in the tubes`, shape: () => brick({ brickType, brickLength: 3, brickWidth: 2, brickScale: "mini", brickPlayBore: -0.3 }) })),
  ...(["round", "cone"] as const).map((brickType) => ({ name: `${brickType} 1 × 1, mini, wide socket`, shape: () => brick({ brickType, brickLength: 1, brickWidth: 1, brickScale: "mini", brickPlay: 0.5, brickPlayBore: 0.5 }) })),
  // Near the most pieces the exact body is built with: 192 studs and 165 tubes.
  { name: "block 16 × 12, hollow", shape: () => brick({ brickLength: 16, brickWidth: 12 }) },
  { name: "block stretched and turned", shape: () => brick({}, { width: 40, depth: 12, height: 20, rotation: 30 }) },
];

describe("exact bodies of building bricks", () => {
  it("turns a gear's cross hole the way the mesh has it, from +x towards +z (Discussion #2891)", () => {
    const shape = brick({ brickType: "gear", brickLength: 3, brickPlates: 1, boreRotation: 30 });
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      // Whether the solid (y up, as the part) has material 2.2 mm from the axis, in degrees from +x towards +z.
      const material = (degrees: number) => {
        const angle = (degrees * Math.PI) / 180;
        const [x, z] = [2.2 * Math.cos(angle), 2.2 * Math.sin(angle)];
        const probe = cad.makeBoxFromCorners({ x: x - 0.05, y: 1, z: z - 0.05 }, { x: x + 0.05, y: 1.1, z: z + 0.05 });
        return cad.getVolume(cad.common(solid, probe)) > 1e-6;
      };
      for (const open of [30, 120, 210, 300]) expect(material(open), `${open}°`).toBe(false);
      for (const closed of [0, 90, 180, 270]) expect(material(closed), `${closed}°`).toBe(true);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it.each(VARIANTS)("builds $name as the mesh the editor draws: one solid (an adapter and a figure in parts as many as the mesh), same volume and size", ({ name, shape: make }) => {
    const shape = make();
    const mark = cad.checkpoint();
    try {
      expect(stepSourceForShape(shape), name).toBe("enclosure");
      const part = cadModifierEnclosureForShape(shape);
      expect(part, name).not.toBeNull();
      const t0 = performance.now();
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
      const ms = Math.round(performance.now() - t0);
      const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
      const pieces = brickIsAdapter(brickSettings(shape).brickType) || shape.brickType === "movingFigure" ? brickManifold(loadedManifoldRuntime()!, shape).decompose().length : 1;
      const disp = meshMetrics(meshForShape(shape));
      const vol = cad.getVolume(solid);
      const box = cad.getBoundingBox(solid, { precise: true });
      const off = [
        solids.length !== pieces ? `${solids.length} solids` : "",
        Math.abs(vol - disp.vol) / disp.vol >= 0.01 ? `volume ${vol.toFixed(1)} vs mesh ${disp.vol.toFixed(1)}` : "",
        Math.abs(box.xmax - box.xmin - disp.dx) >= 0.05 || Math.abs(box.ymax - box.ymin - disp.dy) >= 0.05 || Math.abs(box.zmax - box.zmin - disp.dz) >= 0.05 ? "size" : "",
        Math.abs(box.xmin - disp.xmin) >= 0.05 || Math.abs(box.ymin - disp.ymin) >= 0.05 || Math.abs(box.zmin - disp.zmin) >= 0.05 ? "place" : "",
        ms > 10000 ? `${ms} ms` : "",
      ].filter(Boolean);
      expect(off, name).toEqual([]);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);

  it("builds a figure of every height as its mesh, the nose to the front, its holes open below (Discussion #3085)", () => {
    for (let brickPlates = BRICK_FIGURE_MIN_PLATES; brickPlates <= BRICK_FIGURE_MAX_PLATES; brickPlates += 1) {
      const shape = brick({ brickType: "figure", brickPlates });
      const mark = cad.checkpoint();
      try {
        const solid = brickSolid(cad, shape);
        const mesh = meshForShape(shape);
        const name = `${brickPlates} plates`;
        expect(cad.isSolid(solid) || cad.getSubShapes(solid, "solid").length === 1, name).toBe(true);
        const volume = meshMetrics(mesh).vol;
        expect(Math.abs(cad.getVolume(solid) - volume) / volume, name).toBeLessThan(0.01);
        // The nose reaches further to the front (+z) at the height of the head than the ball does to the back, in both bodies.
        const head = brickPlates * 3.2 - 3.6;
        const reach = mesh.vertices.filter(([, y]) => Math.abs(y - head) < 1).map(([, , z]) => z);
        expect(Math.max(...reach), name).toBeGreaterThan(-Math.min(...reach) + 0.2);
        const material = (x: number, y: number, z: number) =>
          cad.getVolume(cad.common(solid, cad.makeBoxFromCorners({ x: x - 0.05, y: y - 0.05, z: z - 0.05 }, { x: x + 0.05, y: y + 0.05, z: z + 0.05 }))) > 1e-6;
        expect(material(0, head - 0.2, 3.75), `${name}, nose`).toBe(true);
        expect(material(0, head - 0.2, -3.75), `${name}, back of the head`).toBe(false);
        for (const x of [-4, 4]) {
          expect(material(x, 1, 0), `${name}, stud hole`).toBe(false);
          expect(material(x, 2.5, 0), `${name}, over the stud hole`).toBe(true);
        }
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 60_000);

  it("builds the four parts of a figure that moves as its mesh, at every height, scale and play (Discussion #3085)", () => {
    const heights = Array.from({ length: BRICK_FIGURE_MAX_PLATES - BRICK_FIGURE_MIN_PLATES + 1 }, (_, k): BrickFields => ({ brickPlates: BRICK_FIGURE_MIN_PLATES + k }));
    for (const change of [...heights, { brickScale: "large" as const }, { brickScale: "mini" as const }, { brickPlay: -0.3 }, { brickPlay: 0.5 }]) {
      const shape = brick({ brickType: "movingFigure", brickPlates: 10, ...change });
      const name = JSON.stringify(change);
      const mark = cad.checkpoint();
      try {
        const solid = brickSolid(cad, shape);
        const mesh = meshMetrics(meshForShape(shape));
        expect(cad.getSubShapes(solid, "solid"), name).toHaveLength(4);
        expect(Math.abs(cad.getVolume(solid) - mesh.vol) / mesh.vol, name).toBeLessThan(0.01);
        const box = cad.getBoundingBox(solid, { precise: true });
        const size = brickNaturalSize(brickSettings(shape));
        expect(box.xmax - box.xmin, name).toBeCloseTo(size.width, 2);
        expect(box.ymax - box.ymin, name).toBeCloseTo(size.height, 2);
        expect(box.zmax - box.zmin, name).toBeCloseTo(size.depth, 2);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 60_000);

  it("cuts the wider hole into the head of a large figure too (Discussion #3251)", () => {
    const volume = (change: BrickFields) => {
      const mark = cad.checkpoint();
      try {
        return cad.getVolume(brickSolid(cad, brick({ brickType: "movingFigure", brickPlates: 10, ...change })));
      } finally {
        cad.releaseSince(mark);
      }
    };
    // A large figure is a normal one twice as big but for that hole: 0.1 mm wider, about 3.5 mm in radius and 8.7 mm deep.
    const missing = 8 * volume({}) - volume({ brickScale: "large" });
    expect(missing).toBeGreaterThan(7);
    expect(missing).toBeLessThan(12);
  }, 60_000);

  it("leaves a 48 × 48 baseplate to its mesh, and builds a 32 × 32 one in a few seconds", () => {
    expect(cadModifierEnclosureForShape(brick({ brickLength: 48, brickWidth: 48, brickPlates: 1, brickHollow: false }))).toBeNull();
    const mark = cad.checkpoint();
    try {
      const shape = brick({ brickLength: 32, brickWidth: 32, brickPlates: 1, brickHollow: false });
      const part = cadModifierEnclosureForShape(shape);
      expect(part).not.toBeNull();
      const t0 = performance.now();
      const solid = enclosurePartSolid(cad, part!);
      expect(performance.now() - t0).toBeLessThan(15000);
      const disp = meshMetrics(meshForShape(shape));
      expect(Math.abs(cad.getVolume(solid) - disp.vol) / disp.vol).toBeLessThan(0.01);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);

  it("gives the studs and tubes true circles", () => {
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(brick({}))!;
      const kinds = cad.getSubShapes(enclosurePartSolid(cad, part), "face").map((face) => cad.surfaceType(face));
      expect(kinds).toContain("cylinder");
    } finally {
      cad.releaseSince(mark);
    }
  });

  const STEP_CASES: Array<[string, BrickFields]> = [
    ["default block", {}],
    ["slope 2 × 2", { brickType: "slope", brickLength: 2, brickWidth: 2 }],
    ["pin-hole 4 × 1", { brickType: "pinHole", brickLength: 4, brickWidth: 1 }],
    ["stud holes 2 × 2", { brickType: "studHoles", brickLength: 2, brickWidth: 2 }],
    ["underside hollow 3 × 2", { brickType: "undersideHole", brickLength: 3, brickWidth: 2, brickPlates: 1 }],
    ["loose studs 2 × 2", { brickType: "looseStuds", brickLength: 2, brickWidth: 2 }],
    ["figure", { brickType: "figure", brickPlates: 10 }],
    ["figure with an own fit underneath", { brickType: "figure", brickPlates: 10, brickPlayUnder: 0.3 }],
    ["figure of a free size", { brickType: "figure", brickPlates: 10, brickScale: "free", brickPitch: 20 }],
    ["movable figure", { brickType: "movingFigure", brickPlates: 10 }],
    ["movable figure with an own fit underneath", { brickType: "movingFigure", brickPlates: 10, brickPlayUnder: 0.3 }],
    ["movable figure of a free size", { brickType: "movingFigure", brickPlates: 10, brickScale: "free", brickPitch: 20 }],
  ];

  it.each(STEP_CASES)("goes into a STEP file, as a part and as a hole (%s)", async (_name, fields) => {
    const shape = brick(fields);
    const label = JSON.stringify(fields);
    const disp = meshMetrics(meshForShape(shape));
    const res = await exportShapesToStep([shape]);
    expect(res.skipped, label).toEqual([]);
    expect(res.exportedCount, label).toBe(1);
    const back = await brep.importSTEP(res.blob);
    expect(back.ok, label).toBe(true);
    if (!back.ok) return;
    const volume = brep.measureVolume(back.value);
    expect(volume.ok, label).toBe(true);
    if (volume.ok) expect(Math.abs(volume.value - disp.vol) / disp.vol, label).toBeLessThan(0.01);

    const pad = 3;
    const host = sceneShape({
      name: "Host", kind: "box", color: "#cccccc",
      x: (disp.xmin + disp.xmax) / 2, z: (disp.zmin + disp.zmax) / 2, elevation: disp.ymin - pad,
      width: disp.dx + pad * 2, depth: disp.dz + pad * 2, height: disp.dy + pad * 2,
    });
    const hostVolume = (disp.dx + pad * 2) * (disp.dy + pad * 2) * (disp.dz + pad * 2);
    const cut = await exportShapesToStep([host, { ...shape, hole: true }]);
    expect(cut.skipped, `${label} as hole`).toEqual([]);
    const cutBack = await brep.importSTEP(cut.blob);
    expect(cutBack.ok, `${label} as hole`).toBe(true);
    if (!cutBack.ok) return;
    const left = brep.measureVolume(cutBack.value);
    expect(left.ok, `${label} as hole`).toBe(true);
    if (left.ok) expect(Math.abs(hostVolume - left.value - disp.vol) / disp.vol, `${label} as hole`).toBeLessThan(0.01);
  }, 60_000);

  const EDGE_CASES: Array<[string, BrickFields]> = [
    ["default hollow block", {}],
    ["solid block", { brickHollow: false }],
    ["round 2 × 2", { brickType: "round", brickLength: 2, brickWidth: 2 }],
  ];

  it.each(EDGE_CASES)("takes a fillet and a chamfer, and hollowing does not keep the editor waiting (%s)", (_name, fields) => {
    const label = JSON.stringify(fields);
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(brick(fields))!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      const edges = cad.getSubShapes(solid, "edge").sort((a, b) => cad.getLength(b) - cad.getLength(a));
      let filleted = false;
      let chamfered = false;
      for (const edge of edges.slice(0, 40)) {
        if (!filleted) try { filleted = cadHasSolidBody(cad, cad.fillet(solid, [edge], 0.1)); } catch { /* the next edge */ }
        if (!chamfered) try { chamfered = cadHasSolidBody(cad, cad.chamfer(solid, [edge], 0.1)); } catch { /* the next edge */ }
      }
      expect(filleted, label).toBe(true);
      expect(chamfered, label).toBe(true);
      const t0 = performance.now();
      try {
        shellSolid(cad, solid, 0.2, "top");
      } catch {
        // Refused is an answer too: it must only come soon.
      }
      expect(performance.now() - t0, label).toBeLessThan(6000);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);
});
