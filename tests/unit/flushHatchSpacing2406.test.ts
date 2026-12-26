import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { scaleFlushHatchToView, type FrameState } from "@/components/workplane/renderFrame";
import { buildFlushHatchMesh, computeFlushHatch, flushHatchSpacing, flushHatchTexture, type FlushHatchBodyInput } from "@/lib/flushHatch";

/*
 * Discussion #2406: the stripes of flush faces were as wide as the flush places are large, so the same face had narrow
 * stripes with one body selected and wide ones with another. Now only the zoom of the view counts.
 */

/** A box from its lowest corner. */
function box(id: string, [x, y, z]: number[], [w, h, d]: number[]): FlushHatchBodyInput {
  return { id, meshes: [{ geometry: new THREE.BoxGeometry(w, h, d), matrixWorld: new THREE.Matrix4().makeTranslation(x + w / 2, y + h / 2, z + d / 2) }] };
}

/** The spacing a view of this height draws with, its camera this far from the pivot. */
function spacingOfView(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, target: THREE.Vector3, height = 800, shown = true) {
  const renderer = { getSize: (size: THREE.Vector2) => size.set(1200, height) } as unknown as FrameState["renderer"];
  const scene = new THREE.Scene();
  const layer = new THREE.Group();
  layer.name = "FlushHatch";
  layer.visible = shown;
  scene.add(layer);
  scaleFlushHatchToView({ renderer, scene, camera, controls: { target } });
  const { repeat } = flushHatchTexture();
  expect(repeat.x).toBe(repeat.y);
  return 1 / repeat.x;
}

describe("the stripes of flush faces (Discussion #2406)", () => {
  // A box, a bar with its top at the rim of the box, and a lid on both.
  const bodies = [box("box", [0, 0, 0], [72, 20, 41]), box("bar", [26, 0, -10], [20, 20, 88]), box("lid", [0, 20, 0], [72, 3, 41])];

  it("lie the same way and as wide on the bar, whichever body is selected", () => {
    // How the stripes run over a spot on the bar: the texture place of its corner, from every triangle that covers it.
    const placesAt = (selected: string[]) => {
      const overlay = buildFlushHatchMesh(computeFlushHatch(bodies, selected))!;
      const found = new Set<string>();
      const corner = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const spot = new THREE.Vector3(33, 20, 17);
      for (const child of overlay.children as THREE.Mesh[]) {
        const position = child.geometry.getAttribute("position"), uv = child.geometry.getAttribute("uv");
        for (let i = 0; i < position.count; i += 3) {
          a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, i + 1); c.fromBufferAttribute(position, i + 2);
          if ([a, b, c].some((p) => Math.abs(p.y - 20) > 1e-3) || !THREE.Triangle.getBarycoord(spot, a, b, c, corner)) continue;
          if (Math.min(corner.x, corner.y, corner.z) < -1e-6) continue;
          const at = (get: (index: number) => number) => (corner.x * get(i) + corner.y * get(i + 1) + corner.z * get(i + 2)).toFixed(2);
          found.add(`${at((index) => uv.getX(index))} ${at((index) => uv.getY(index))}`);
        }
      }
      return [...found];
    };
    const byBar = placesAt(["bar"]);
    expect(byBar).toHaveLength(1);
    for (const selected of [["lid"], ["box"], ["box", "bar", "lid"]]) expect(placesAt(selected)).toEqual(byBar);
    expect(new Set((buildFlushHatchMesh(computeFlushHatch(bodies, ["lid"]))!.children as THREE.Mesh[]).map((mesh) => (mesh.material as THREE.MeshBasicMaterial).map))).toEqual(new Set([flushHatchTexture()]));
  });

  it("look about as fine at every zoom, in the perspective and the flat view", () => {
    const pivot = new THREE.Vector3(10, 5, -20);
    for (const distance of [8, 30, 77, 160, 420, 1500, 6000]) {
      const camera = new THREE.PerspectiveCamera(45, 1.5);
      camera.position.copy(pivot).add(new THREE.Vector3(0, 0.6, 0.8).multiplyScalar(distance));
      const pixels = spacingOfView(camera, pivot) / ((2 * distance * Math.tan(Math.PI / 8)) / 800);
      expect(pixels).toBeGreaterThan(19);
      expect(pixels).toBeLessThan(46);
    }
    for (const zoom of [0.2, 1, 3, 11, 60]) {
      const pixels = spacingOfView(new THREE.OrthographicCamera(-300, 300, 200, -200), pivot) * 2;
      expect(pixels).toBeGreaterThan(19);
      expect(pixels).toBeLessThan(46);
      const near = new THREE.OrthographicCamera(-300, 300, 200, -200);
      near.zoom = zoom;
      expect(spacingOfView(near, pivot) * zoom * 2).toBeGreaterThan(19);
      expect(spacingOfView(near, pivot) * zoom * 2).toBeLessThan(46);
    }
  });

  it("keep their width while the view turns, and do not flip at the border of a step", () => {
    const pivot = new THREE.Vector3();
    const camera = new THREE.PerspectiveCamera(45, 1.5);
    // The distance at which the width stands exactly between two steps.
    const border = (800 * 2 ** 2.5) / 30 / (2 * Math.tan(Math.PI / 8));
    const found = new Set<number>();
    for (let turn = 0; turn < 60; turn += 1) {
      camera.position.setFromSphericalCoords(border * (1 + (turn % 2 ? 1e-6 : -1e-6)), 0.3 + turn / 40, turn / 5);
      found.add(spacingOfView(camera, pivot));
    }
    expect(found.size).toBe(1);
    camera.position.set(0, 0, border * 3);
    expect(spacingOfView(camera, pivot)).toBeGreaterThan([...found][0]);
  });

  it("keep their width after a picture without them that borrows the camera at another zoom", () => {
    const pivot = new THREE.Vector3();
    const camera = new THREE.PerspectiveCamera(45, 1.5);
    const border = (800 * 2 ** 2.5) / 30 / (2 * Math.tan(Math.PI / 8));
    camera.position.set(0, 0, border * 0.98);
    const before = spacingOfView(camera, pivot);
    camera.position.set(0, 0, border * 1.3);
    spacingOfView(camera, pivot, 800, false);
    camera.position.set(0, 0, border * 0.98);
    expect(spacingOfView(camera, pivot)).toBe(before);
  });

  it("stand still where the view cannot tell its zoom", () => {
    expect(flushHatchSpacing(Number.NaN, 8)).toBe(8);
    expect(flushHatchSpacing(0)).toBe(4);
    expect(flushHatchSpacing(Number.POSITIVE_INFINITY)).toBe(4);
    const camera = new THREE.PerspectiveCamera(45, 1.5);
    camera.position.set(0, 0, 100);
    const before = spacingOfView(camera, new THREE.Vector3());
    expect(spacingOfView(camera, new THREE.Vector3(), 0)).toBe(before);
  });
});
