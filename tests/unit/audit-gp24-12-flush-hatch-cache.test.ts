import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { syncFlushHatchOverlay } from "@/components/workplane/viewportShapeObjects";
import { buildFlushHatchMesh, collectShapeSurfaceMeshes, computeFlushHatch, type FlushHatchBodyInput } from "@/lib/flushHatch";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

function makeBoxRecord(id: string, x: number, y = 0, z = 0, segs = 4) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(20, 10, 20, segs, 1, segs),
    new THREE.MeshStandardMaterial(),
  );
  mesh.userData.shapeSurface = true;
  mesh.position.y = 5;
  group.add(mesh);
  group.position.set(x, y, z);
  group.updateMatrixWorld(true);
  const shape = { id, kind: "box", x, z, elevation: y, width: 20, depth: 20, height: 10 } as WorkplaneShape;
  return { shape, object: group };
}

function makeState(records: Array<[string, ReturnType<typeof makeBoxRecord>]>) {
  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  return {
    flushHatchLayer,
    shapeRecords: new Map(records),
    officialShapeLayerActive: false,
    sectionPlane: null,
    needsRender: false,
    flushHatchLastSyncMs: 0,
    flushHatchLastDurationMs: 0,
  } as unknown as ThreeState;
}

describe("audit gp24-12: syncFlushHatchOverlay caching, material reuse, and 300-step memory", () => {
  it("skips recomputation and GPU churn when scene geometry, transforms, and selection are unchanged", () => {
    const state = makeState([
      ["a", makeBoxRecord("a", 0, 0, 0)],
      ["b", makeBoxRecord("b", 10, 0, 0)],
    ]);

    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);
    const firstOverlay = state.flushHatchLayer.children[0] as THREE.Group;
    expect(firstOverlay.children).toHaveLength(1);
    const firstMesh = firstOverlay.children[0] as THREE.Mesh;
    const firstGeo = firstMesh.geometry;
    const firstMat = firstMesh.material;

    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, "dispose");
    const matDisposeSpy = vi.spyOn(THREE.Material.prototype, "dispose");
    try {
      // Unchanged sync (e.g. theme/color/workspace change or duplicate React effect)
      state.needsRender = false;
      syncFlushHatchOverlay(state, true, ["a"], false);
      expect(state.flushHatchLayer.children[0]).toBe(firstOverlay);
      expect(firstOverlay.children[0]).toBe(firstMesh);
      expect((firstOverlay.children[0] as THREE.Mesh).geometry).toBe(firstGeo);
      expect((firstOverlay.children[0] as THREE.Mesh).material).toBe(firstMat);
      expect(geoDisposeSpy).not.toHaveBeenCalled();
      expect(matDisposeSpy).not.toHaveBeenCalled();
      expect(state.needsRender).toBe(false);

      // Toggling sectionPlane on an unchanged scene updates clippingPlanes without rebuilding geometry
      const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5);
      state.sectionPlane = plane;
      syncFlushHatchOverlay(state, true, ["a"], false);
      expect((firstMat as THREE.MeshBasicMaterial).clippingPlanes).toEqual([plane]);
      expect(geoDisposeSpy).not.toHaveBeenCalled();
      expect(matDisposeSpy).not.toHaveBeenCalled();
      expect(state.needsRender).toBe(true);

      // Moving body B still overlaps -> swaps geometry in place while reusing overlay, mesh & material
      state.shapeRecords.get("b")!.object.position.x = 5;
      syncFlushHatchOverlay(state, true, ["a"], false);
      expect(state.flushHatchLayer.children[0]).toBe(firstOverlay);
      expect(firstOverlay.children[0]).toBe(firstMesh);
      expect((firstOverlay.children[0] as THREE.Mesh).material).toBe(firstMat);
      expect((firstOverlay.children[0] as THREE.Mesh).geometry).not.toBe(firstGeo);
      expect(geoDisposeSpy).toHaveBeenCalledTimes(1);
      expect(matDisposeSpy).not.toHaveBeenCalled();
    } finally {
      geoDisposeSpy.mockRestore();
      matDisposeSpy.mockRestore();
    }
  });

  it("restores flush hatch on unthrottled release after drag-budget pause even when returned to the start position", () => {
    const state = makeState([
      ["a", makeBoxRecord("a", 0, 0, 0)],
      ["b", makeBoxRecord("b", 10, 0, 0)],
    ]);

    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // Simulate previous sync exceeding drag budget -> throttled drag clears overlay
    state.flushHatchLastDurationMs = 25;
    syncFlushHatchOverlay(state, true, ["a"], true);
    expect(state.flushHatchLayer.children).toHaveLength(0);

    // Drag is cancelled back at the exact same start position -> unthrottled release MUST restore overlay
    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // External layer disposal (e.g. modifier switch) also forces rebuild on next sync
    disposeChildren(state.flushHatchLayer);
    expect(state.flushHatchLayer.children).toHaveLength(0);
    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);
  });

  it("stays bit-identical to uncached output and leaks zero geometries or materials over a 300-step session", () => {
    const records: Array<[string, ReturnType<typeof makeBoxRecord>]> = [];
    for (let i = 0; i < 12; i += 1) {
      records.push([`s${i}`, makeBoxRecord(`s${i}`, (i % 4) * 20, 0, Math.floor(i / 4) * 20, 3)]);
    }
    const state = makeState(records);

    const liveHatchGeos = new Set<THREE.BufferGeometry>();
    const liveHatchMats = new Set<THREE.Material>();
    let matDisposals = 0;
    const origGeoDispose = THREE.BufferGeometry.prototype.dispose;
    const origMatDispose = THREE.Material.prototype.dispose;
    THREE.BufferGeometry.prototype.dispose = function () {
      liveHatchGeos.delete(this);
      return origGeoDispose.call(this);
    };
    THREE.Material.prototype.dispose = function () {
      if (liveHatchMats.delete(this)) matDisposals += 1;
      return origMatDispose.call(this);
    };

    try {
      let dynamicIdx = 0;
      let selected = ["s5"];
      for (let step = 0; step < 300; step += 1) {
        const phase = step % 6;
        if (phase === 0) {
          syncFlushHatchOverlay(state, true, selected, false);
        } else if (phase === 1) {
          state.shapeRecords.get("s5")!.object.position.x = 20 + (step % 4) * 2;
          state.flushHatchLastSyncMs = 0;
          // This test is about reuse and memory, not the drag budget: a slow machine must not pause the hatch here.
          state.flushHatchLastDurationMs = 0;
          syncFlushHatchOverlay(state, true, selected, true);
        } else if (phase === 2) {
          syncFlushHatchOverlay(state, true, selected, false);
        } else if (phase === 3) {
          const nid = `tmp${dynamicIdx++}`;
          state.shapeRecords.set(nid, makeBoxRecord(nid, 20, 10, 20, 2));
          selected = [nid];
          syncFlushHatchOverlay(state, true, selected, false);
        } else if (phase === 4) {
          const oldId = `tmp${dynamicIdx - 1}`;
          const old = state.shapeRecords.get(oldId);
          if (old) {
            disposeChildren(old.object);
            state.shapeRecords.delete(oldId);
          }
          selected = ["s5"];
          syncFlushHatchOverlay(state, true, selected, false);
        } else {
          state.shapeRecords.get("s5")!.object.position.x = 20;
          syncFlushHatchOverlay(state, true, selected, false);
        }

        state.flushHatchLayer.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            liveHatchGeos.add(child.geometry);
            if (!Array.isArray(child.material)) liveHatchMats.add(child.material);
          }
        });

        // Spot-check bit-identity against uncached computeFlushHatch every 15 steps
        if (step % 15 === 0) {
          const bodies: FlushHatchBodyInput[] = [];
          state.shapeRecords.forEach((rec, id) => {
            if (rec.shape.hidden || !rec.object.visible) return;
            const meshes = collectShapeSurfaceMeshes(rec.object);
            if (meshes.length > 0) bodies.push({ id, meshes });
          });
          const refOverlay = buildFlushHatchMesh(computeFlushHatch(bodies, selected));
          if (!refOverlay) {
            expect(state.flushHatchLayer.children).toHaveLength(0);
          } else {
            expect(state.flushHatchLayer.children).toHaveLength(1);
            const curVisible = new Map<string, THREE.Mesh>();
            state.flushHatchLayer.traverseVisible((child) => {
              if (child instanceof THREE.Mesh) curVisible.set(child.name, child);
            });
            const refVisible = new Map<string, THREE.Mesh>();
            refOverlay.traverseVisible((child) => {
              if (child instanceof THREE.Mesh) refVisible.set(child.name, child);
            });
            expect([...curVisible.keys()].sort()).toEqual([...refVisible.keys()].sort());
            for (const [name, refMesh] of refVisible) {
              const cur = curVisible.get(name)!;
              expect(cur.renderOrder).toBe(refMesh.renderOrder);
              expect(cur.geometry.getAttribute("position").array).toEqual(refMesh.geometry.getAttribute("position").array);
              expect(cur.geometry.getAttribute("uv").array).toEqual(refMesh.geometry.getAttribute("uv").array);
              refMesh.geometry.dispose();
              (refMesh.material as THREE.Material).dispose();
            }
          }
        }
      }

      // Per-orientation materials were reused throughout the continuous 300-step session
      expect(matDisposals).toBe(0);
      expect(liveHatchGeos.size).toBeLessThanOrEqual(2);
      expect(liveHatchMats.size).toBeLessThanOrEqual(2);

      // Disabling hatch disposes the remaining geometry and material cleanly
      syncFlushHatchOverlay(state, false, selected, false);
      expect(liveHatchGeos.size).toBe(0);
      expect(liveHatchMats.size).toBe(0);
    } finally {
      THREE.BufferGeometry.prototype.dispose = origGeoDispose;
      THREE.Material.prototype.dispose = origMatDispose;
    }
  });
});

describe("audit gp24-12: a cache hit keeps the drag budget of the last real compute", () => {
  it("still pauses the hatch on the first drag frame after an unchanged sync when the last compute was slow", () => {
    const state = makeState([
      ["a", makeBoxRecord("a", 0, 0, 0)],
      ["b", makeBoxRecord("b", 10, 0, 0)],
    ]);
    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);
    // Pretend the last real compute was slow, then an unchanged sync hits the cache.
    state.flushHatchLastDurationMs = 50;
    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(state.flushHatchLastDurationMs).toBe(50);
    // The first throttled drag frame pauses the hatch, as an uncached sync would.
    state.flushHatchLastSyncMs = 0;
    state.shapeRecords.get("b")!.object.position.x = 5;
    syncFlushHatchOverlay(state, true, ["a"], true);
    expect(state.flushHatchLayer.children).toHaveLength(0);
  });
});
