import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { buildGroupedShapeFromSelection, disposeManifold, groupedShape, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { articulateShapes } from "@/lib/flexiJoints";
import { lidForShapes, lidRoomsForShapes } from "@/lib/lidTool";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { analyseMoldForShapes, moldForShapes } from "@/lib/moldTool";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => { loaded.setup(); rememberManifoldRuntime(loaded); return loaded; });
  await kernel.runtime;
});

function box(id: string, x: number, z: number, elevation: number, width: number, height: number, depth: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#3b82f6", x, z, elevation, size: Math.max(width, depth), width, depth, height, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

function cyl(id: string, x: number, z: number, elevation: number, d: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "cylinder", color: "#ef4444", x, z, elevation, size: d, width: d, depth: d, height, sides: 32, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

function tube(id: string, x: number, z: number, elevation: number, d: number, height: number, wall: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "tube", color: "#22c55e", x, z, elevation, size: d, width: d, depth: d, height, bevel: wall, sides: 32, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

const bundleOf = (parts: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}) =>
  ({ ...groupedShape(parts)!, name: "Bundle", groupOperation: "bundle", ...extra }) as WorkplaneShape;

async function totalVolume(shapes: readonly WorkplaneShape[]): Promise<number> {
  const runtime = await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  try {
    const solids = shapes.filter((s) => !s.hidden && !s.hole).map((s) => shapeToManifoldSolid(runtime, s, created));
    const u = solids.length === 1 ? solids[0] : runtime.Manifold.union(solids);
    if (u !== solids[0]) created.push(u);
    return u.volume();
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

describe("Audit gp19-02: lid, mold, slipMold, and flexi honor hidden targets, bundle holes, and bore-as-hole tubes", () => {
  it("ignores hidden targets in lidForShapes, lidRoomsForShapes, moldForShapes, and analyseMoldForShapes", async () => {
    const openBox = (await buildGroupedShapeFromSelection([
      box("ob-1", 0, 0, 0, 40, 24, 30),
      box("ob-h", 0, 0, 4, 34, 22, 24, { hole: true }),
    ], 500_000)).group!;
    const hiddenBlocker = box("hid-block", 0, 0, 4, 34, 22, 24, { hidden: true });

    const lidClean = await lidForShapes([openBox], { style: "cap", gap: 0.3, wall: 2, lip: 3 });
    const lidWithHid = await lidForShapes([openBox, hiddenBlocker], { style: "cap", gap: 0.3, wall: 2, lip: 3 });
    expect(lidClean.lid).not.toBeNull();
    expect(lidWithHid.lid).not.toBeNull();
    expect(await totalVolume([lidWithHid.lid!])).toBeCloseTo(await totalVolume([lidClean.lid!]), 1);

    const roomsClean = await lidRoomsForShapes([openBox]);
    const roomsHid = await lidRoomsForShapes([openBox, hiddenBlocker]);
    expect(roomsHid?.rooms.length).toBe(roomsClean?.rooms.length);

    const moldClean = await analyseMoldForShapes([openBox], { kind: "twoPart", wall: 4, clearance: 0.3 });
    const moldHid = await analyseMoldForShapes([openBox, hiddenBlocker], { kind: "twoPart", wall: 4, clearance: 0.3 });
    expect(moldHid.figures?.volume).toBeCloseTo(moldClean.figures!.volume, 2);
  });

  it("cuts bundle holes into other selected solids without cutting the bundle's own solid in lid, mold, and flexi", async () => {
    // Open-top box formed by cutting box1 with a cavity hole inside a bundle that also holds a peg beside it
    const box1 = box("lb-box", 0, 0, 0, 40, 24, 30);
    const bunCavity = bundleOf([
      box("lb-peg", 30, 0, 0, 8, 8, 8),
      box("lb-cav", 0, 0, 4, 34, 22, 24, { hole: true }),
    ]);
    const groupedTruth = (await buildGroupedShapeFromSelection([box1, bunCavity], 500_000)).group!;

    // Lid: raw [box1, bunCavity] must succeed just like [groupedTruth]
    const lidTruth = await lidForShapes([groupedTruth], { style: "cap", gap: 0.3, wall: 2, lip: 3 });
    const lidBun = await lidForShapes([box1, bunCavity], { style: "cap", gap: 0.3, wall: 2, lip: 3 });
    expect(lidTruth.lid).not.toBeNull();
    expect(lidBun.lid).not.toBeNull();
    expect(await totalVolume([lidBun.lid!])).toBeCloseTo(await totalVolume([lidTruth.lid!]), 0);

    // Mold: bundle with peg standing INSIDE its own hole (#646) + host box
    const host = box("mb-host", 0, 0, 0, 36, 16, 26);
    const bunSelf = bundleOf([
      box("mb-peg", 0, 0, 0, 6, 16, 6),
      cyl("mb-hole", 0, 0, -2, 14, 22, { hole: true }),
    ]);
    const groupedMoldTruth = (await buildGroupedShapeFromSelection([host, bunSelf], 500_000)).group!;
    const moldTruth = await moldForShapes([groupedMoldTruth], { kind: "twoPart", wall: 4, clearance: 0.3 });
    const moldBun = await moldForShapes([host, bunSelf], { kind: "twoPart", wall: 4, clearance: 0.3 });
    expect(moldTruth.parts).not.toBeNull();
    expect(moldBun.parts).not.toBeNull();
    const vTruth = await totalVolume(moldTruth.parts!);
    const vBun = await totalVolume(moldBun.parts!);
    expect(Math.abs(vBun - vTruth) / vTruth).toBeLessThan(0.002);

    // Flexi: longer bar with bundle hole off-center (blind pocket so peg stays connected to floor)
    const flexiHost = box("fb-host", 0, 0, 0, 60, 12, 20);
    const flexiBunSelf = bundleOf([
      box("fb-peg", -18, 0, 0, 4, 12, 4),
      cyl("fb-hole", -18, 0, 4, 10, 12, { hole: true }),
    ]);
    const groupedFlexiTruth = (await buildGroupedShapeFromSelection([flexiHost, flexiBunSelf], 500_000)).group!;
    const flexiTruth = await articulateShapes([groupedFlexiTruth], { count: 2, clearance: 0.4, swing: 30 });
    const flexiBun = await articulateShapes([flexiHost, flexiBunSelf], { count: 2, clearance: 0.4, swing: 30 });
    expect(flexiTruth.links).not.toBeNull();
    expect(flexiBun.links).not.toBeNull();
    const fvTruth = await totalVolume(flexiTruth.links!);
    const fvBun = await totalVolume(flexiBun.links!);
    expect(Math.abs(fvBun - fvTruth) / fvTruth).toBeLessThan(0.002);
  });

  it("cuts a bore-as-hole tube into other selected solids in mold and flexi, matching the grouped body", async () => {
    const base = box("tb-host", 0, 0, 0, 36, 16, 36);
    const boreTube = tube("tb-tube", 0, 0, 0, 16, 22, 3, { tubeBoreHole: true });
    const groupedTube = (await buildGroupedShapeFromSelection([base, boreTube], 500_000)).group!;

    const moldTruth = await moldForShapes([groupedTube], { kind: "twoPart", wall: 4, clearance: 0.3 });
    const moldLoose = await moldForShapes([base, boreTube], { kind: "twoPart", wall: 4, clearance: 0.3 });
    expect(moldTruth.parts).not.toBeNull();
    expect(moldLoose.parts).not.toBeNull();
    const mvTruth = await totalVolume(moldTruth.parts!);
    const mvLoose = await totalVolume(moldLoose.parts!);
    expect(Math.abs(mvLoose - mvTruth) / mvTruth).toBeLessThan(0.002);

    const flexiBase = box("ft-host", 0, 0, 0, 60, 12, 24);
    const flexiTube = tube("ft-tube", -18, 0, 0, 12, 16, 2, { tubeBoreHole: true });
    const groupedFlexiTube = (await buildGroupedShapeFromSelection([flexiBase, flexiTube], 500_000)).group!;
    const flexiTruth = await articulateShapes([groupedFlexiTube], { count: 2, clearance: 0.4, swing: 30 });
    const flexiLoose = await articulateShapes([flexiBase, flexiTube], { count: 2, clearance: 0.4, swing: 30 });
    expect(flexiTruth.links).not.toBeNull();
    expect(flexiLoose.links).not.toBeNull();
    const fvTruth = await totalVolume(flexiTruth.links!);
    const fvLoose = await totalVolume(flexiLoose.links!);
    expect(Math.abs(fvLoose - fvTruth) / fvTruth).toBeLessThan(0.002);
  });
});
