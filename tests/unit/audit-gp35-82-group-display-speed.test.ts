import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  flushGroupDisplayMerges,
  forgetGroupDisplayMeshes,
  groupDisplayMeshesKept,
  rebuildShapes,
  shapeGeometrySignature,
  shapeMaterialSignature,
  shapeTransformSignature,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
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
afterEach(() => forgetGroupDisplayMeshes());

const part = (id: string, x: number, kind: "box" | "cylinder" = "box") =>
  ({ id, name: id, kind, color: "#d41721", x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }) as unknown as WorkplaneShape;

const viewState = () =>
  ({
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  }) as unknown as ThreeState;

async function makeGroups(count: number, prefix: string) {
  const { group } = await buildGroupedShapeFromSelection([part("a", 0), part("b", 5, "cylinder")], 100_000);
  return Array.from({ length: count }, (_, index) => ({ ...group!, id: `${prefix}-${index}`, x: index * 20 }));
}

describe("Audit gp35-82: group display mesh trimming past 512 groups", () => {
  it("keeps identical LRU eviction order across >512 groups, hidden groups, and stale pending merges", async () => {
    const state = viewState();
    const gone = await makeGroups(511, "gone");
    const kept = await makeGroups(4, "kept");
    const stale = await makeGroups(1, "stale");
    const fresh = await makeGroups(2, "fresh");

    // Fill cache past 512 with 511 gone + 4 kept = 515.
    rebuildShapes(state, [kept[0]!, ...gone, ...kept.slice(1)], []);
    flushGroupDisplayMerges();
    expect(groupDisplayMeshesKept()).toHaveLength(515);

    // Schedule a pending merge for `stale[0]`, then switch the drawn design without `stale[0]`
    // while adding `fresh[0]` and `fresh[1]` (with `kept[0]` hidden).
    rebuildShapes(state, [stale[0]!], []);
    const nextDesign = [{ ...kept[0]!, hidden: true }, ...kept.slice(1), ...fresh];
    rebuildShapes(state, nextDesign, []);
    flushGroupDisplayMerges();

    // `stale[0]` was newest when merged, then became evictable once `fresh[0]` and `fresh[1]` merged.
    // Total kept must trim down to 512: kept-0..3 + fresh-0..1 (6) + newest 506 of gone (gone-5..gone-510).
    // Wait: stale-0 was inserted AFTER kept-3, so gone-0..gone-5 are older than stale-0 and evicted first.
    const keptIds = groupDisplayMeshesKept();
    expect(keptIds).toHaveLength(512);
    expect(keptIds).toContain("kept-0");
    expect(keptIds).toContain("kept-1");
    expect(keptIds).toContain("kept-2");
    expect(keptIds).toContain("kept-3");
    expect(keptIds).toContain("fresh-0");
    expect(keptIds).toContain("fresh-1");
    expect(keptIds).toEqual([
      "kept-0",
      ...gone.slice(6).map((s) => s.id),
      "kept-1",
      "kept-2",
      "kept-3",
      "stale-0",
      "fresh-0",
      "fresh-1",
    ]);

    // Every group still in nextDesign has current signatures after redraw.
    rebuildShapes(state, nextDesign, []);
    for (const s of nextDesign.filter((entry) => !entry.hidden)) {
      const rec = state.shapeRecords.get(s.id)!;
      expect(rec.transformSignature).toBe(shapeTransformSignature(s));
      expect(rec.materialSignature).toBe(shapeMaterialSignature(s));
      expect(rec.geometrySignature).toBe(shapeGeometrySignature(s));
    }
  }, 30_000);

  it("evicts a stale merge entry once all older gone entries are exhausted", async () => {
    const state = viewState();
    const live = await makeGroups(512, "live");
    const stale = await makeGroups(1, "stale");
    const newer = await makeGroups(1, "newer");

    rebuildShapes(state, live, []);
    flushGroupDisplayMerges();
    expect(groupDisplayMeshesKept()).toHaveLength(512);

    // Schedule `stale[0]`, then replace drawn design with live + newer[0] (without stale[0]).
    rebuildShapes(state, [...live, stale[0]!], []);
    rebuildShapes(state, [...live, newer[0]!], []);
    flushGroupDisplayMerges();

    // When `stale[0]` merged it was newest (size 513, kept). When `newer[0]` merged,
    // `stale[0]` was no longer newest and not in drawnDesign, so it was evicted -> 513 live+newer remain.
    const keptIds = groupDisplayMeshesKept();
    expect(keptIds).not.toContain("stale-0");
    expect(keptIds).toEqual([...live.map((s) => s.id), "newer-0"]);
  }, 30_000);

  it("updates only the affected group records (including nested groups) when display meshes change", async () => {
    const state = viewState();
    const [g1, g2] = await makeGroups(2, "flat");
    const inner = (await makeGroups(1, "inner"))[0]!;
    const { group: outerBase } = await buildGroupedShapeFromSelection([inner, part("c", 15)], 100_000);
    const outer = { ...outerBase!, id: "outer-0" };
    const plain = part("plain-box", 60);

    const expectCurrent = (shapes: WorkplaneShape[], label: string) => {
      for (const s of shapes.filter((e) => !e.hidden)) {
        const rec = state.shapeRecords.get(s.id)!;
        expect(rec, label).toBeTruthy();
        expect(rec.transformSignature, `${label}:${s.id}`).toBe(shapeTransformSignature(s));
        expect(rec.materialSignature, `${label}:${s.id}`).toBe(shapeMaterialSignature(s));
        expect(rec.geometrySignature, `${label}:${s.id}`).toBe(shapeGeometrySignature(s));
      }
    };

    let shapes: WorkplaneShape[] = [plain, g1!, g2!, outer];
    rebuildShapes(state, shapes, []);
    expectCurrent(shapes, "initial");

    // Merge all pending groups, then redraw: every record updates to its merged state.
    flushGroupDisplayMerges();
    rebuildShapes(state, shapes, []);
    expectCurrent(shapes, "after flush");
    const plainObj = state.shapeRecords.get("plain-box")!.object;
    const g2Obj = state.shapeRecords.get(g2!.id)!.object;
    const outerObj = state.shapeRecords.get(outer.id)!.object;

    // Resize g1 only -> merges g1 -> redraw must keep plain, g2 and outer objects untouched while updating g1.
    const g1Edited = { ...g1!, height: 18 };
    shapes = [plain, g1Edited, g2!, outer];
    rebuildShapes(state, shapes, [g1Edited.id]);
    flushGroupDisplayMerges();
    rebuildShapes(state, shapes, [g1Edited.id]);
    expectCurrent(shapes, "after editing g1");
    expect(state.shapeRecords.get("plain-box")!.object).toBe(plainObj);
    expect(state.shapeRecords.get(g2!.id)!.object).toBe(g2Obj);
    expect(state.shapeRecords.get(outer.id)!.object).toBe(outerObj);

    // Forgetting only g2 leaves plain, g1Edited and outer current while refreshing g2.
    forgetGroupDisplayMeshes([plain, g1Edited, outer]);
    rebuildShapes(state, shapes, [g1Edited.id]);
    expectCurrent(shapes, "after partial forget");
    expect(state.shapeRecords.get("plain-box")!.object).toBe(plainObj);
    expect(state.shapeRecords.get(outer.id)!.object).toBe(outerObj);

    // Forgetting everything invalidates outer too (including its nested inner group).
    forgetGroupDisplayMeshes([]);
    rebuildShapes(state, shapes, []);
    expectCurrent(shapes, "after forget all");
  });
});
