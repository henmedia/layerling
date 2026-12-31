import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { RENDER_LAYER_HELPERS, setObjectRenderLayer, sharedOverlayLineMaterial, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { JigsawPoint } from "@/lib/jigsawCurves";
import type { JigsawFrame } from "@/lib/jigsawPuzzle";

/*
 * Where the jigsaw tool would cut while its panel is open: white lines on the flat side of the body, with a dark one
 * under them so that they show on a white body and on a painted picture alike. A picture for the eye only: it takes no
 * clicks, and picking and snapping look straight through it.
 */

/** The cuts in the plane of the plate, that plane, and how far out of it the lines lie. */
export type JigsawPreviewLines = { cuts: readonly (readonly JigsawPoint[])[]; frame: JigsawFrame; at: number };

const LINES = [
  { color: "#16212b", width: 4.5, order: 904 },
  { color: "#ffffff", width: 2, order: 905 },
];

const groups = new WeakMap<ThreeState, THREE.Group>();

/** The cuts as pairs of points in the scene. */
export function jigsawPreviewSegments({ cuts, frame, at }: JigsawPreviewLines): number[] {
  const { u, v, w } = frame;
  const points: number[] = [];
  const add = ([x, y]: JigsawPoint) => points.push(u[0] * x + v[0] * y + w[0] * at, u[1] * x + v[1] * y + w[1] * at, u[2] * x + v[2] * y + w[2] * at);
  for (const cut of cuts) {
    for (let index = 0; index + 1 < cut.length; index += 1) {
      add(cut[index]);
      add(cut[index + 1]);
    }
  }
  return points;
}

/** Draws the cuts, replacing what was drawn before; null takes them away. */
export function syncJigsawPreviewOverlay(state: ThreeState, preview: JigsawPreviewLines | null) {
  const previous = groups.get(state);
  if (previous) {
    state.scene.remove(previous);
    // The two lines share one geometry; their materials belong to the view.
    (previous.children[0] as LineSegments2 | undefined)?.geometry.dispose();
    groups.delete(state);
  }
  const segments = preview ? jigsawPreviewSegments(preview) : [];
  if (segments.length) {
    const group = new THREE.Group();
    group.name = "JigsawPreview";
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(segments);
    for (const { color, width, order } of LINES) {
      const line = new LineSegments2(geometry, sharedOverlayLineMaterial(state, { color, linewidth: width, opacity: 1, depthTest: false }));
      line.renderOrder = order;
      line.frustumCulled = false;
      line.raycast = () => {};
      group.add(line);
    }
    group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
    state.scene.add(group);
    groups.set(state, group);
  }
  state.needsRender = true;
}
