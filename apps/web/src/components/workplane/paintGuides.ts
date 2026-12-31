import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportShapeObjects";
import type { PaintMirrorAxis } from "@/lib/paint";
import { paintBodyMatrix, paintSmoothPreview } from "@/lib/paintMesh";
import { paintMirrorPlanes, paintMirrorPoints } from "@/lib/paintMirror";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * What the paint tool shows in the view besides the paint itself (Discussion #3232):
 *
 * - with the mirror on, a faint plane through the middle of each painted body for every axis it mirrors across, where
 *   the body stands and turned as it is, and under the pointer a second pointer on the other side for each mirror;
 * - with "Smooth borders", the lines the borders between the colours would take, before anything is laid: light lines
 *   with a dark rim, seen on any colour.
 */
export type PaintGuides = {
  /** The bodies being painted, as they are now. */
  shapes: readonly WorkplaneShape[];
  /** The body's own axes the strokes are mirrored across. */
  axes: readonly PaintMirrorAxis[];
  /** "Smooth borders" as it is set, or null with another tool. */
  smooth: { smoothStrength: number; smoothAngle: number } | null;
};

/** The colour of the mirrors: a light blue that stands off most paint and both themes. */
const MIRROR_COLOR = "#4dabf7";

function sameGuides(a: PaintGuides | undefined, b: PaintGuides | null) {
  if (!a || !b) return false;
  return a.shapes.length === b.shapes.length && a.shapes.every((shape, index) => shape === b.shapes[index])
    && a.axes.join() === b.axes.join()
    && a.smooth?.smoothStrength === b.smooth?.smoothStrength && a.smooth?.smoothAngle === b.smooth?.smoothAngle;
}

function guideLayer(state: ThreeState) {
  let layer = state.paintGuideLayer;
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "PaintGuides";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    state.paintGuideLayer = layer;
    state.scene.add(layer);
  }
  return layer;
}

function prepared<T extends THREE.Object3D>(object: T, matrix: THREE.Matrix4, order: number) {
  object.layers.set(RENDER_LAYER_PREVIEWS);
  object.raycast = () => undefined;
  object.frustumCulled = false;
  object.matrixAutoUpdate = false;
  object.matrix.copy(matrix);
  object.matrixWorldNeedsUpdate = true;
  object.renderOrder = order;
  return object;
}

/**
 * Draws the mirrors and the new borders for the paint tool as it is set; with `guides` null, or nothing to show, they
 * go. Called when the tool, its settings or the bodies change, not with every move of the pointer. How many millimetres
 * of border would move is given back (0 for none), for whoever wants to say so.
 */
export function syncPaintGuides(state: ThreeState | null, guides: PaintGuides | null): number {
  if (!state) return 0;
  const layer = state.paintGuideLayer;
  if (!guides || (!guides.axes.length && !guides.smooth) || !guides.shapes.length) {
    if (layer?.children.length) {
      disposeChildren(layer);
      layer.userData.guides = undefined;
      layer.userData.moved = 0;
      state.needsRender = true;
    }
    return 0;
  }
  if (layer && sameGuides(layer.userData.guides as PaintGuides | undefined, guides)) return (layer.userData.moved as number | undefined) ?? 0;
  const group = guideLayer(state);
  disposeChildren(group);
  const clippingPlanes = state.sectionPlane ? [state.sectionPlane] : null;
  let moved = 0;
  for (const shape of guides.shapes) {
    if (shape.hidden) continue;
    for (const plane of paintMirrorPlanes(shape, guides.axes)) {
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: MIRROR_COLOR, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      );
      face.name = `PaintMirror-${plane.axis}`;
      group.add(prepared(face, plane.matrix, 955));
      const rim = new THREE.LineLoop(
        new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)),
        new THREE.LineBasicMaterial({ color: MIRROR_COLOR, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
      );
      group.add(prepared(rim, plane.matrix, 956));
    }
    if (!guides.smooth) continue;
    const lines = paintSmoothPreview(shape, guides.smooth);
    if (!lines?.lines.length) continue;
    moved += lines.moved;
    const matrix = paintBodyMatrix(shape);
    // A dark rim under a light line: the new border shows on a light colour and on a dark one.
    for (const [color, width, order] of [["#111111", 5, 962], ["#ffffff", 2.5, 963]] as const) {
      const line = new LineSegments2(new LineSegmentsGeometry().setPositions(lines.lines), new LineMaterial({
        color,
        linewidth: width,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        clippingPlanes,
      }));
      line.name = "PaintSmoothLines";
      line.material.toneMapped = false;
      group.add(prepared(line, matrix, order));
    }
  }
  group.userData.guides = guides;
  group.userData.moved = moved;
  group.visible = true;
  state.needsRender = true;
  return moved;
}

/**
 * The second pointers of the mirror: a see-through ball on the other side of the body for every mirror, where a stroke
 * at `pick` would be laid too. `radius` in mm; with `pick` null, or no mirror on, they go.
 */
export function syncPaintMirrorPointers(
  state: ThreeState | null,
  pick: { shapeId: string; point: THREE.Vector3Like; normal: THREE.Vector3Like } | null,
  guides: Pick<PaintGuides, "shapes" | "axes"> | null,
  radius: number,
  color: string,
) {
  if (!state) return;
  const shape = pick && guides?.axes.length ? guides.shapes.find((entry) => entry.id === pick.shapeId) : undefined;
  const points = pick && shape && guides ? paintMirrorPoints(shape, pick.point, pick.normal, guides.axes) : [];
  let layer = state.paintMirrorPointerLayer;
  if (!points.length) {
    if (layer?.visible) {
      layer.visible = false;
      state.needsRender = true;
    }
    return;
  }
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "PaintMirrorPointers";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    state.paintMirrorPointerLayer = layer;
    state.scene.add(layer);
  }
  while (layer.children.length < points.length) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }),
    );
    ball.name = "PaintMirrorPointer";
    ball.layers.set(RENDER_LAYER_PREVIEWS);
    ball.raycast = () => undefined;
    ball.renderOrder = 10;
    layer.add(ball);
  }
  layer.children.forEach((child, index) => {
    const ball = child as THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
    ball.visible = index < points.length;
    if (!ball.visible) return;
    ball.position.copy(points[index]);
    ball.scale.setScalar(Math.max(0.05, radius));
    ball.material.color.set(color);
  });
  layer.visible = true;
  state.needsRender = true;
}
