import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

const mocks = vi.hoisted(() => ({
  groupResolve: null as (() => void) | null,
  holdGroup: false,
  faceCalls: 0,
}));

vi.mock("@/lib/editorBooleans", () => ({
  buildGroupedShapeFromSelection: async () => {
    if (mocks.holdGroup) {
      await new Promise<void>((resolve) => {
        mocks.groupResolve = resolve;
      });
    }
    return { group: null, booleanSelection: [], hasSolid: true, hasHole: false, hasImportedMesh: false, consumed: true };
  },
  exportSolidVolume: async () => ({ volumeMm3: 1 }),
  faceReadJoins: () => false,
  faceReadPositions: async () => {
    mocks.faceCalls += 1;
    return new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  },
  previewSplitConnectors: async () => ({ connectors: [] }),
  splitShapeIfCrossed: async () => ({ parts: null }),
  splitShapesByPlane: async () => ({ status: "done", replacements: new Map(), splitCount: 0 }),
}));

vi.mock("@/lib/clearanceCheck", () => ({
  checkClearance: async () => ({ issues: [] }),
}));
vi.mock("@/lib/printCheck", () => ({
  checkPrint: async () => ({ issues: [] }),
}));
vi.mock("@/lib/layerCheck", () => ({
  checkLayers: async () => ({ layers: [] }),
}));
vi.mock("@/lib/flexiJoints", () => ({
  articulateShapes: async () => ({ links: [] }),
}));
vi.mock("@/lib/overhangFigures", () => ({
  overhangFigures: () => ({ area: 0, share: 0 }),
}));
vi.mock("@/lib/lidTool", () => ({
  lidForShapes: async () => ({ lid: null }),
  lidRoomsForShapes: async () => [],
  lidTopForShapes: async () => null,
}));
vi.mock("@/lib/moldTool", () => ({
  analyseMoldForShapes: async () => ({ analysis: null }),
  moldForShapes: async () => ({ parts: null }),
}));

const box = (id: string) => ({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }) as unknown as WorkplaneShape;
const text = { id: "t1", name: "Text", kind: "text", text: "Hi", color: "#d41721", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 2, rotation: 0 } as unknown as WorkplaneShape;
const flush = () => new Promise((resolve) => setImmediate(resolve));

async function load() {
  vi.resetModules();
  return import("@/lib/geometryWorker");
}

describe("Audit gp26-08: geometryWorker honours AbortSignal on on-page short-circuit branches", () => {
  beforeEach(() => {
    mocks.groupResolve = null;
    mocks.holdGroup = false;
    mocks.faceCalls = 0;
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("never settles when signal is already aborted on text or non-worker branches", async () => {
    const gw = await load();
    const ac = new AbortController();
    ac.abort();
    const settled: string[] = [];
    const watch = (label: string, promise: Promise<unknown>) => {
      void promise.then(() => settled.push(label), () => settled.push(label));
    };

    watch("group", gw.buildGroupedShapeOffThread([box("a"), box("b")], 100_000, ac.signal));
    watch("face", gw.faceReadPositionsOffThread(box("a"), ac.signal));
    watch("splitConnectors", gw.previewSplitConnectorsOffThread([text], { axis: "x", normal: { x: 1, y: 0, z: 0 }, position: 0 }, {} as never, ac.signal));
    watch("flexi", gw.articulateShapesOffThread([text], {} as never, ac.signal));
    watch("clearance", gw.checkClearanceOffThread([text], {}, ac.signal));
    watch("print", gw.checkPrintOffThread([text], {}, ac.signal));
    watch("layers", gw.checkLayersOffThread([text], {}, ac.signal));
    watch("overhang", gw.overhangFiguresOffThread([text], 45, ac.signal));
    watch("moldCheck", gw.analyseMoldOffThread([text], {} as never, ac.signal));
    watch("lid", gw.lidForShapesOffThread([text], {} as never, ac.signal));
    watch("lidPreview", gw.lidPreviewOffThread([text], {} as never, ac.signal));
    watch("mold", gw.moldForShapesOffThread([text], {} as never, ac.signal));
    watch("lidTop", gw.lidTopOffThread([text], ac.signal));
    watch("lidRooms", gw.lidRoomsOffThread([text], ac.signal));

    await flush();
    await flush();
    expect(settled).toEqual([]);
    expect(mocks.faceCalls).toBe(0);
  });

  it("never settles when aborted mid-flight during an async on-page branch", async () => {
    mocks.holdGroup = true;
    const gw = await load();
    const ac = new AbortController();
    let settled = false;
    void gw.buildGroupedShapeOffThread([box("a"), box("b")], 100_000, ac.signal).then(
      () => { settled = true; },
      () => { settled = true; },
    );
    await flush();
    ac.abort();
    mocks.groupResolve?.();
    await flush();
    await flush();
    expect(settled).toBe(false);
  });

  it("still resolves normally on on-page branches when not aborted", async () => {
    const gw = await load();
    const ac = new AbortController();
    const [grouped, face, lidPreview] = await Promise.all([
      gw.buildGroupedShapeOffThread([box("a"), box("b")], 100_000, ac.signal),
      gw.faceReadPositionsOffThread(box("a"), ac.signal),
      gw.lidPreviewOffThread([text], {} as never, ac.signal),
    ]);
    expect(grouped.consumed).toBe(true);
    expect(face.length).toBe(9);
    expect(lidPreview).toEqual({ lid: null, text: true });
  });
});
