import * as THREE from "three";
import { fillAreaObjects, tintFillArea, type PaintFillPreview } from "@/components/workplane/paintFillPreview";
import { pickPaintFace } from "@/components/workplane/viewportPicking";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportShapeObjects";
import { normalizeHexColor } from "@/lib/coloredImport";
import { paintBodyMatrix, paintFillArea, type PaintBrushSample } from "@/lib/paintMesh";

/** How far the pointer goes, in pixels, before a press with the fill is a drag: a hand that shakes fills the one face it clicked. */
export const PAINT_FILL_DRAG_START = 4;
/** The way between two places the pointer reported is looked at every so many pixels, so a quick drag jumps over no narrow face. */
const WAY_STEP = 3;

type Spot = { x: number; y: number };

/**
 * A drag with the paint tool's fill (Discussion #3232): every area the pointer comes over with the button held is lit up
 * and stays lit, and all of them are painted as one stroke when the button is let go.
 */
export type PaintFillDrag = {
  /** Where the pointer was looked at last, on the screen, and the places it went to since. */
  at: Spot;
  way: Spot[];
  moved: boolean;
  /** The areas lit already, each by its body and its first face: two areas of one body at one angle share no face. */
  lit: Set<string>;
  /** The corners of each body's mesh as the graphics card has them, once for all its areas. */
  corners: Map<Float32Array, THREE.BufferAttribute>;
};

export function startPaintFillDrag(at: Spot): PaintFillDrag {
  return { at, way: [], moved: false, lit: new Set(), corners: new Map() };
}

/** The pointer moved on to `to`. Says whether there is something to look at. */
export function movePaintFillDrag(drag: PaintFillDrag, to: Spot): boolean {
  if (!drag.moved && Math.hypot(to.x - drag.at.x, to.y - drag.at.y) <= PAINT_FILL_DRAG_START) return false;
  drag.moved = true;
  drag.way.push(to);
  return true;
}

/**
 * Goes along the way the pointer took since the last time and adds a sample to `samples` for every area it met that is
 * not lit yet. Stops after `budget` milliseconds, as a large mesh takes a moment for each place: what is left of the way
 * waits for the next frame. Says whether the way is done.
 */
export function followPaintFillDrag(state: ThreeState, drag: PaintFillDrag, paint: PaintFillPreview, samples: PaintBrushSample[], budget: number): boolean {
  const until = performance.now() + budget;
  while (drag.way.length) {
    const to = drag.way[0];
    const left = Math.hypot(to.x - drag.at.x, to.y - drag.at.y);
    if (left <= WAY_STEP) {
      drag.at = to;
      drag.way.shift();
    } else {
      drag.at = { x: drag.at.x + ((to.x - drag.at.x) * WAY_STEP) / left, y: drag.at.y + ((to.y - drag.at.y) * WAY_STEP) / left };
    }
    const pick = pickPaintFace(state, paint.shapeIds, drag.at.x, drag.at.y);
    if (pick && lightPaintFillArea(state, drag, paint, pick)) samples.push({ point: pick.point, normal: pick.normal, shapeId: pick.shapeId });
    if (performance.now() >= until) break;
  }
  return !drag.way.length;
}

/** Lights up the area at `pick` and keeps it lit. False where it is lit already, or a fill would find none. */
export function lightPaintFillArea(state: ThreeState, drag: PaintFillDrag, paint: PaintFillPreview, pick: { shapeId: string; point: THREE.Vector3Like; normal: THREE.Vector3Like }): boolean {
  const shape = paint.shapes.find((entry) => entry.id === pick.shapeId);
  const area = shape ? paintFillArea(shape, pick.point, pick.normal, paint.angle) : null;
  if (!shape || !area) return false;
  const key = `${shape.id}|${area.faces.subarray(0, 3).join(",")}`;
  if (drag.lit.has(key)) return false;
  drag.lit.add(key);
  let layer = state.paintFillDragLayer;
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "PaintFillDrag";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    state.paintFillDragLayer = layer;
    state.scene.add(layer);
  }
  let corners = drag.corners.get(area.positions);
  if (!corners) {
    corners = new THREE.BufferAttribute(area.positions, 3);
    drag.corners.set(area.positions, corners);
  }
  const [faces, border] = fillAreaObjects(area, corners, state.sectionPlane);
  tintFillArea(faces, border, area, paint.color, normalizeHexColor(shape.color));
  const matrix = paintBodyMatrix(shape);
  for (const object of [faces, border]) {
    object.matrixAutoUpdate = false;
    object.matrix.copy(matrix);
    object.matrixWorldNeedsUpdate = true;
    layer.add(object);
  }
  state.needsRender = true;
  return true;
}

/** Takes the lit areas of a drag out of the view: it was painted, or thrown away. */
export function clearPaintFillDrag(state: ThreeState | null) {
  if (!state?.paintFillDragLayer?.children.length) return;
  disposeChildren(state.paintFillDragLayer);
  state.needsRender = true;
}
