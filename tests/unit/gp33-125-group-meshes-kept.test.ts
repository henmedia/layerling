import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { flushGroupDisplayMerges, forgetGroupDisplayMeshes, groupDisplayMeshesKept, rebuildShapes } from "@/components/workplane/viewportShapeObjects";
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

const part = (id: string, x: number) => ({ id, name: id, kind: "box", color: "#d41721", x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }) as unknown as WorkplaneShape;
const viewState = () => ({ scene: new THREE.Scene(), shapeLayer: new THREE.Group(), helperLayer: new THREE.Group(), shapeRecords: new Map(), sectionPlane: null, officialShapeLayerActive: false, needsRender: false }) as unknown as ThreeState;
const merged = (state: ThreeState, id: string) => !state.shapeRecords.get(id)!.object.children.some((child) => child.userData.groupedShapeContent);

async function groups(count: number, name = "group") {
  const { group } = await buildGroupedShapeFromSelection([part("a", 0), part("b", 5)], 100_000);
  return Array.from({ length: count }, (_, index) => ({ ...group!, id: `${name}-${index}`, x: index * 20 }));
}

describe("package 125: the merged bodies kept for groups", () => {
  it("come to rest in a design with more groups than are kept for the ones no longer there", async () => {
    const state = viewState();
    const shapes = await groups(515);
    rebuildShapes(state, shapes, []);
    flushGroupDisplayMerges();
    // As the view draws again after a merge.
    rebuildShapes(state, shapes, []);
    expect(shapes.filter((shape) => !merged(state, shape.id)).map((shape) => shape.id)).toEqual([]);
  });

  it("let go of the oldest groups no longer in the design past the limit, never of one that is, hidden or not", async () => {
    const state = viewState();
    const gone = await groups(510, "gone");
    const here = await groups(3, "here");
    rebuildShapes(state, [here[0], ...gone, ...here.slice(1)], []);
    flushGroupDisplayMerges();
    expect(groupDisplayMeshesKept()).toHaveLength(513);
    const now = [{ ...here[0], hidden: true }, ...here.slice(1), ...(await groups(1, "new"))];
    rebuildShapes(state, now, []);
    flushGroupDisplayMerges();
    expect(groupDisplayMeshesKept()).toEqual(["here-0", ...gone.slice(2).map((shape) => shape.id), "here-1", "here-2", "new-0"]);
  });
});
