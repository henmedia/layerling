import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { noteCachedGeometryReleased, sweepCachedGeometries, unwatchCachedGeometries, watchCachedGeometries } from "@/lib/cachedGeometryRelease";

/*
 * The view's cached geometries (imported meshes, merged groups, their edges) were never disposed, so the
 * renderer kept the buffers of every mesh a session had shown (29.11.2026).
 */

afterEach(() => {
  vi.restoreAllMocks();
});

describe("cached geometries give their buffers back once nothing draws them", () => {
  function cachedGeometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    geometry.userData.cached = true;
    const disposed = vi.fn();
    geometry.addEventListener("dispose", disposed);
    return { geometry, disposed };
  }

  it("disposes one that left the scene, and leaves one that is still drawn", () => {
    const scene = new THREE.Scene();
    watchCachedGeometries(scene);
    const gone = cachedGeometry();
    const drawn = cachedGeometry();
    scene.add(new THREE.Mesh(drawn.geometry));
    noteCachedGeometryReleased(gone.geometry);
    noteCachedGeometryReleased(drawn.geometry);
    expect(sweepCachedGeometries()).toBe(1);
    expect(gone.disposed).toHaveBeenCalledTimes(1);
    expect(drawn.disposed).not.toHaveBeenCalled();
    // Taken out later, it is noted again and goes then.
    scene.clear();
    noteCachedGeometryReleased(drawn.geometry);
    expect(sweepCachedGeometries()).toBe(1);
    expect(drawn.disposed).toHaveBeenCalledTimes(1);
    unwatchCachedGeometries(scene);
  });

  it("waits with one whose arrays another drawn geometry shares, and frees it when that one is gone", () => {
    const scene = new THREE.Scene();
    watchCachedGeometries(scene);
    const plain = cachedGeometry();
    const coloured = new THREE.BufferGeometry();
    coloured.setAttribute("position", plain.geometry.getAttribute("position"));
    coloured.userData.cached = true;
    const mesh = new THREE.Mesh(coloured);
    scene.add(mesh);
    noteCachedGeometryReleased(plain.geometry);
    expect(sweepCachedGeometries()).toBe(0);
    expect(plain.disposed).not.toHaveBeenCalled();
    scene.remove(mesh);
    expect(sweepCachedGeometries()).toBe(1);
    expect(plain.disposed).toHaveBeenCalledTimes(1);
    unwatchCachedGeometries(scene);
  });

  it("sweeps by itself a moment after a geometry was noted", () => {
    vi.useFakeTimers();
    try {
      const scene = new THREE.Scene();
      watchCachedGeometries(scene);
      const gone = cachedGeometry();
      noteCachedGeometryReleased(gone.geometry);
      expect(gone.disposed).not.toHaveBeenCalled();
      vi.advanceTimersByTime(2000);
      expect(gone.disposed).toHaveBeenCalledTimes(1);
      unwatchCachedGeometries(scene);
    } finally {
      vi.useRealTimers();
    }
  });
});
