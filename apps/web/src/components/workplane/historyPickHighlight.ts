import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { RENDER_LAYER_HELPERS, findShapeObject, setObjectRenderLayer, sharedEdgesGeometryCache, viewScreenSize, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { fastEdgesGeometry } from "@/lib/fastEdgesGeometry";

/**
 * The marking of the objects picked in the History view. There are no handles
 * and no ground shadow there, so the thin selection edge alone was hard to
 * see: picked objects get a wide outline that shows through whatever stands
 * in front of them, and a tint over their surfaces.
 */

const PICK_COLOR = "#00aeea";
const PICK_OUTLINE_PX = 2;
const PICK_TINT_OPACITY = 0.28;
/** Only creases sharper than this get an outline, so a round body shows its rims, not every facet. */
const PICK_EDGE_ANGLE = 30;
/** Above this a mesh gets the tint only: its outline would take too long to work out on a click. */
const PICK_OUTLINE_TRIANGLE_LIMIT = 200_000;

const highlightLayers = new WeakMap<ThreeState, Map<string, THREE.Group>>();

/** The outlines keep their width when the view changes size (Antigravity round 25). */
export function resizePickHighlights(state: ThreeState, width: number, height: number) {
  highlightLayers.get(state)?.forEach((layer) => {
    (layer.userData.materials as THREE.Material[] | undefined)?.forEach((material) => {
      if (material instanceof LineMaterial) material.resolution.set(Math.max(1, width), Math.max(1, height));
    });
  });
}

/** Draws the marking for these objects, replacing what was drawn before; no ids clears it. */
export function syncHistoryPickHighlight(state: ThreeState, ids: readonly string[]) {
  syncPickHighlight(state, ids, "history-pick-highlight");
}

function pickOutlineEdges(geometry: THREE.BufferGeometry): { edges: THREE.EdgesGeometry; cached: boolean } {
  if (!geometry.userData.cached) {
    return { edges: fastEdgesGeometry(geometry, PICK_EDGE_ANGLE), cached: false };
  }
  let cache = sharedEdgesGeometryCache.get(geometry);
  if (!cache) {
    cache = new Map<number, THREE.EdgesGeometry>();
    sharedEdgesGeometryCache.set(geometry, cache);
  }
  const existing = cache.get(PICK_EDGE_ANGLE);
  if (existing) return { edges: existing, cached: true };
  const edges = fastEdgesGeometry(geometry, PICK_EDGE_ANGLE);
  edges.userData.cached = true;
  cache.set(PICK_EDGE_ANGLE, edges);
  return { edges, cached: true };
}

/**
 * The same marking in a layer of its own, so two uses do not clear each other: the History view's,
 * and the body a row of "Select other" points at (#804).
 */
export function syncPickHighlight(state: ThreeState, ids: readonly string[], name: string) {
  let layers = highlightLayers.get(state);
  if (!layers) {
    if (ids.length === 0) return;
    layers = new Map();
    highlightLayers.set(state, layers);
  }
  let layer = layers.get(name);
  if (!layer) {
    if (ids.length === 0) return;
    layer = new THREE.Group();
    layer.name = name;
    state.scene.add(layer);
    layers.set(name, layer);
  }
  const hadChildren = layer.children.length > 0;
  clearLayer(layer);

  if (ids.length > 0) {
    const clippingPlanes = state.sectionPlane ? [state.sectionPlane] : null;
    const tint = new THREE.MeshBasicMaterial({
      color: PICK_COLOR,
      transparent: true,
      opacity: PICK_TINT_OPACITY,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide,
      clippingPlanes,
    });
    tint.toneMapped = false;
    const rect = viewScreenSize(state);
    const outline = new LineMaterial({
      color: PICK_COLOR,
      linewidth: PICK_OUTLINE_PX,
      worldUnits: false,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      depthWrite: false,
      clippingPlanes,
    });
    outline.toneMapped = false;
    outline.resolution.set(Math.max(1, rect.width), Math.max(1, rect.height));
    layer.userData.materials = [tint, outline];

    for (const id of ids) {
      const object = findShapeObject(state, id);
      if (!object || !object.visible) continue;
      object.updateWorldMatrix(true, true);
      object.traverseVisible((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const geometry = child.geometry as THREE.BufferGeometry;
        const surface = new THREE.Mesh(geometry, tint);
        surface.matrixAutoUpdate = false;
        surface.matrix.copy(child.matrixWorld);
        surface.renderOrder = 1004;
        layer.add(surface);

        const triangles = (geometry.index ? geometry.index.count : geometry.getAttribute("position")?.count ?? 0) / 3;
        if (triangles > PICK_OUTLINE_TRIANGLE_LIMIT) return;
        const { edges, cached } = pickOutlineEdges(geometry);
        const lineGeometry = new LineSegmentsGeometry().setPositions(edges.getAttribute("position").array as Float32Array);
        if (!cached) edges.dispose();
        const line = new LineSegments2(lineGeometry, outline);
        line.matrixAutoUpdate = false;
        line.matrix.copy(child.matrixWorld);
        line.frustumCulled = false;
        line.renderOrder = 1005;
        line.userData.ownGeometry = true;
        layer.add(line);
      });
    }
    setObjectRenderLayer(layer, RENDER_LAYER_HELPERS);
  }
  if (ids.length > 0 || hadChildren) {
    state.needsRender = true;
  }
}

function clearLayer(layer: THREE.Group) {
  for (const child of [...layer.children]) {
    // The tint draws the body's own geometry, which the body still needs; only the outlines own theirs.
    if (child.userData.ownGeometry && "geometry" in child) (child.geometry as THREE.BufferGeometry).dispose();
    layer.remove(child);
  }
  for (const material of (layer.userData.materials ?? []) as THREE.Material[]) material.dispose();
  layer.userData.materials = [];
}
