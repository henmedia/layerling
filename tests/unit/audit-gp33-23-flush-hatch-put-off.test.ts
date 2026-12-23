import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { syncFlushHatchOverlay } from "@/components/workplane/viewportShapeObjects";
import { buildFlushHatchMesh, collectShapeSurfaceMeshes, computeFlushHatch } from "@/lib/flushHatch";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp33-23: with 300 parts selected the hatching of flush faces held up every arrow key for half a second, and
 * duplicating them for 4 to 7 s. What takes longer than a moment is put off: gone at once, back when the hands rest.
 */

const SIDE = 14;

function box(id: string, x: number, z: number) {
  const object = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 10, 12), new THREE.MeshStandardMaterial());
  mesh.userData.shapeSurface = true;
  mesh.position.y = 5;
  object.add(mesh);
  object.position.set(x, 0, z);
  object.updateMatrixWorld(true);
  return { shape: { id, kind: "box", x, z, elevation: 0, width: 12, depth: 12, height: 10 } as WorkplaneShape, object };
}

/** Boxes on a grid, each overlapping its neighbours: far more pairs than are worked out at once. */
function plateOfBoxes(side = SIDE) {
  const records = new Map(Array.from({ length: side * side }, (_, i) => {
    const record = box(`b${i}`, (i % side) * 10, Math.floor(i / side) * 10);
    return [record.shape.id, record] as const;
  }));
  const state = {
    flushHatchLayer: new THREE.Group(), shapeRecords: records, officialShapeLayerActive: false, sectionPlane: null, needsRender: false,
  } as unknown as ThreeState;
  return { state, records, ids: [...records.keys()] };
}

/** A clock on which every look at it takes this long: no machine is too fast or too slow for these tests. */
let tick = 0;
beforeEach(() => {
  vi.useFakeTimers();
  let now = 0;
  tick = 5;
  vi.spyOn(performance, "now").mockImplementation(() => (now += tick));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const drawn = (state: ThreeState) => {
  const overlay = state.flushHatchLayer.children[0];
  return overlay ? (overlay.children as THREE.Mesh[]).map((mesh) => [...(mesh.geometry.getAttribute("position").array as Float32Array)]) : null;
};
/** What the whole calculation in one go draws for the scene as it is now. */
const inOneGo = (state: ThreeState, ids: string[]) => {
  const bodies = [...state.shapeRecords].map(([id, record]) => ({ id, meshes: collectShapeSurfaceMeshes(record.object) }));
  const overlay = buildFlushHatchMesh(computeFlushHatch(bodies, ids));
  return overlay ? (overlay.children as THREE.Mesh[]).map((mesh) => [...(mesh.geometry.getAttribute("position").array as Float32Array)]) : null;
};
const moveAll = (state: ThreeState, ids: string[], x: number) => ids.forEach((id) => { state.shapeRecords.get(id)!.object.position.x += x; });

describe("a long hatching of flush faces is put off (audit gp33-23)", () => {
  it("does not hold up the key, leaves nothing in the old place and comes back the same", () => {
    const { state, ids } = plateOfBoxes();
    tick = 0;
    syncFlushHatchOverlay(state, true, ids);
    expect(drawn(state)).toEqual(inOneGo(state, ids));
    tick = 5;
    moveAll(state, ids.slice(0, 90), 1);
    state.needsRender = false;
    syncFlushHatchOverlay(state, true, ids);
    // Taken away with the key, and drawn that way.
    expect(drawn(state)).toBeNull();
    expect(state.needsRender).toBe(true);
    vi.advanceTimersByTime(150);
    expect(drawn(state)).toBeNull();
    state.needsRender = false;
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, ids));
    expect(state.needsRender).toBe(true);
  });

  it("begins its rest anew with every key, and draws only the last place", () => {
    const { state, ids } = plateOfBoxes();
    for (let press = 0; press < 5; press += 1) {
      moveAll(state, ids.slice(0, 90), 1);
      syncFlushHatchOverlay(state, true, ids);
      vi.advanceTimersByTime(150);
      expect(drawn(state)).toBeNull();
    }
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, ids));
  });

  it("goes on when it is asked for the same once more, instead of beginning again", () => {
    const { state, ids } = plateOfBoxes();
    // Asked again and again, sooner than the hands would count as resting: begun anew each time it would never come.
    for (let ask = 0; ask < 60; ask += 1) {
      syncFlushHatchOverlay(state, true, ids);
      expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
      vi.advanceTimersByTime(100);
    }
    expect(drawn(state)).toEqual(inOneGo(state, ids));
  });

  it("draws nothing once it is switched off, nothing is selected or the parts are gone", () => {
    for (const stop of [
      ({ state, ids }: ReturnType<typeof plateOfBoxes>) => syncFlushHatchOverlay(state, false, ids),
      ({ state }: ReturnType<typeof plateOfBoxes>) => syncFlushHatchOverlay(state, true, []),
      // The view closes: its records go without a word to the hatching.
      ({ state }: ReturnType<typeof plateOfBoxes>) => state.shapeRecords.clear(),
    ]) {
      const scene = plateOfBoxes();
      syncFlushHatchOverlay(scene.state, true, scene.ids);
      expect(vi.getTimerCount()).toBe(1);
      stop(scene);
      vi.runAllTimers();
      expect(drawn(scene.state)).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    }
  });

  it("takes the place of parts that moved between two slices, not the one it began with", () => {
    const { state, ids } = plateOfBoxes();
    syncFlushHatchOverlay(state, true, ids);
    vi.advanceTimersByTime(215);
    moveAll(state, ids.slice(0, 50), 3);
    state.shapeRecords.forEach((record) => record.object.updateMatrixWorld(true));
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, ids));
  });

  it("gives way to a drag, and the drop brings it back", () => {
    const { state, ids } = plateOfBoxes();
    syncFlushHatchOverlay(state, true, ids);
    moveAll(state, ids.slice(0, 90), 2);
    syncFlushHatchOverlay(state, true, ids, true);
    vi.runAllTimers();
    expect(drawn(state)).toBeNull();
    syncFlushHatchOverlay(state, true, ids);
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, ids));
  });

  it("draws nothing in the middle of a drag, however long the hand rests, and is worked out after the drop", () => {
    const { state, ids } = plateOfBoxes();
    // Past the pause between two frames that work it out.
    tick = 100;
    performance.now();
    tick = 5;
    // The first frame of a drag that knows nothing yet of a long hatching.
    syncFlushHatchOverlay(state, true, ids, true);
    expect(drawn(state)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    moveAll(state, ids.slice(0, 90), 2);
    syncFlushHatchOverlay(state, true, ids, true);
    vi.advanceTimersByTime(5000);
    expect(drawn(state)).toBeNull();
    syncFlushHatchOverlay(state, true, ids);
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, ids));
  });

  it("is drawn at once with a few parts on a slow machine, but holds up only one key", () => {
    const { state, ids } = plateOfBoxes(3);
    let way = -1;
    const key = () => {
      way = -way;
      moveAll(state, [ids[4]], way);
      syncFlushHatchOverlay(state, true, [ids[4]]);
    };
    tick = 20;
    key();
    expect(drawn(state)).toEqual(inOneGo(state, [ids[4]]));
    expect(vi.getTimerCount()).toBe(0);
    // The one before took long: this one waits until the hands rest.
    key();
    expect(drawn(state)).toBeNull();
    tick = 0;
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, [ids[4]]));
    // Fast again: at once again.
    key();
    expect(drawn(state)).toEqual(inOneGo(state, [ids[4]]));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("with a few parts of much detail holds up the first key for one pair, and the next ones not at all", () => {
    const { state, ids } = plateOfBoxes(3);
    /** How often the clock is looked at: twice around the work, once more for every pair. */
    const looks = () => {
      const before = vi.mocked(performance.now).mock.calls.length;
      moveAll(state, ids, 1);
      syncFlushHatchOverlay(state, true, ids);
      expect(drawn(state)).toBeNull();
      return vi.mocked(performance.now).mock.calls.length - before;
    };
    tick = 1000;
    const first = looks();
    expect(first).toBeLessThanOrEqual(5);
    expect(looks()).toBeLessThan(first);
    vi.runAllTimers();
    expect(drawn(state)).toEqual(inOneGo(state, ids));
  });

  it("ends with the view, and with a carry follows the parts back", () => {
    const { state, ids } = plateOfBoxes();
    syncFlushHatchOverlay(state, true, ids);
    expect(vi.getTimerCount()).toBe(1);
    syncFlushHatchOverlay(state, false, []);
    expect(vi.getTimerCount()).toBe(0);

    const view = readFileSync(join(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const between = (from: string, to: string) => {
      const start = view.indexOf(from);
      expect(start).toBeGreaterThan(-1);
      const end = view.indexOf(to, start);
      expect(end).toBeGreaterThan(start);
      return view.slice(start, end);
    };
    // The view closes: the wait ends with it, not only the drawing.
    expect(between("disposeOrbitControls(state.controls);", "disposeViewportScene(state.scene, state.renderer);"))
      .toContain("syncFlushHatchOverlay(state, false, []);");
    // Carried parts are dragged parts; after Esc and after the click they are where the shapes say.
    expect(between("const moveCarry = useCallback(", "}, [cruiseTarget]);"))
      .toContain('syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current, true);');
    expect(between("carryStartRef.current = shapesRef.current.filter(", "}, [carryIds]);"))
      .toMatch(/updateShapeObjectTransform\(object, shape\);[^]*syncFlushHatchOverlay\(state, workspaceRef\.current\.flushFaces === "hatch", selectedIdsRef\.current\);/);
  });
});
