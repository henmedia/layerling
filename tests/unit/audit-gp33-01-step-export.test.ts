import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

const state = vi.hoisted(() => ({
  kernel: null as OcctKernel | null,
  dropCalls: 0,
  docDeleteError: null as Error | null,
  solidDeleteError: null as Error | null,
  deletedIds: [] as number[],
  liveIds: new Set<number>(),
  nextId: 100,
  applyMatrixFailOnCall: 0,
  applyMatrixCalls: 0,
  measureVolumes: [] as number[],
  measuredIds: [] as number[],
  textEdgeExportCalls: 0,
  kernelAfterImport: null as OcctKernel | null,
}));

function makeSolid(tag?: string) {
  const id = state.nextId++;
  state.liveIds.add(id);
  const solid = {
    wrapped: { id },
    tag,
    delete: () => {
      if (state.solidDeleteError) throw state.solidDeleteError;
      state.liveIds.delete(id);
      state.deletedIds.push(id);
    },
  };
  return solid;
}

vi.mock("@/lib/brepKernel", () => ({
  occtKernel: () => state.kernel,
  dropOcctKernel: () => {
    state.dropCalls += 1;
    state.kernel = null;
  },
  // Frozen, as Rollup and Turbopack hand out a module: its functions cannot be answered with others through a Proxy on it.
  loadBrepWithOcct: async () => Object.freeze({
    box: () => makeSolid("box"),
    cylinder: () => makeSolid("cylinder"),
    cone: () => makeSolid("cone"),
    sphere: () => makeSolid("sphere"),
    ellipsoid: () => makeSolid("ellipsoid"),
    translate: () => makeSolid("translate"),
    rotate: () => makeSolid("rotate"),
    scale: () => makeSolid("scale"),
    mirror: () => makeSolid("mirror"),
    applyMatrix: () => {
      state.applyMatrixCalls += 1;
      if (state.applyMatrixFailOnCall && state.applyMatrixCalls === state.applyMatrixFailOnCall) {
        return { ok: false, error: new Error("matrix failed") };
      }
      return { ok: true, value: makeSolid("matrix") };
    },
    fromBREP: () => ({ ok: true, value: makeSolid("fromBREP") }),
    importSTEP: async () => {
      if (state.kernelAfterImport) state.kernel = state.kernelAfterImport;
      return { ok: true, value: makeSolid("importSTEP") };
    },
    cutAll: () => ({ ok: true, value: makeSolid("cutAll") }),
    fuseAll: () => ({ ok: true, value: makeSolid("fuseAll") }),
    clone: () => ({ ok: true, value: makeSolid("clone") }),
    compound: () => makeSolid("compound"),
    getSolids: (s: unknown) => [s],
    getFaces: () => [],
    getShells: () => [],
    measureVolume: (s: { wrapped?: { id?: number } }) => {
      if (s?.wrapped?.id !== undefined) state.measuredIds.push(s.wrapped.id);
      return { ok: true, value: state.measureVolumes.length ? state.measureVolumes.shift()! : 100 };
    },
    getKernel: () => ({
      createXCAFDocument: () => ({
        delete: () => {
          if (state.docDeleteError) throw state.docDeleteError;
        },
      }),
      writeXCAFToSTEP: () => "ISO-10303-21;\nEND-ISO-10303-21;\n",
    }),
  }),
}));

vi.mock("@/lib/textFill", async (orig) => {
  const actual = await orig<typeof import("@/lib/textFill")>();
  return {
    ...actual,
    textEdgeExportPieces: (...args: Parameters<typeof actual.textEdgeExportPieces>) => {
      state.textEdgeExportCalls += 1;
      return actual.textEdgeExportPieces(...args);
    },
  };
});

vi.mock("@/lib/energyChainSolid", () => ({ energyChainPartSolid: () => 42 as unknown as ShapeHandle }));

vi.mock("@/lib/manifoldHandle", async (orig) => {
  const actual = await orig<typeof import("@/lib/manifoldHandle")>();
  return {
    ...actual,
    loadedManifoldRuntime: () => ({}) as ReturnType<typeof actual.loadedManifoldRuntime>,
  };
});

vi.mock("@/lib/cadProfileExtrusion", async (orig) => {
  const actual = await orig<typeof import("@/lib/cadProfileExtrusion")>();
  return {
    ...actual,
    textGlyphProfiles: (shape: WorkplaneShape) =>
      shape.kind === "text"
        ? [{ profile: { kind: "extrusion" as const, loops: [], height: shape.height }, triangleCount: 12 }]
        : null,
    cadModifierEnergyChainForShape: (shape: WorkplaneShape) => (shape.energyChainPart ? { kind: "energyChain" as const, key: "chain" } : null),
  };
});

import { exportShapesToStep } from "@/lib/stepExport";

function makeKernel(): OcctKernel {
  return {
    checkpoint: () => 1,
    releaseSince: () => {},
    release: () => {},
    isSolid: () => true,
    isValid: () => true,
    getShapeType: () => "solid",
    getSubShapes: () => [],
    getVolume: (id: number) => {
      state.measuredIds.push(id);
      return state.measureVolumes.length ? state.measureVolumes.shift()! : 100;
    },
    getBoundingBox: () => ({ xmin: 0, ymin: 0, zmin: 0, xmax: 10, ymax: 10, zmax: 10 }),
  } as unknown as OcctKernel;
}

const box = (id = "b1", more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: "Box", kind: "box", color: "#0098c7", x: 0, z: 0, elevation: 0,
  width: 20, depth: 20, height: 10, size: 20, rotation: 0, ...more,
});

afterEach(() => {
  state.kernel = null;
  state.dropCalls = 0;
  state.docDeleteError = null;
  state.solidDeleteError = null;
  state.deletedIds = [];
  state.liveIds.clear();
  state.nextId = 100;
  state.applyMatrixFailOnCall = 0;
  state.applyMatrixCalls = 0;
  state.measureVolumes = [];
  state.measuredIds = [];
  state.textEdgeExportCalls = 0;
  state.kernelAfterImport = null;
  vi.restoreAllMocks();
  delete (globalThis as { window?: unknown }).window;
});

function importedStep(id = "imp1"): WorkplaneShape {
  return {
    id, name: "Imp", kind: "mesh", color: "#336699", x: 0, z: 0, elevation: 0,
    width: 10, depth: 10, height: 10, size: 10, rotation: 0,
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 10, baseDepth: 10, baseHeight: 10,
      triangleCount: 1, sourceFormat: "step", brepStep: "ISO-10303-21;STEP;",
    },
  };
}

describe("Audit gp33-01: stepExport Wasm fault propagation, budget guard, and main-thread handle release", () => {
  it("hands out the finished file and drops the broken kernel when only the tidying after the writing faults", async () => {
    const fault = "memory access out of bounds";
    // The document, on the page or in the worker.
    state.kernel = makeKernel();
    state.docDeleteError = new Error(`doc.delete: ${fault}`);
    expect((await exportShapesToStep([box()])).exportedCount).toBe(1);
    expect(state.kernel).toBeNull();
    state.docDeleteError = null;

    // The bodies of an export on the page.
    (globalThis as { window?: unknown }).window = {};
    state.kernel = makeKernel();
    state.solidDeleteError = new Error(`release: ${fault}`);
    expect((await exportShapesToStep([importedStep()])).exportedCount).toBe(1);
    expect(state.kernel).toBeNull();
    state.solidDeleteError = null;
    delete (globalThis as { window?: unknown }).window;

    // The worker's release of everything made since the start.
    state.kernel = { ...makeKernel(), releaseSince: () => { throw new Error(`releaseSince: ${fault}`); } } as unknown as OcctKernel;
    expect((await exportShapesToStep([box()])).exportedCount).toBe(1);
    expect(state.kernel).toBeNull();
    expect(state.dropCalls).toBeGreaterThanOrEqual(3);
  });

  it("drops the broken kernel and rejects when releasing a body faults before the file is written", async () => {
    state.kernel = makeKernel();
    state.solidDeleteError = new Error("release: memory access out of bounds");

    // The untouched spare of a body is let go of right after its cut.
    await expect(exportShapesToStep([importedStep(), box("h1", { hole: true, width: 6, depth: 6, height: 20 })])).rejects.toThrow(/memory access out of bounds/);
    expect(state.dropCalls).toBeGreaterThanOrEqual(1);
    expect(state.kernel).toBeNull();
  });

  it("skips edged text without calling textEdgeExportPieces once the export time budget has expired", async () => {
    state.kernel = makeKernel();
    let now = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => {
      const current = now;
      now += 100_000; // budget.until is set on call 1 (61_000); next check is already 101_000 > 61_000
      return current;
    });

    const edgedText: WorkplaneShape = {
      id: "t1", name: "Edged", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0,
      width: 40, depth: 12, size: 40, height: 3, rotation: 0, text: "Hi", font: "Sans",
      textEdge: { kind: "round", size: 0.4 },
    };
    const result = await exportShapesToStep([box(), edgedText]);
    expect(result.exportedCount).toBe(1);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0].reason).toContain("no time left in this export");
    expect(state.textEdgeExportCalls).toBe(0);
  });

  it("frees all created BrepSolid handles on main-thread (window defined) STEP exports", async () => {
    (globalThis as { window?: unknown }).window = {};
    state.kernel = makeKernel();

    const result = await exportShapesToStep([
      box("b1", { rotation: 30, rotationX: 15 }),
      box("h1", { hole: true, width: 6, depth: 6, height: 20 }),
    ]);
    expect(result.exportedCount).toBe(1);
    expect(state.liveIds.size).toBe(0);
  });

  it("releases no chain link by its number on a kernel that replaced the export's own meanwhile", async () => {
    (globalThis as { window?: unknown }).window = {};
    const released: string[] = [];
    const named = (name: string) => ({ ...makeKernel(), getSubShapes: () => [], getVolume: () => 500, transform: (handle: ShapeHandle) => handle, toBREP: () => "DBRep_DrawableShape",
      release: () => released.push(name) }) as unknown as OcctKernel;
    const chain = { ...box("c1"), kind: "mesh", energyChainPart: { size: "10x15", piece: "link", windows: true, pinPlay: 0.3 } } as WorkplaneShape;
    state.kernel = named("own");
    await exportShapesToStep([chain]);
    expect(released).toEqual(["own"]);

    // Another job on the page drops the kernel and loads a fresh one while an imported part is read.
    state.kernel = named("old");
    state.kernelAfterImport = named("fresh");
    expect((await exportShapesToStep([chain, importedStep()])).exportedCount).toBe(2);
    expect(released).toEqual(["own"]);
  });

  it("deletes intermediate local and transformed solids when buildGroupScopeOnce falls back after applyMatrix fails", async () => {
    state.kernel = makeKernel();
    // Two rotated boxes in an unevenly stretched group -> !groupOpensAsDrawn -> enters buildGroupScopeOnce fast path;
    // fail applyMatrix on the 2nd part so buildGroupScopeOnce falls back to openedGroupParts.
    state.applyMatrixFailOnCall = 2;
    const rotatedBox = (id: string, x: number): WorkplaneShape => box(id, { x, width: 10, depth: 10, height: 10, size: 10, rotation: 30 });
    const group: WorkplaneShape = {
      id: "g1", name: "RotatedGroup", kind: "group", color: "#0098c7", x: 0, z: 0, elevation: 0,
      width: 60, depth: 10, height: 10, size: 60, rotation: 0,
      groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 10,
      groupedShapes: [rotatedBox("c1", -10), rotatedBox("c2", 10)],
    };

    const result = await exportShapesToStep([group]);
    expect(result.exportedCount).toBeGreaterThanOrEqual(1);
    // Part 1's local solid, Part 1's transformed solid, and Part 2's local solid must be released on fallback.
    expect(state.deletedIds.length).toBeGreaterThanOrEqual(3);
  });

  it("does not replace a non-empty incomplete group build with a zero-volume whole-stretch retry", async () => {
    state.kernel = makeKernel();
    // Resized group with a drill-point cylinder (differs when opened -> stretched=true), a skipped raw mesh
    // (best.left.length = 1 -> incomplete=true), and a valid 10x10x10 cube importedMesh (drawn volume = 1000).
    const cubePositions = [
      // 12 triangles of a [0,10]^3 box centered at origin [-5,5]x[0,10]x[-5,5]
      -5, 0, 5, 5, 0, 5, 5, 10, 5, -5, 0, 5, 5, 10, 5, -5, 10, 5,
      5, 0, -5, -5, 0, -5, -5, 10, -5, 5, 0, -5, -5, 10, -5, 5, 10, -5,
      -5, 0, -5, -5, 0, 5, -5, 10, 5, -5, 0, -5, -5, 10, 5, -5, 10, -5,
      5, 0, 5, 5, 0, -5, 5, 10, -5, 5, 0, 5, 5, 10, -5, 5, 10, 5,
      -5, 10, 5, 5, 10, 5, 5, 10, -5, -5, 10, 5, 5, 10, -5, -5, 10, -5,
      -5, 0, -5, 5, 0, -5, 5, 0, 5, -5, 0, -5, 5, 0, 5, -5, 0, 5,
    ];
    const drill: WorkplaneShape = {
      id: "d1", name: "Drill", kind: "cylinder", color: "#0098c7", x: 0, z: 0, elevation: 0,
      width: 10, depth: 10, height: 10, size: 10, rotation: 0, drillPointAngle: 90,
    };
    const rawMesh: WorkplaneShape = {
      id: "m1", name: "Scan", kind: "mesh", color: "#888888", x: 0, z: 0, elevation: 0,
      width: 4, depth: 4, height: 4, size: 4, rotation: 0,
    };
    const group: WorkplaneShape = {
      id: "g2", name: "IncompleteGroup", kind: "group", color: "#0098c7", x: 0, z: 0, elevation: 0,
      width: 15, depth: 10, height: 10, size: 15, rotation: 0,
      groupedBaseWidth: 10, groupedBaseDepth: 10, groupedBaseHeight: 10,
      groupedShapes: [drill, rawMesh],
      importedMesh: {
        positions: cubePositions, baseWidth: 15, baseDepth: 10, baseHeight: 10,
        triangleCount: 12, sourceFormat: "stl",
      },
    };
    // 1st volume (best): 800 (off from drawn 1000 by 20%); 2nd volume (whole): 0 (degenerate).
    // 3rd volume (dropSpecksFromPart): should be on best's solid, not the 0-volume whole solid.
    state.measureVolumes = [800, 0, 800];

    const result = await exportShapesToStep([group]);
    expect(result.exportedCount).toBe(1);
    const [bestId, wholeId] = state.measuredIds;
    expect(bestId).toBeDefined();
    expect(wholeId).toBeDefined();
    expect(state.deletedIds).toContain(wholeId);
    expect(state.deletedIds).not.toContain(bestId);
  });
});
