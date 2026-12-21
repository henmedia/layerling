import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  buildHullShapeFromSelection,
  buildIntersectionShapeFromSelection,
  groupedShape,
  rebuiltGroupFinish,
  restoreGroupedChildren,
} from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const TRIANGLE_LIMIT = 200_000;

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...extra,
  };
}

function makeHole(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return makeBox(id, {
    hole: true,
    color: "#b8c2cc",
    width: 8,
    depth: 8,
    size: 8,
    height: 24,
    elevation: -2,
    ...extra,
  });
}

describe("Audit gp24-05: rebuiltGroupFinish preserves explicit reset to standard", () => {
  it("keeps standard finish on boolean cut, display-merged group, hull, and intersection after editing unrelated geometry", async () => {
    // 1. Boolean cut of metal box + hole -> inherits "metal", then user explicitly resets group to standard (finish: undefined).
    const cut = (await buildGroupedShapeFromSelection([makeBox("solid-1", { finish: "metal" }), makeHole("hole-1")], TRIANGLE_LIMIT)).group!;
    expect(cut.finish).toBe("metal");
    const cutReset: WorkplaneShape = { ...cut, finish: undefined };
    const movedHoleParts = restoreGroupedChildren(cutReset).map((part) => (part.hole ? { ...part, x: part.x + 2 } : part));
    const cutRebuilt = (await buildGroupedShapeFromSelection(movedHoleParts, TRIANGLE_LIMIT)).group!;
    expect(cutRebuilt.finish).toBe("metal");
    expect(rebuiltGroupFinish(cutReset, cutRebuilt, "group")).toBeUndefined();

    // 2. Display-merged plain group of two metal boxes -> inherits "metal", reset to standard -> stays standard after moving a child.
    const plain = (await buildGroupedShapeFromSelection([makeBox("a", { x: -10, finish: "metal" }), makeBox("b", { x: 10, finish: "metal" })], TRIANGLE_LIMIT)).group!;
    expect(plain.finish).toBe("metal");
    expect(plain.multicolor).toBe(false);
    const plainReset: WorkplaneShape = { ...plain, finish: undefined };
    const plainMoved = restoreGroupedChildren(plainReset).map((part) => (part.id === "b" ? { ...part, x: part.x + 3 } : part));
    const plainRebuilt = (await buildGroupedShapeFromSelection(plainMoved, TRIANGLE_LIMIT)).group!;
    expect(plainRebuilt.finish).toBe("metal");
    expect(rebuiltGroupFinish(plainReset, plainRebuilt, "group")).toBeUndefined();

    // 3. Multicolor boolean cut (multicolor group of two metal colours + hole) and multicolor display-merged plain group reset to standard -> stay standard.
    const multiPlain = { ...plain, multicolor: true, finish: undefined } as WorkplaneShape;
    expect(rebuiltGroupFinish(multiPlain, plainRebuilt, "group")).toBeUndefined();

    const multiSeed = {
      ...groupedShape([
        makeBox("red", { x: -6, color: "#ef4444", finish: "metal" }),
        makeBox("blue", { x: 6, color: "#3b82f6", finish: "metal" }),
      ])!,
      multicolor: true,
    };
    const multiCut = (await buildGroupedShapeFromSelection([multiSeed, makeHole("hole-m")], TRIANGLE_LIMIT)).group!;
    expect(multiCut.multicolor).toBe(true);
    expect(multiCut.finish).toBe("metal");
    const multiReset: WorkplaneShape = { ...multiCut, finish: undefined };
    const multiMoved = restoreGroupedChildren(multiReset).map((part) => (part.hole ? { ...part, x: 1 } : part));
    const multiRebuilt = (await buildGroupedShapeFromSelection(multiMoved, TRIANGLE_LIMIT)).group!;
    expect(rebuiltGroupFinish(multiReset, multiRebuilt, "group")).toBeUndefined();

    // 4. Hull and intersection reset to standard -> stay standard on rebuild.
    const hull = (await buildHullShapeFromSelection([makeBox("h1", { x: -10, finish: "wood" }), makeBox("h2", { x: 10, finish: "wood" })], TRIANGLE_LIMIT)).group!;
    expect(hull.finish).toBe("wood");
    const hullReset: WorkplaneShape = { ...hull, finish: undefined };
    const hullRebuilt = (await buildHullShapeFromSelection(restoreGroupedChildren(hullReset), TRIANGLE_LIMIT)).group!;
    expect(rebuiltGroupFinish(hullReset, hullRebuilt, "hull")).toBeUndefined();

    const inter = (await buildIntersectionShapeFromSelection([makeBox("i1", { x: -4, finish: "stone" }), makeBox("i2", { x: 4, finish: "stone" })], TRIANGLE_LIMIT)).group!;
    expect(inter.finish).toBe("stone");
    const interReset: WorkplaneShape = { ...inter, finish: undefined };
    const interRebuilt = (await buildIntersectionShapeFromSelection(restoreGroupedChildren(interReset), TRIANGLE_LIMIT)).group!;
    expect(rebuiltGroupFinish(interReset, interRebuilt, "intersection")).toBeUndefined();
  });

  it("still adopts a newly chosen part finish, updates mixed/plain groups, and keeps non-merged child finishes", async () => {
    // 1. Reset-to-standard cut whose child is then explicitly changed from "metal" to "wood" adopts "wood".
    const cut = (await buildGroupedShapeFromSelection([makeBox("solid-1", { finish: "metal" }), makeHole("hole-1")], TRIANGLE_LIMIT)).group!;
    const cutReset: WorkplaneShape = { ...cut, finish: undefined };
    const changedToWood = restoreGroupedChildren(cutReset).map((part) => (part.hole ? part : { ...part, finish: "wood" as const }));
    const rebuiltWood = (await buildGroupedShapeFromSelection(changedToWood, TRIANGLE_LIMIT)).group!;
    expect(rebuiltGroupFinish(cutReset, rebuiltWood, "group")).toBe("wood");

    // 2. Plain/mixed group (originalShared === undefined) whose children are edited to share "glossy" adopts "glossy".
    const mixed = (await buildGroupedShapeFromSelection([makeBox("m1", { x: -10, finish: "metal" }), makeBox("m2", { x: 10, finish: "wood" })], TRIANGLE_LIMIT)).group!;
    expect(mixed.finish).toBeUndefined();
    const unified = restoreGroupedChildren(mixed).map((part) => ({ ...part, finish: "glossy" as const }));
    const rebuiltUnified = (await buildGroupedShapeFromSelection(unified, TRIANGLE_LIMIT)).group!;
    expect(rebuiltGroupFinish(mixed, rebuiltUnified, "group")).toBe("glossy");

    // 3. Non-display-merged group (hidden child, multicolor undefined -> children showed "metal"): removing the hidden part keeps "metal".
    const nonMerged = groupedShape([
      makeBox("n1", { x: -10, finish: "metal" }),
      makeBox("n2", { x: 10, finish: "metal" }),
      makeBox("n3", { x: 30, hidden: true }),
    ])!;
    expect(nonMerged.finish).toBeUndefined();
    expect(nonMerged.multicolor).toBeUndefined();
    const visibleOnly = restoreGroupedChildren(nonMerged).filter((part) => !part.hidden);
    const rebuiltMerged = (await buildGroupedShapeFromSelection(visibleOnly, TRIANGLE_LIMIT)).group!;
    expect(rebuiltMerged.finish).toBe("metal");
    expect(rebuiltGroupFinish(nonMerged, rebuiltMerged, "group")).toBe("metal");
  });

  it("opens saved .lyl designs identically (both pre-GP21-02 standard-look and explicit finish)", async () => {
    const cut = (await buildGroupedShapeFromSelection([makeBox("solid-1", { finish: "metal" }), makeHole("hole-1")], TRIANGLE_LIMIT)).group!;
    const savedStandard: WorkplaneShape = { ...cut, id: "saved-std", finish: undefined };
    const savedMetal: WorkplaneShape = { ...cut, id: "saved-metal", x: 40, finish: "metal" };
    const bytes = await exportLylProject({
      projectName: "finish-roundtrip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [savedStandard, savedMetal],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "1.0 mm",
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    const restoredStd = restored.shapes.find((s) => s.id === "saved-std")!;
    const restoredMetal = restored.shapes.find((s) => s.id === "saved-metal")!;
    expect(restoredStd.finish).toBeUndefined();
    expect(restoredStd.width).toBe(savedStandard.width);
    expect(restoredStd.x).toBe(savedStandard.x);
    expect(restoredMetal.finish).toBe("metal");
    expect(restoredMetal.width).toBe(savedMetal.width);
    expect(restoredMetal.x).toBe(savedMetal.x);
  });
});
