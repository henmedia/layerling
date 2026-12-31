import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { noteCachedGeometryReleased, sweepCachedGeometries, unwatchCachedGeometries, watchCachedGeometries } from "@/lib/cachedGeometryRelease";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function makeSharedPair() {
  const plain = new THREE.BufferGeometry();
  plain.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  plain.userData.cached = true;
  const plainDisposed = vi.fn();
  plain.addEventListener("dispose", plainDisposed);

  const coloured = new THREE.BufferGeometry();
  coloured.setAttribute("position", plain.getAttribute("position"));
  coloured.userData.cached = true;
  const colouredDisposed = vi.fn();
  coloured.addEventListener("dispose", colouredDisposed);

  return { plain, plainDisposed, coloured, colouredDisposed };
}

describe("Audit gp48-22: sweepCachedGeometries stops re-arming timer when only shared geometries remain", () => {
  it("stops the timer when plain is released first while coloured stays drawn, and frees both when coloured leaves", () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    watchCachedGeometries(scene);
    const { plain, plainDisposed, coloured, colouredDisposed } = makeSharedPair();
    const plainMesh = new THREE.Mesh(plain);
    const colouredMesh = new THREE.Mesh(coloured);
    scene.add(plainMesh, colouredMesh);
    const traverseSpy = vi.spyOn(scene, "traverse");

    try {
      // Order 1: release plain first while coloured still draws the shared attribute.
      scene.remove(plainMesh);
      noteCachedGeometryReleased(plain);
      vi.advanceTimersByTime(1500);
      expect(plainDisposed).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
      const traversesAfterFirstSweep = traverseSpy.mock.calls.length;

      // Stay idle for 60 s: timer must not re-arm or traverse the scene repeatedly.
      vi.advanceTimersByTime(60_000);
      expect(vi.getTimerCount()).toBe(0);
      expect(traverseSpy.mock.calls.length).toBe(traversesAfterFirstSweep);
      expect(plainDisposed).not.toHaveBeenCalled();

      // Now release coloured: the subsequent sweep must free both coloured and plain.
      scene.remove(colouredMesh);
      noteCachedGeometryReleased(coloured);
      vi.advanceTimersByTime(1500);
      expect(colouredDisposed).toHaveBeenCalledTimes(1);
      expect(plainDisposed).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      scene.clear();
      unwatchCachedGeometries(scene);
      sweepCachedGeometries();
    }
  });

  it("stops the timer when coloured is released first while plain stays drawn, and frees both when plain leaves", () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    watchCachedGeometries(scene);
    const { plain, plainDisposed, coloured, colouredDisposed } = makeSharedPair();
    const plainMesh = new THREE.Mesh(plain);
    const colouredMesh = new THREE.Mesh(coloured);
    scene.add(plainMesh, colouredMesh);
    const traverseSpy = vi.spyOn(scene, "traverse");

    try {
      // Order 2: release coloured first while plain still draws the shared attribute.
      scene.remove(colouredMesh);
      noteCachedGeometryReleased(coloured);
      vi.advanceTimersByTime(1500);
      expect(colouredDisposed).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
      const traversesAfterFirstSweep = traverseSpy.mock.calls.length;

      // Stay idle for 60 s: no polling timer.
      vi.advanceTimersByTime(60_000);
      expect(vi.getTimerCount()).toBe(0);
      expect(traverseSpy.mock.calls.length).toBe(traversesAfterFirstSweep);

      // Now release plain: both geometries are freed.
      scene.remove(plainMesh);
      noteCachedGeometryReleased(plain);
      vi.advanceTimersByTime(1500);
      expect(plainDisposed).toHaveBeenCalledTimes(1);
      expect(colouredDisposed).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      scene.clear();
      unwatchCachedGeometries(scene);
      sweepCachedGeometries();
    }
  });

  it("frees waiting shared geometry immediately when the scene is unwatched", () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    watchCachedGeometries(scene);
    const { plain, plainDisposed, coloured } = makeSharedPair();
    scene.add(new THREE.Mesh(coloured));

    try {
      noteCachedGeometryReleased(plain);
      vi.advanceTimersByTime(1500);
      expect(plainDisposed).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);

      unwatchCachedGeometries(scene);
      expect(plainDisposed).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      scene.clear();
      unwatchCachedGeometries(scene);
      sweepCachedGeometries();
    }
  });
});
