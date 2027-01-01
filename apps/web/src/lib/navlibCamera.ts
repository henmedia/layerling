import * as THREE from "three";
import { NAVLIB_REACH, type NavlibModel } from "@/lib/navlib";
import type { SpaceMouseInvert } from "@/lib/spaceMouse";
import { noteSpaceMouseDriverFrame, spaceMouseReportRecording } from "@/lib/spaceMouseReport";
import { createDriverSpeedWatch } from "@/lib/spaceMouseTooFast";

/**
 * The 3D view as 3DxWare sees it (see `navlib.ts`): the camera, the model's box, the selection's box and hit
 * testing, in the world's own coordinates. Layerling and 3DxWare agree on them: y up, and the front camera looks
 * down -z, so the coordinate system and the front view are both the identity.
 *
 * 3DxWare hands back whole camera matrices. The view turns as a turntable (see `turntableTurn`): a roll of the
 * cap is dropped, and a tilt carries on over the top without a stop. The orbit target is kept on the camera's line of sight: at the depth 3DxWare names
 * as its target, or else at the depth the old target lies at, so a push forward comes closer to it. Once that is
 * nearly as close as the view may come, the target moves on to what lies ahead, as the wheel does: the zoom goes
 * right up to the model. Carrying the target along instead ran it off the plate, and the plate's limit on the
 * target then held the camera back. While a view button holds the view to its side, 3DxWare only pans and zooms.
 * The 3D mouse's own speed and reversed directions in the settings work on what 3DxWare sends (`NavlibMotion`).
 */
export type NavlibCameraHost = {
  camera(): THREE.PerspectiveCamera | THREE.OrthographicCamera;
  /** The orbit target; moved in place. */
  target(): THREE.Vector3;
  zoomRange(): { min: number; max: number };
  /** How close the normal view may come to its target. */
  minDistance(): number;
  /**
   * The box the orbit target must stay in (the view pulls a target outside it back, and the camera with it), or
   * null for no limit.
   */
  targetLimits?(): THREE.Box3 | null;
  /** The view is held to one side: 3DxWare may pan and zoom it, not turn it. */
  locked?(): boolean;
  /**
   * The view must be left alone now (a drag of the mouse holds it, a dialog is in front): what 3DxWare writes is
   * dropped, and it reads the camera unchanged back.
   */
  held?(): boolean;
  /** The 3D mouse's speed and reversed directions from the settings; as 3DxWare sends it without. */
  motion?(): NavlibMotion;
  /** 3DxWare's own view button for a side was pressed: do what the view button of that side does. */
  squareView?(face: NavlibViewFace): void;
  modelBox(): THREE.Box3 | null;
  selectionBox(): THREE.Box3 | null;
  /** The nearest point of the model (or of the selection) on a ray, or null. */
  hitTest(origin: THREE.Vector3, direction: THREE.Vector3, selectionOnly: boolean): THREE.Vector3 | null;
  /** Where the mouse pointer is, from -1 to 1 across the view, or null when it is not over it. */
  pointer(): { x: number; y: number } | null;
  /** The camera or the target changed. */
  changed(): void;
  /** 3DxWare's pivot marker: where, or null to hide it. */
  showPivot(position: THREE.Vector3 | null): void;
  /** 3DxWare flies the camera (its modes other than Object Mode), or moves the view far too fast. */
  tooFast?(): void;
  /** 3DxWare starts or stops moving the view. */
  moving(active: boolean): void;
};

/**
 * How the settings change 3DxWare's motion: each frame's change is scaled by `speed` (1 leaves it as 3DxWare sent it),
 * and the directions ticked as reversed go the other way: shifting sideways and up or down on the screen, zooming
 * (forward and back), tilting and twisting.
 */
export type NavlibMotion = { speed: number; invert: SpaceMouseInvert; /** A tilt ends at straight down and straight up, as with the mouse. */ stopAtTop?: boolean };

/** Each part's factor: the speed, negative where it is reversed. */
export function navlibMotionFactors(motion: NavlibMotion | null | undefined) {
  const speed = motion && Number.isFinite(motion.speed) && motion.speed > 0 ? motion.speed : 1;
  const way = (reversed: boolean | undefined) => (reversed ? -speed : speed);
  return {
    shift: way(motion?.invert.shift),
    lift: way(motion?.invert.lift),
    zoom: way(motion?.invert.zoom),
    tilt: way(motion?.invert.tilt),
    twist: way(motion?.invert.twist),
  };
}

const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const PLANE_UP = Object.freeze([0, 1, 0, 0]);

const boxArray = (box: THREE.Box3) => [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];

/**
 * How far the camera's lens is shifted sideways, as a share of the picture's width: the view centred on its open part
 * (viewCentre.ts) moves its window onto the frustum by `offsetX` of `fullWidth`. 0 without a shift.
 */
function lensShare(camera: THREE.Camera & { view?: { enabled: boolean; offsetX: number; fullWidth: number } | null }) {
  const view = camera.view;
  return view?.enabled && view.fullWidth > 0 ? view.offsetX / view.fullWidth : 0;
}

function isVector(value: unknown): value is [number, number, number] {
  return Array.isArray(value) && value.length >= 3 && value.slice(0, 3).every((entry) => typeof entry === "number" && Number.isFinite(entry));
}

function isMatrix(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === 16 && value.every((entry) => typeof entry === "number" && Number.isFinite(entry));
}

function finiteQuaternion(q: THREE.Quaternion) {
  return Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) && Number.isFinite(q.w);
}

/**
 * How close to straight down or straight up the view may come. A tilt that would end closer steps over that sliver
 * to the far side, so the turn carries on over the top: right at the pole the camera has no heading of its own,
 * and the orbit controls' look-at would swing it round.
 */
const POLE_GAP = 1e-3;
const WORLD_UP = Object.freeze(new THREE.Vector3(0, 1, 0));

/** The side a camera looks from, when 3DxWare set it square to one (its own Top, Front, Right... buttons). */
export type NavlibViewFace = "top" | "bottom" | "front" | "back" | "right" | "left";

function squareFace(rotation: THREE.Quaternion): NavlibViewFace | null {
  const back = new THREE.Vector3(0, 0, 1).applyQuaternion(rotation);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation);
  const square = (vector: THREE.Vector3) => [vector.x, vector.y, vector.z].filter((entry) => Math.abs(Math.abs(entry) - 1) < 1e-5).length === 1;
  if (!square(back) || !square(right)) return null;
  if (back.y > 0.5) return "top";
  if (back.y < -0.5) return "bottom";
  if (back.z > 0.5) return "front";
  if (back.z < -0.5) return "back";
  return back.x > 0 ? "right" : "left";
}

/**
 * The way the view turns for the turn 3DxWare sent (`sent`, from the camera as it was, `before`): a turntable,
 * as Blender's - round the vertical and up or down about the screen's level right, never rolled. The tilt has no
 * stop: past straight down or up it carries on over the top, and the view is then upside down (`upsideDown`),
 * until a turn back over the top or a turn with the mouse sets it upright. Taking 3DxWare's camera as it is and
 * turning "up" back to the top swung the view round near straight down: there a small sideways move of the line
 * of sight is a large change of heading, so the view spun round and came down on the back. The twist counts the
 * same whether 3DxWare turned it about the screen's up or the world's.
 *
 * The tilt is the signed angle `elevation` of the camera's back (the way it looks from) from straight up, in the
 * plane square to its level right: 0 looks straight down, a half turn straight up, and below 0 is upside down.
 * `scale` multiplies the tilt and the twist (the settings' speed, negative for a reversed direction).
 *
 * `guide` (see `createTwistGuide`) says what becomes of a twist near straight down and up; without it a twist counts in
 * full, the way the view's own up points. `stopAtTop` ends a tilt at straight down and straight up.
 */
export function turntableTurn(
  before: THREE.Quaternion,
  sent: THREE.Quaternion,
  scale: { tilt: number; twist: number } = { tilt: 1, twist: 1 },
  from: THREE.Quaternion = before,
  { guide, stopAtTop = false }: { guide?: ReturnType<typeof createTwistGuide>; stopAtTop?: boolean } = {},
) {
  if (!finiteQuaternion(before) || !finiteQuaternion(sent) || !finiteQuaternion(from) || !Number.isFinite(scale.tilt) || !Number.isFinite(scale.twist)) {
    return { orientation: new THREE.Quaternion(Number.NaN, Number.NaN, Number.NaN, Number.NaN), upsideDown: false };
  }
  const turn = sent.w < 0 ? new THREE.Quaternion(-sent.x, -sent.y, -sent.z, -sent.w) : sent.clone();
  const half = Math.acos(Math.min(1, turn.w));
  const sine = Math.sin(half);
  const axis = new THREE.Vector3(turn.x, turn.y, turn.z).multiplyScalar(sine > 1e-9 ? (2 * half) / sine : 2);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(before);
  const back = new THREE.Vector3(0, 0, 1).applyQuaternion(before);
  const level = new THREE.Vector3(right.x, 0, right.z);
  if (level.lengthSq() < 1e-12) level.set(1, 0, 0);
  level.normalize();
  const elevation = Math.atan2(back.dot(level.clone().cross(WORLD_UP)), back.y);
  // A pan or a zoom alone keeps the view exactly as it was, without the rounding of building it again.
  if (axis.lengthSq() < 1e-24) return { orientation: before.clone(), upsideDown: elevation < 0 };
  // Measure tilt and twist in 3DxWare's own camera frame (`from`), then apply them to the page's (`before`).
  const refRight = from === before ? right : new THREE.Vector3(1, 0, 0).applyQuaternion(from);
  const refUp = new THREE.Vector3(0, 1, 0).applyQuaternion(from);
  const refBack = from === before ? back : new THREE.Vector3(0, 0, 1).applyQuaternion(from);
  const upTurn = axis.dot(refUp);
  const rollTurn = axis.dot(refBack);
  // A twist about the world's vertical (3DxWare with horizon locked) keeps the camera's right level before and after.
  // Otherwise use only the screen-up component so a roll about the line of sight does not spin the view.
  const afterRight = refRight.clone().applyQuaternion(sent);
  const levelTol = 0.01 * Math.hypot(upTurn, rollTurn);
  const worldTwist = Math.abs(refRight.y) <= levelTol && Math.abs(afterRight.y) <= levelTol;
  const capTwist = worldTwist ? axis.dot(WORLD_UP) : upTurn;
  const capTilt = axis.dot(refRight);
  const twist = guide
    ? guide.twist(before, elevation, capTilt, capTwist, performance.now(), worldTwist)
    : worldTwist
      ? capTwist
      : (elevation < 0 ? -1 : 1) * capTwist;
  const around = scale.twist * twist;
  const tilt = scale.tilt * capTilt;
  let next = elevation + tilt;
  if (stopAtTop && elevation >= 0) next = Math.min(Math.PI - POLE_GAP, Math.max(POLE_GAP, next));
  next = Math.atan2(Math.sin(next), Math.cos(next));
  if (Math.abs(next) < POLE_GAP) next = (tilt === 0 ? elevation >= 0 : tilt > 0) ? POLE_GAP : -POLE_GAP;
  else if (Math.abs(next) > Math.PI - POLE_GAP) next = (tilt === 0 ? elevation < 0 : tilt > 0) ? -(Math.PI - POLE_GAP) : Math.PI - POLE_GAP;
  const nextRight = level.applyAxisAngle(WORLD_UP, around);
  const sideways = nextRight.clone().cross(WORLD_UP);
  const nextBack = WORLD_UP.clone().multiplyScalar(Math.cos(next)).addScaledVector(sideways, Math.sin(next));
  const nextUp = nextBack.clone().cross(nextRight);
  const orientation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(nextRight, nextUp, nextBack));
  guide?.moved(orientation, next, capTilt, twist);
  return { orientation, upsideDown: next < 0 };
}

/** How far back the cap's tilt and twist count for which of the two is meant, in milliseconds. */
const MEANT_MS = 150;
/** The twist, in shares of the tilt, below which it is the hand's own slip and above which it is meant. */
const SLIP_TWIST = 0.7;
const MEANT_TWIST = 1.4;

/**
 * What becomes of a twist of the cap near straight down and straight up, where a turn round the vertical is a roll on
 * the screen. Nobody tilts a cap without twisting it a little, and that little rolled the view at every pass over the
 * top. So while the cap mostly tilts there, the twist fades out; a twist that is meant counts in full.
 *
 * And which way round the vertical it goes: seen from the side, a view upside down needs the other way, so the model
 * follows the cap on the screen. Changed right at the top, that turned a twist round in the middle of a movement and the
 * plate spun back (#3225). So the way stays while the view looks steeply down or up, and changes only on leaving there
 * and while the cap does not twist the view.
 */
export function createTwistGuide() {
  let side: 1 | -1 = 1;
  let last: THREE.Quaternion | null = null;
  let tilted = 0;
  let twisted = 0;
  let at = -Infinity;
  const own = (elevation: number): 1 | -1 => (elevation < 0 ? -1 : 1);
  return {
    /** Starts anew on the next step (e.g. after a view button jump). */
    reset() {
      last = null;
      tilted = 0;
      twisted = 0;
      at = -Infinity;
    },
    /** The twist to turn by, round the vertical, for a step of the cap from a view at this orientation and elevation. */
    twist(before: THREE.Quaternion, elevation: number, capTilt: number, capTwist: number, now: number, worldTwist = false) {
      if (!finiteQuaternion(before) || !Number.isFinite(elevation) || !Number.isFinite(capTilt) || !Number.isFinite(capTwist) || !Number.isFinite(now)) {
        return 0;
      }
      // Moved by something else since the last step, it starts anew.
      if (last === null || before.angleTo(last) > 0.02) {
        side = own(elevation);
        tilted = 0;
        twisted = 0;
        at = -Infinity;
      }
      const keep = Math.exp(-Math.max(0, now - at) / MEANT_MS);
      at = now;
      tilted = tilted * keep + Math.abs(capTilt);
      twisted = twisted * keep + Math.abs(capTwist);
      const steep = THREE.MathUtils.smoothstep(Math.abs(Math.cos(elevation)), 0.35, 0.7);
      const meant = tilted > 1e-9 ? THREE.MathUtils.smoothstep(twisted / tilted, SLIP_TWIST, MEANT_TWIST) : 1;
      return (worldTwist ? 1 : side) * capTwist * (1 - steep * (1 - meant));
    },
    /** The view after the step, which turned by `twist` and tilted by `capTilt`. */
    moved(after: THREE.Quaternion, elevation: number, capTilt: number, twist: number) {
      if (!finiteQuaternion(after) || !Number.isFinite(elevation) || !Number.isFinite(capTilt) || !Number.isFinite(twist)) return;
      last = after.clone();
      if (Math.abs(twist) <= 0.1 * Math.abs(capTilt) && Math.abs(Math.sin(elevation)) > Math.SQRT1_2) side = own(elevation);
    },
  };
}

/**
 * The target's depth on the line of sight, cut short so it stays in the box the target may be in. The view pulls a
 * target outside the box back in, and carries the camera along: a zoom whose target ran out of the box (3DxWare
 * carries its target along with the camera; past the floor below the plate, say) stopped dead, well short of the
 * model, while the wheel went on. Cut along the line, the way the wheel's pivot is (`pivotKeptAhead`), never a
 * coordinate at a time, which would turn the view. When the line does not reach the box beyond `nearest`, the depth
 * stays as it was.
 */
export function depthInside(from: THREE.Vector3, forward: THREE.Vector3, depth: number, nearest: number, box: THREE.Box3 | null) {
  if (!box || box.isEmpty()) return depth;
  let enter = Number.NEGATIVE_INFINITY;
  let leave = Number.POSITIVE_INFINITY;
  for (const axis of ["x", "y", "z"] as const) {
    const low = box.min[axis];
    const high = box.max[axis];
    const start = from[axis];
    const step = forward[axis];
    if (Math.abs(step) < 1e-12) {
      if (start < low || start > high) return depth;
      continue;
    }
    const a = (low - start) / step;
    const b = (high - start) / step;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  // A hair inside, so rounding does not leave the target just outside the box.
  const margin = 1e-6;
  const first = Math.max(enter + margin, nearest);
  const last = leave - margin;
  if (!(last >= first)) return depth;
  return THREE.MathUtils.clamp(depth, first, last);
}

/** How far a turn turns, in degrees. */
function angleOf(turn: THREE.Quaternion) {
  return (2 * Math.acos(Math.min(1, Math.abs(turn.w))) * 180) / Math.PI;
}

/** The step from a camera 3DxWare sent before (its matrix) to the one it sends now. */
function stepBetween(before: number[], position: THREE.Vector3, rotation: THREE.Quaternion) {
  const from = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  new THREE.Matrix4().fromArray(before).decompose(from, turn, new THREE.Vector3());
  return { deg: angleOf(rotation.clone().multiply(turn.invert())), mm: position.distanceTo(from) };
}

export function createNavlibCameraModel(host: NavlibCameraHost): NavlibModel {
  const hit = { from: new THREE.Vector3(), direction: new THREE.Vector3(0, 0, -1), selectionOnly: false };
  let pendingTarget: THREE.Vector3 | null = null;
  let pivot: THREE.Vector3 | null = null;
  // The pivot 3DxWare orbits around while it has not written `pivot.position` itself: captured from `host.target()`
  // when a motion begins (or when 3DxWare reads `pivot.position`/`view.target`), so moving `host.target()` during a
  // scaled or clamped motion does not inject phantom pan into subsequent frames.
  let motionPivot: THREE.Vector3 | null = null;
  let inMotion = false;
  let motionEnded = -Infinity;
  // Whether 3DxWare read the camera or extents since its last step, and what it last sent: during a motion (and on
  // a trailing frame right after `motion: false`) 3DxWare keeps its own camera and rarely reads ours, so each step is
  // taken from its last one rather than from the page's.
  let readSinceStep = false;
  let lastSent: number[] | null = null;
  let lastSentTarget: THREE.Vector3 | null = null;
  const speedWatch = createDriverSpeedWatch();
  // 3DxWare hid its pivot for the motion under way: its flying modes have none.
  let pivotHidden = false;
  const twistGuide = createTwistGuide();
  let readExtentsSinceStep = false;
  let lastSentHalfHeight: number | null = null;

  const fallbackBox = () => new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 50, 50));

  const read = (property: string): unknown => {
    const camera = host.camera();
    switch (property) {
      case "view.affine":
        readSinceStep = true;
        camera.updateMatrixWorld();
        return Array.from(camera.matrixWorld.elements);
      case "view.perspective":
        return camera instanceof THREE.PerspectiveCamera;
      case "view.fov":
        return camera instanceof THREE.PerspectiveCamera ? THREE.MathUtils.degToRad(camera.getEffectiveFOV()) : THREE.MathUtils.degToRad(38);
      case "view.frustum": {
        if (!(camera instanceof THREE.PerspectiveCamera)) return null;
        const halfHeight = camera.near * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
        const halfWidth = halfHeight * camera.aspect;
        // A shifted lens looks through a window moved to the right of the frustum's middle.
        const shift = 2 * halfWidth * lensShare(camera);
        return [-halfWidth + shift, halfWidth + shift, -halfHeight, halfHeight, camera.near, camera.far];
      }
      case "view.extents": {
        readExtentsSinceStep = true;
        if (camera instanceof THREE.OrthographicCamera) {
          const halfWidth = (camera.right - camera.left) / (2 * camera.zoom);
          const halfHeight = (camera.top - camera.bottom) / (2 * camera.zoom);
          const shift = 2 * halfWidth * lensShare(camera);
          return [-halfWidth + shift, -halfHeight, -camera.far, halfWidth + shift, halfHeight, camera.far];
        }
        // What the normal view shows at the target's depth.
        const depth = camera.position.distanceTo(host.target());
        const halfHeight = depth * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
        const halfWidth = halfHeight * camera.aspect;
        const shift = 2 * halfWidth * lensShare(camera);
        return [-halfWidth + shift, -halfHeight, -camera.far, halfWidth + shift, halfHeight, camera.far];
      }
      case "view.target":
        if (!pivot) motionPivot = host.target().clone();
        return host.target().toArray();
      case "view.rotatable":
        // Also while a view button holds the view, which takes back the turn itself: a view 3DxWare may not turn
        // it may zoom differently, and the zoom in a held view stopped short of the model.
        return true;
      // No "view.constructionPlane": 3DxWare takes a flat view square to it for a 2D drawing and stops turning it, so
      // the flat view from the top or bottom could not be turned with the cap at all (#3225).
      case "model.floorPlane":
        return [...PLANE_UP];
      case "model.extents":
        return boxArray(host.modelBox() ?? fallbackBox());
      case "model.unitsToMeters":
        return 0.001;
      case "coordinateSystem":
      case "views.front":
      case "selection.affine":
        return [...IDENTITY];
      case "selection.empty":
        return !host.selectionBox();
      case "selection.extents":
        return boxArray(host.selectionBox() ?? host.modelBox() ?? fallbackBox());
      case "pivot.position":
        if (!pivot) motionPivot = host.target().clone();
        return (pivot ?? host.target()).toArray();
      case "pivot.user":
        return false;
      case "hit.lookat": {
        const point = host.hitTest(hit.from.clone(), hit.direction.clone().normalize(), hit.selectionOnly);
        return point ? point.toArray() : null;
      }
      case "pointer.position": {
        const share = lensShare(camera);
        const at = host.pointer() ?? { x: share ? -2 * share : 0, y: 0 };
        camera.updateMatrixWorld();
        return new THREE.Vector3(at.x, at.y, -1).unproject(camera).toArray();
      }
      case "frame.timingSource":
        return 0;
      case "frame.time":
        return performance.now();
      default:
        return undefined;
    }
  };

  const applyAffine = (matrix: number[]) => {
    // Every step counts for the next one's measure in the report, also one the view does not take (a drag or a dialog
    // holds it, a view button of 3DxWare's).
    const readFirst = readSinceStep;
    const sentBefore = lastSent;
    const sentTargetBefore = lastSentTarget;
    readSinceStep = false;
    lastSent = matrix;
    lastSentTarget = pendingTarget?.clone() ?? null;
    if (host.held?.()) {
      speedWatch.reset();
      return;
    }
    const camera = host.camera();
    const target = host.target();
    const sentPosition = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    new THREE.Matrix4().fromArray(matrix).decompose(sentPosition, rotation, new THREE.Vector3());
    if (!(sentPosition.length() < NAVLIB_REACH) || !finiteQuaternion(rotation)) return;
    const before = camera.quaternion.clone();
    // Within a motion (or on a trailing frame right after `motion: false`) and without a read in between, measure
    // 3DxWare's step from the camera it sent last, not from the page's (which diverges whenever speed != 1, a
    // direction is reversed, a limit holds it back, or turntable drops roll).
    const trailing = !inMotion && performance.now() - motionEnded <= 300;
    const capMotion = inMotion || trailing;
    const continuing = capMotion && !readFirst && sentBefore !== null;
    let refPosition = camera.position.clone();
    let refRotation = before.clone();
    if (continuing) {
      const prevPosition = new THREE.Vector3();
      const prevRotation = new THREE.Quaternion();
      new THREE.Matrix4().fromArray(sentBefore).decompose(prevPosition, prevRotation, new THREE.Vector3());
      if (prevPosition.length() < NAVLIB_REACH && [prevRotation.x, prevRotation.y, prevRotation.z, prevRotation.w].every(Number.isFinite)) {
        refPosition = prevPosition;
        refRotation = prevRotation;
        const step = { position: sentPosition, rotation };
        if (camera instanceof THREE.PerspectiveCamera && sentTargetBefore
          && speedWatch.step({ position: prevPosition, rotation: prevRotation }, step, sentTargetBefore, pivot, pivotHidden, performance.now())) host.tooFast?.();
      }
    }
    const sent = rotation.clone().multiply(refRotation.clone().invert());
    // 3DxWare's own view buttons set the camera square to a side: that is the view button of the same name. Away
    // from a motion of the cap it is one, pressed again too; on the first frame of a motion (not mid-orbit, where a
    // cap turn passing a 90° face must not hijack the view), or on a sudden snap right after motion ended, only a move
    // onto a side that 3DxWare's camera was not square to already (a pan in a square view stays square).
    const face = squareFace(rotation);
    const pressed = !inMotion && !trailing;
    const snapped = face !== null && face !== squareFace(refRotation) && (!continuing || angleOf(sent) > 10);
    if (face && host.squareView && (pressed || snapped)) {
      twistGuide.reset();
      host.squareView(face);
      return;
    }
    // 3DxWare turned its camera about the pivot and moved it; the move is kept as it is, the turn is the mouse's
    // (none while a view button holds the view to its side).
    const recorded = spaceMouseReportRecording()
      ? {
          readFirst,
          fromPage: { deg: angleOf(rotation.clone().multiply(before.clone().invert())), mm: sentPosition.distanceTo(camera.position) },
          fromItsLast: sentBefore ? stepBetween(sentBefore, sentPosition, rotation) : null,
          start: camera.position.clone(),
        }
      : null;
    if (capMotion && !pivot && !motionPivot) motionPivot = target.clone();
    const driverAbout = (pivot ?? (capMotion ? motionPivot : null) ?? target).clone();
    const pageAbout = (pivot ?? target).clone();
    const turnedOnly = refPosition.clone().sub(driverAbout).applyQuaternion(sent).add(driverAbout);
    const moved = sentPosition.clone().sub(turnedOnly);
    const factors = navlibMotionFactors(host.motion?.());
    const turned = host.locked?.() ? null : turntableTurn(before, sent, factors, refRotation, { guide: twistGuide, stopAtTop: host.motion?.().stopAtTop });
    const orientation = turned ? turned.orientation : before.clone();
    const turn = orientation.clone().multiply(before.clone().invert());
    // The move goes the same way on the screen: to the right is to the right of the view as it is turned now. On the
    // screen it is a shift sideways, a shift up or down and a zoom, each scaled and turned round as the settings say.
    moved.applyQuaternion(rotation.clone().invert());
    moved.set(moved.x * factors.shift, moved.y * factors.lift, moved.z * factors.zoom).applyQuaternion(orientation);
    const position = camera.position.clone().sub(pageAbout).applyQuaternion(turn).add(pageAbout).add(moved);
    // A matrix of numbers may still give no camera (a side squeezed to nothing, a place past every number): the view
    // stays, or it would show nothing until the page is loaded again.
    if (!(position.length() < NAVLIB_REACH) || ![orientation.x, orientation.y, orientation.z, orientation.w].every(Number.isFinite)) return;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(orientation).normalize();
    const depthOf = (point: THREE.Vector3) => point.clone().sub(position).dot(forward);
    const closest = host.minDistance();
    // `pendingTarget` is in 3DxWare's own unscaled frame: only adopt its absolute depth on a non-motion jump when zoom is unscaled.
    const sentForward = new THREE.Vector3(0, 0, -1).applyQuaternion(rotation).normalize();
    const named = pendingTarget && !capMotion && factors.zoom === 1 ? pendingTarget.clone().sub(sentPosition).dot(sentForward) : 0;
    let depth = named > 1e-6 && named < NAVLIB_REACH ? named : depthOf(target);
    if (!(depth > closest * 1.5)) {
      // Nearly at the target, or past it: aim at what lies further ahead. Right at a surface the camera stops
      // there; with nothing ahead at all the target goes along, as before.
      const ahead = host.hitTest(position.clone(), forward.clone(), false);
      const aheadDepth = ahead ? depthOf(ahead) : 0;
      if (aheadDepth > closest * 1.5) depth = aheadDepth;
      else if (ahead) depth = Math.max(depth, closest);
      else depth = Math.max(camera.position.distanceTo(target), closest);
    }
    depth = depthInside(position, forward, depth, Math.min(closest * 1.5, depth), host.targetLimits?.() ?? null);
    target.copy(position).addScaledVector(forward, depth);
    camera.position.copy(position);
    // The orbit controls look at the target with this up every frame: upside down, it points down.
    if (turned) camera.up.set(0, turned.upsideDown ? -1 : 1, 0);
    // Set, not looked at: near straight down the heading is too small for lookAt to find well.
    camera.quaternion.copy(orientation);
    camera.updateMatrixWorld();
    if (recorded) {
      noteSpaceMouseDriverFrame({
        readFirst: recorded.readFirst,
        fromPage: recorded.fromPage,
        fromItsLast: recorded.fromItsLast,
        applied: { deg: angleOf(turn), mm: camera.position.distanceTo(recorded.start) },
      });
    }
    host.changed();
  };

  const write = (property: string, value: unknown): boolean => {
    switch (property) {
      case "view.affine":
        if (isMatrix(value)) applyAffine(value);
        return true;
      case "view.target":
        if (isVector(value)) pendingTarget = new THREE.Vector3(value[0], value[1], value[2]);
        return true;
      case "view.extents": {
        const camera = host.camera();
        if (Array.isArray(value) && value.length === 6 && typeof value[1] === "number" && typeof value[4] === "number") {
          const halfHeight = (value[4] - value[1]) / 2;
          if (halfHeight > 0 && halfHeight < NAVLIB_REACH) {
            const readFirst = readExtentsSinceStep;
            const sentBefore = lastSentHalfHeight;
            readExtentsSinceStep = false;
            lastSentHalfHeight = halfHeight;
            if (camera instanceof THREE.OrthographicCamera && !host.held?.()) {
              const range = host.zoomRange();
              // The zoom 3DxWare asks for, as a step from its last extents (within a motion or trailing frame) or from the zoom now.
              const trailing = !inMotion && performance.now() - motionEnded <= 300;
              const capMotion = inMotion || trailing;
              const step =
                capMotion && !readFirst && sentBefore !== null
                  ? sentBefore / halfHeight
                  : (camera.top - camera.bottom) / (2 * halfHeight) / camera.zoom;
              const zoomScale = navlibMotionFactors(host.motion?.()).zoom;
              camera.zoom = THREE.MathUtils.clamp(camera.zoom * step ** zoomScale, range.min, range.max);
              camera.updateProjectionMatrix();
              host.changed();
            }
          }
        }
        return true;
      }
      case "view.fov":
        // The field of view stays the app's own; 3DxWare zooms a normal view by moving the camera.
        return true;
      case "pivot.position":
        if (isVector(value)) {
          pivot = new THREE.Vector3(value[0], value[1], value[2]);
          motionPivot = null;
        }
        return true;
      case "pivot.visible":
        if (inMotion) pivotHidden = value === false;
        host.showPivot(value === true ? (pivot ?? host.target()).clone() : null);
        return true;
      case "hit.lookfrom":
        if (isVector(value)) hit.from.set(value[0], value[1], value[2]);
        return true;
      case "hit.direction":
        if (isVector(value)) hit.direction.set(value[0], value[1], value[2]);
        return true;
      case "hit.selectionOnly":
        hit.selectionOnly = value === true;
        return true;
      case "hit.aperture":
      case "selection.affine":
      case "settings.changed":
      case "events.keyPress":
      case "events.keyRelease":
        return true;
      case "transaction":
        // A new frame begins: a target from the last one no longer counts.
        if (typeof value === "number" && value > 0) pendingTarget = null;
        return true;
      case "motion":
        // Reset at the start of a new motion; keep `lastSent` / `lastSentHalfHeight` across `motion: false` briefly
        // so a trailing frame right after motion ends still steps from 3DxWare's own last camera without jumping.
        if (value === true && !inMotion) {
          lastSent = null;
          lastSentHalfHeight = null;
          motionPivot = null;
          pivotHidden = false;
        }
        if (inMotion && value !== true) motionEnded = performance.now();
        inMotion = value === true;
        if (value !== true) pendingTarget = null;
        host.moving(value === true);
        return true;
      default:
        return false;
    }
  };

  return { read, write };
}
