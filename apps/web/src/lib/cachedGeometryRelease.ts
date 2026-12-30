import type * as THREE from "three";

/**
 * Gives back the graphics memory of geometries that are kept in a cache and are no longer drawn.
 *
 * The view keeps the geometry of an imported mesh, of a merged group and of their edges in caches keyed by
 * the mesh (viewportShapeObjects.ts), marked `userData.cached`, and disposeObject leaves a marked geometry
 * alone, since another object may draw it. So none of them was ever disposed: the renderer kept the buffers
 * and the vertex array of every mesh a session had ever shown - each state of a mesh that was simplified,
 * cut or coloured, every design opened - and with them the arrays they were filled from, until the tab was
 * closed. Being collected does not free them; only dispose() does.
 *
 * A marked geometry that leaves a scene is noted here, and a moment later, when nothing in a watched scene
 * draws it any more, it is disposed. That frees the buffers only: the geometry and its search tree stay in
 * their cache for as long as the mesh lives, and one that is drawn again (Undo) is simply uploaded again.
 * It waits a moment because the view often takes an object out to put its like back in at once.
 */
const SWEEP_DELAY_MS = 1500;

const released = new Set<THREE.BufferGeometry>();
const scenes = new Set<THREE.Object3D>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** A scene whose objects count as drawing their geometries. */
export function watchCachedGeometries(scene: THREE.Object3D) {
  scenes.add(scene);
}

/** The scene is gone: what only it drew is disposed now. */
export function unwatchCachedGeometries(scene: THREE.Object3D) {
  scenes.delete(scene);
  sweepCachedGeometries();
}

/** Called for a cached geometry whose object has left a scene (disposeObject). */
export function noteCachedGeometryReleased(geometry: THREE.BufferGeometry) {
  released.add(geometry);
  if (timer === undefined) timer = setTimeout(sweepCachedGeometries, SWEEP_DELAY_MS);
}

/** Disposes every noted geometry that no watched scene draws. Returns how many. */
export function sweepCachedGeometries() {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  if (released.size === 0) return 0;
  const drawn = new Set<THREE.BufferGeometry>();
  // A coloured copy of a mesh shares the arrays of its points with the plain one: disposing either deletes
  // the buffer the other is drawn from, so one whose arrays are still drawn waits for the next round.
  const drawnAttributes = new Set<unknown>();
  for (const scene of scenes) {
    scene.traverse((child) => {
      const geometry = (child as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!geometry || drawn.has(geometry)) return;
      drawn.add(geometry);
      for (const name in geometry.attributes) drawnAttributes.add(geometry.attributes[name]);
      if (geometry.index) drawnAttributes.add(geometry.index);
    });
  }
  let disposed = 0;
  for (const geometry of [...released]) {
    if (drawn.has(geometry)) {
      // Drawn again since: nothing to free, and it is noted anew when it leaves.
      released.delete(geometry);
      continue;
    }
    const shared = Object.values(geometry.attributes).some((attribute) => drawnAttributes.has(attribute))
      || (geometry.index !== null && drawnAttributes.has(geometry.index));
    if (shared) continue;
    released.delete(geometry);
    geometry.dispose();
    disposed += 1;
  }
  // Any geometry still in `released` shares attributes with one currently drawn in a watched scene.
  // Do not re-arm a polling timer while idle; the next release or scene unwatch will sweep it.
  return disposed;
}
