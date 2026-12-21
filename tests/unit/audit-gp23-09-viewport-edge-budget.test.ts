import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  pruneUnusedSharedViewportResources,
  releaseSharedShapeGeometry,
  sharedEdgesGeometryCache,
  sharedShapeGeometryCache,
} from "@/components/workplane/ViewportOverlays";
import {
  retainSharedShapeGeometry,
  sharedShapeGeometry,
} from "@/components/workplane/viewportShapeObjects";

function fakeGeometry(vertices: number) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vertices * 3), 3));
  return geo;
}

describe("audit gp23-09: shared geometry cache accounts for cached edge buffers", () => {
  it("evicts unused heavy geometries whose mesh + cached EdgesGeometry exceed the 2.5M vertex budget without double-counting aliased calm edges", () => {
    pruneUnusedSharedViewportResources();
    const edgeDisposes: THREE.BufferGeometry[] = [];
    const makeWithEdges = (key: string, meshVerts: number, edgeVertsA: number, edgeVertsB: number) => {
      const geo = sharedShapeGeometry(key, () => fakeGeometry(meshVerts));
      const mesh = new THREE.Mesh(geo);
      retainSharedShapeGeometry(mesh, geo);
      const edgeA = fakeGeometry(edgeVertsA) as THREE.EdgesGeometry;
      const edgeB = fakeGeometry(edgeVertsB) as THREE.EdgesGeometry;
      vi.spyOn(edgeA, "dispose").mockImplementation(() => { edgeDisposes.push(edgeA); });
      vi.spyOn(edgeB, "dispose").mockImplementation(() => { edgeDisposes.push(edgeB); });
      // Alias -1 (CALM_EDGES_KEY) to edgeA to verify unique counting.
      sharedEdgesGeometryCache.set(geo, new Map<number, THREE.EdgesGeometry>([[14, edgeA], [1, edgeB], [-1, edgeA]]));
      return { geo, mesh, edgeA, edgeB };
    };

    // Each entry has 700k mesh + 350k + 350k unique edge vertices = 1.4M vertices (like a 600-1000mm open-pattern board).
    // Without counting cached edges, 3 * 700k = 2.1M <= 2.5M so all 3 would stay (4.2M actual vertices retained).
    const a = makeWithEdges("gp23-09-edge-a", 700_000, 350_000, 350_000);
    const b = makeWithEdges("gp23-09-edge-b", 700_000, 350_000, 350_000);
    const c = makeWithEdges("gp23-09-edge-c", 700_000, 350_000, 350_000);

    releaseSharedShapeGeometry(a.mesh);
    expect(sharedShapeGeometryCache.has("gp23-09-edge-a")).toBe(true);
    releaseSharedShapeGeometry(b.mesh);
    // 1.4M + 1.4M = 2.8M > 2.5M -> oldest unused (a) is evicted along with both of its edge buffers.
    expect(sharedShapeGeometryCache.has("gp23-09-edge-a")).toBe(false);
    expect(edgeDisposes).toContain(a.edgeA);
    expect(edgeDisposes).toContain(a.edgeB);
    expect(sharedShapeGeometryCache.has("gp23-09-edge-b")).toBe(true);

    releaseSharedShapeGeometry(c.mesh);
    // Again 1.4M + 1.4M = 2.8M > 2.5M -> b is evicted, leaving only c (1.4M <= 2.5M).
    expect(sharedShapeGeometryCache.has("gp23-09-edge-b")).toBe(false);
    expect(sharedShapeGeometryCache.has("gp23-09-edge-c")).toBe(true);

    // Verify aliased calm edges (-1 -> same object as 14) are NOT double-counted:
    // 600k mesh + 400k single edge (aliased under two keys) = 1.0M each; two fit (2.0M <= 2.5M) without evicting.
    pruneUnusedSharedViewportResources();
    const d1 = sharedShapeGeometry("gp23-09-alias-1", () => fakeGeometry(600_000));
    const m1 = new THREE.Mesh(d1);
    retainSharedShapeGeometry(m1, d1);
    const sharedEdge1 = fakeGeometry(400_000) as THREE.EdgesGeometry;
    sharedEdgesGeometryCache.set(d1, new Map<number, THREE.EdgesGeometry>([[25, sharedEdge1], [-1, sharedEdge1]]));
    const d2 = sharedShapeGeometry("gp23-09-alias-2", () => fakeGeometry(600_000));
    const m2 = new THREE.Mesh(d2);
    retainSharedShapeGeometry(m2, d2);
    const sharedEdge2 = fakeGeometry(400_000) as THREE.EdgesGeometry;
    sharedEdgesGeometryCache.set(d2, new Map<number, THREE.EdgesGeometry>([[25, sharedEdge2], [-1, sharedEdge2]]));

    releaseSharedShapeGeometry(m1);
    releaseSharedShapeGeometry(m2);
    expect(sharedShapeGeometryCache.has("gp23-09-alias-1")).toBe(true);
    expect(sharedShapeGeometryCache.has("gp23-09-alias-2")).toBe(true);

    pruneUnusedSharedViewportResources();
  });
});
