import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { pickPaintFace } from "@/components/workplane/viewportPicking";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportShapeObjects";
import { normalizeHexColor } from "@/lib/coloredImport";
import { paintBodyMatrix, paintFillArea, type PaintFillArea } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

/** What the fill paints with, as the panel has it: `color` null for the eraser. */
export type PaintFillPreview = { shapeIds: readonly string[]; color: string | null; angle: number; shapes: readonly WorkplaneShape[] };

/**
 * The area a click with the paint tool's fill would paint, lit up under the pointer before the click (Discussion #3232):
 * its faces in the colour they would get, and a line round them. An area that has that colour already shows the line
 * alone, so what was just painted is seen as it is. `at` is the pointer on the screen; without it, beside the body or
 * with no `paint` the area goes. Called at most once a frame.
 */
export function syncPaintFillPreview(state: ThreeState | null, at: { x: number; y: number } | null, paint: PaintFillPreview | null) {
  if (!state) return;
  const layer = state.paintFillLayer;
  const pick = at && paint ? pickPaintFace(state, paint.shapeIds, at.x, at.y) : null;
  const shape = pick && paint ? paint.shapes.find((entry) => entry.id === pick.shapeId) : undefined;
  const area = pick && paint && shape ? paintFillArea(shape, pick.point, pick.normal, paint.angle) : null;
  if (!area || !paint || !shape) {
    if (!layer?.children.length) return;
    disposeChildren(layer);
    layer.userData.area = undefined;
    layer.visible = false;
    state.needsRender = true;
    return;
  }
  const matrix = paintBodyMatrix(shape);
  if (!layer || layer.userData.area !== area || !layer.matrix.equals(matrix)) lightUp(state, area, matrix);
  const [faces, border] = state.paintFillLayer!.children as [AreaFaces, LineSegments2];
  const own = normalizeHexColor(shape.color);
  const look = `${paint.color ?? own ?? "#ffffff"}|${own}`;
  if (state.paintFillLayer!.userData.look === look) return;
  state.paintFillLayer!.userData.look = look;
  tintFillArea(faces, border, area, paint.color, own);
  state.needsRender = true;
}

type AreaFaces = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** Gives a lit area the colour it would be painted in: `color`, or for the eraser (null) the body's `own`. */
export function tintFillArea(faces: AreaFaces, border: LineSegments2, area: PaintFillArea, color: string | null, own: string | null | undefined) {
  const to = color ?? own ?? "#ffffff";
  faces.material.color.set(to);
  faces.visible = area.color === undefined || (area.color ?? own) !== to;
  // Dark round a light colour and light round a dark one: seen on the colour it encloses, whatever lies beside it.
  const { r, g, b } = faces.material.color;
  border.material.color.set(0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111111" : "#ffffff");
}

/** Puts a new area into the view, in place of the one before. */
function lightUp(state: ThreeState, area: PaintFillArea, matrix: THREE.Matrix4) {
  let layer = state.paintFillLayer;
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "PaintFillPreview";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    layer.matrixAutoUpdate = false;
    state.paintFillLayer = layer;
    state.scene.add(layer);
  }
  disposeChildren(layer);
  layer.add(...fillAreaObjects(area, new THREE.BufferAttribute(area.positions, 3), state.sectionPlane));
  layer.matrix.copy(matrix);
  layer.matrixWorldNeedsUpdate = true;
  layer.userData.area = area;
  layer.userData.look = undefined;
  layer.visible = true;
}

/** What shows an area: its faces and the line round them. `corners` holds `area.positions`; areas of one body can share it. */
export function fillAreaObjects(area: PaintFillArea, corners: THREE.BufferAttribute, sectionPlane: THREE.Plane | null): [AreaFaces, LineSegments2] {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", corners);
  geometry.setIndex(new THREE.BufferAttribute(area.faces, 1));
  const clippingPlanes = sectionPlane ? [sectionPlane] : null;
  const faces = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -5,
      clippingPlanes,
    }),
  );
  const ends = new Float32Array(area.border.length * 3);
  area.border.forEach((corner, at) => ends.set(area.positions.subarray(corner * 3, corner * 3 + 3), at * 3));
  // Drawn as narrow faces, two pixels wide, so it can lie in front of the surface it runs along as the faces do.
  const border = new LineSegments2(new LineSegmentsGeometry().setPositions(ends), new LineMaterial({
    linewidth: 2,
    // On a mirrored body they turn their backs.
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    clippingPlanes,
  }));
  faces.renderOrder = 960;
  border.renderOrder = 961;
  for (const object of [faces, border]) {
    object.layers.set(RENDER_LAYER_PREVIEWS);
    object.raycast = () => undefined;
    // The very colour it would be painted in, not as the light in the view shades it.
    object.material.toneMapped = false;
    // The box round all the body's corners says nothing of the area: it is drawn wherever it is.
    object.frustumCulled = false;
  }
  return [faces, border];
}
