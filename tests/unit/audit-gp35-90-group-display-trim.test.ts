import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  createShapeObject,
  flushGroupDisplayMerges,
  forgetGroupDisplayMeshes,
  groupDisplayMeshesKept,
  rebuildShapes,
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

describe("Audit gp35-90: trimGroupDisplayMeshes clears displayGroupsAllInDesign on off-design merge", () => {
  it("evicts an off-design group merged past 512 groups when an in-design group merges next", async () => {
    const state = viewState();
    const live = await makeGroups(513, "live");
    const offDesign = await makeGroups(1, "off-design");

    // Merge 513 live groups so cache exceeds 512 and sets displayGroupsAllInDesign = drawnDesign.
    rebuildShapes(state, live, []);
    flushGroupDisplayMerges();
    expect(groupDisplayMeshesKept()).toHaveLength(513);

    // An off-design group (e.g., secondary/preview render) merges while drawnDesign is unchanged.
    createShapeObject(offDesign[0]!, false);
    flushGroupDisplayMerges();
    expect(groupDisplayMeshesKept()).toContain("off-design-0");

    // Re-merging an in-design group must evict off-design-0 instead of hitting a stale fast-return.
    createShapeObject({ ...live[0]!, width: live[0]!.width + 2 }, false);
    flushGroupDisplayMerges();

    const keptIds = groupDisplayMeshesKept();
    expect(keptIds).not.toContain("off-design-0");
    expect(keptIds).toHaveLength(513);
  }, 30_000);
});
