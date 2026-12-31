import { NAVLIB_REACH, type NavlibModel } from "@/lib/navlib";
import { navlibMotionFactors, type NavlibMotion } from "@/lib/navlibCamera";
import { noteSpaceMouseDriverFrame, spaceMouseReportRecording } from "@/lib/spaceMouseReport";
import { SKETCH_MANUAL_MAX_ZOOM, SKETCH_MIN_ZOOM, type SketchView } from "@/lib/sketchPointerControls";

/**
 * The sketch plate as 3DxWare sees it: a flat view that does not turn, so the cap only slides and zooms it.
 * Its world is the screen's: x to the right as on the plate, y up, which is the plate's -z. The camera hangs over
 * the middle of the view (the view's pan) and looks straight down; the visible height is the zoom. The 3D mouse's
 * speed and reversed directions from the settings work on each step 3DxWare takes, as in the 3D view.
 */
export type NavlibSketchHost = {
  /** The view as it is now, also right after a write that React has not drawn yet. */
  view(): SketchView;
  setView(next: SketchView): void;
  /** Half the visible width and height in plate units, or null before the plate is on the screen. */
  visibleHalf(): { width: number; height: number } | null;
  plate(): { width: number; depth: number };
  /** The farthest the view may zoom out; the sketch's own least zoom when left out. */
  minZoom?(): number;
  /** The view must be left alone now (a dialog is in front): 3DxWare's writes are dropped. */
  held?(): boolean;
  /** The 3D mouse's speed and reversed directions from the settings. */
  motion?(): NavlibMotion;
  /** The plate point under the mouse pointer, or null. */
  pointer(): { x: number; z: number } | null;
};

const CAMERA_HEIGHT = 1000;
const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function createNavlibSketchModel(host: NavlibSketchHost): NavlibModel {
  const hit = { from: [0, 0, CAMERA_HEIGHT], direction: [0, 0, -1] };
  // Whether 3DxWare read the view or extents since its last step, and what it last sent (as in navlibCamera.ts).
  let inMotion = false;
  let motionEnded = -Infinity;
  let readSinceStep = false;
  let lastSent: { x: number; z: number } | null = null;
  let readExtentsSinceStep = false;
  let lastSentHalfHeight: number | null = null;

  const plateBox = () => {
    const { width, depth } = host.plate();
    return [-width / 2, -depth / 2, -1, width / 2, depth / 2, 1];
  };

  const read = (property: string): unknown => {
    const view = host.view();
    switch (property) {
      case "view.affine":
        readSinceStep = true;
        return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, view.pan.x, -view.pan.z, CAMERA_HEIGHT, 1];
      case "view.perspective":
      case "view.rotatable":
      case "pivot.user":
        return false;
      case "view.extents": {
        readExtentsSinceStep = true;
        const half = host.visibleHalf() ?? { width: host.plate().width / 2, height: host.plate().depth / 2 };
        return [-half.width, -half.height, -2 * CAMERA_HEIGHT, half.width, half.height, 2 * CAMERA_HEIGHT];
      }
      case "view.target":
      case "pivot.position":
        return [view.pan.x, -view.pan.z, 0];
      case "view.constructionPlane":
        return [0, 0, 1, 0];
      case "view.fov":
        return 0.66;
      case "view.frustum":
      case "model.floorPlane":
        return null;
      case "coordinateSystem":
      case "views.front":
      case "selection.affine":
        return [...IDENTITY];
      case "model.extents":
      case "selection.extents":
        return plateBox();
      case "model.unitsToMeters":
        return 0.001;
      case "selection.empty":
        return true;
      case "hit.lookat": {
        // Where the ray meets the plate.
        const [fx, fy, fz] = hit.from;
        const [dx, dy, dz] = hit.direction;
        if (Math.abs(dz) < 1e-9) return null;
        const along = -fz / dz;
        return along >= 0 ? [fx + dx * along, fy + dy * along, 0] : null;
      }
      case "pointer.position": {
        const at = host.pointer();
        return at ? [at.x, -at.z, CAMERA_HEIGHT] : [view.pan.x, -view.pan.z, CAMERA_HEIGHT];
      }
      case "frame.timingSource":
        return 0;
      case "frame.time":
        return performance.now();
      default:
        return undefined;
    }
  };

  const write = (property: string, value: unknown): boolean => {
    const numbers = Array.isArray(value) && value.every((entry) => typeof entry === "number" && Number.isFinite(entry)) ? value as number[] : null;
    switch (property) {
      case "view.affine": {
        if (!numbers || numbers.length !== 16) return true;
        // Every step counts for the next one's measure, also one the sheet does not take.
        const sent = { x: numbers[12], z: -numbers[13] };
        const readFirst = readSinceStep;
        const sentBefore = lastSent;
        readSinceStep = false;
        lastSent = sent;
        if (host.held?.()) return true;
        const view = host.view();
        const { width, depth } = host.plate();
        const factors = navlibMotionFactors(host.motion?.());
        // The step from 3DxWare's last camera (within a motion or a trailing frame right after) or from where the view is now.
        const trailing = !inMotion && performance.now() - motionEnded <= 300;
        const ref =
          (inMotion || trailing) && !readFirst && sentBefore && Math.abs(sentBefore.x) < NAVLIB_REACH && Math.abs(sentBefore.z) < NAVLIB_REACH
            ? sentBefore
            : view.pan;
        const x = view.pan.x + (sent.x - ref.x) * factors.shift;
        const z = view.pan.z + (sent.z - ref.z) * factors.lift;
        const pan = { x: clamp(x, -width / 2, width / 2), z: clamp(z, -depth / 2, depth / 2) };
        if (spaceMouseReportRecording()) {
          const slide = (from: { x: number; z: number }, to: { x: number; z: number }) => ({ deg: 0, mm: Math.hypot(to.x - from.x, to.z - from.z) });
          noteSpaceMouseDriverFrame({ readFirst, fromPage: slide(view.pan, sent), fromItsLast: sentBefore ? slide(sentBefore, sent) : null, applied: slide(view.pan, pan) });
        }
        host.setView({ ...view, pan });
        return true;
      }
      case "view.extents": {
        if (!numbers || numbers.length !== 6) return true;
        const nextHalfHeight = (numbers[4] - numbers[1]) / 2;
        if (!(nextHalfHeight > 0 && nextHalfHeight < NAVLIB_REACH)) return true;
        const readFirst = readExtentsSinceStep;
        const sentBefore = lastSentHalfHeight;
        readExtentsSinceStep = false;
        lastSentHalfHeight = nextHalfHeight;
        const half = host.visibleHalf();
        if (!half || host.held?.()) return true;
        const view = host.view();
        const trailing = !inMotion && performance.now() - motionEnded <= 300;
        const refHalfHeight = (inMotion || trailing) && !readFirst && sentBefore !== null ? sentBefore : half.height;
        const step = (refHalfHeight / nextHalfHeight) ** navlibMotionFactors(host.motion?.()).zoom;
        host.setView({ ...view, zoom: clamp(view.zoom * step, host.minZoom?.() ?? SKETCH_MIN_ZOOM, SKETCH_MANUAL_MAX_ZOOM) });
        return true;
      }
      case "hit.lookfrom":
        if (numbers && numbers.length >= 3) hit.from = numbers.slice(0, 3);
        return true;
      case "hit.direction":
        if (numbers && numbers.length >= 3) hit.direction = numbers.slice(0, 3);
        return true;
      case "view.target":
      case "view.fov":
      case "pivot.position":
      case "pivot.visible":
      case "hit.aperture":
      case "hit.selectionOnly":
      case "selection.affine":
      case "settings.changed":
      case "events.keyPress":
      case "events.keyRelease":
      case "transaction":
        return true;
      case "motion":
        if (value === true && !inMotion) {
          lastSent = null;
          lastSentHalfHeight = null;
        }
        if (inMotion && value !== true) motionEnded = performance.now();
        inMotion = value === true;
        return true;
      default:
        return false;
    }
  };

  return { read, write };
}
