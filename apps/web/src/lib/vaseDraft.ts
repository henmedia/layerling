import { useSyncExternalStore } from "react";
import { patternMapsLoaded } from "@/lib/vase/vase-patterns.mjs";
import { reportVasePatternLoadError, vaseNeedsPatternMaps } from "@/lib/vasePatternMaps";
import { setVaseDraftBuild, type VaseSettings } from "@/lib/vaseSettings";
import { cancelVaseOffThread, giveUpVaseWorker, vaseDrawingPatch, vaseDrawingPatchOffThread, vaseDrawingSettings, vaseDrawingVase, vaseShapePatch, vaseShapePatchOffThread } from "@/lib/vaseShape";

/**
 * Changing a vase from its panel and its drawing board so that it follows the hand.
 *
 * A relief vase has a few hundred thousand triangles; building it takes a few tenths of a second, and so does making
 * it ready to draw and to pick. So a body is built off the main thread and comes in later, and while a value is held (a
 * slider dragged, a number being typed, a point of the board dragged) the vase is built coarse, as the Draft detail
 * builds it, and each body that gets done is shown: in the 3D view only (useVaseSteps). The design has the vase as it
 * was until its new body is there in its own detail, and changes once, as by any edit: nothing coarse is ever in it, so
 * nothing coarse can be saved, sent, undone to, copied or exported.
 *
 * The rule: from the first touch until the body in the vase's own detail is on it, there is ONE asked state per vase
 * (`works`: its settings, its size and, from a board, the drawing).
 * - The panel and the board show it and lay their next change over it (usePendingVase, vaseAsAsked, vaseDrawingAsAsked).
 * - Everything else that builds on the vase - another drag, Undo, an assistant, a change of the shape - has it finished
 *   first (finishVases): built here and now, which takes no longer than it did before there was a worker.
 * - Whatever only reads the design meanwhile sees the vase as it was before.
 * - Its end alone tells the editor that nothing is held any more and hands the body on. That does not depend on the panel
 *   or the board still being open. Dropped, it leaves the vase, its panel and the view as they were before.
 */

type Size = { width: number; depth: number; height: number };
type Frame = Size & { id?: string };
type Patch = ReturnType<typeof vaseShapePatch> & { height?: number };

type Work = {
  vase: VaseSettings;
  /** The frame it is built for; worked out from the drawing where only that is known (askedSize). */
  size?: Size;
  /** The size is not the shape's own, so the height is handed on too. */
  resized: boolean;
  /** From a drawing board: the settings in real millimetres. */
  drawing?: VaseSettings;
  /** Coarse steps of it are asked for. */
  stepped: boolean;
  /** The last of them that is built: what the 3D view shows. */
  step?: Patch;
  /** The body in the vase's own detail is being built for just this state. */
  full: boolean;
  update: (patch: Patch) => void;
  /** Lets go of what is being built for it. */
  cancel: () => void;
};

const works = new Map<string, Work>();
const listeners = new Set<() => void>();

/** The coarse steps shown in the 3D view, by the vase's id; worked out from `works`, so none outlasts what it is a step of. */
let steps: ReadonlyMap<string, Patch> = new Map();

/** What the 3D view lays over the vases of the design while a value of theirs is held. */
export function useVaseSteps() {
  return useSyncExternalStore(subscribe, () => steps, () => steps);
}

function tell() {
  const shown = [...works].flatMap(([id, { step }]) => (step ? [[id, step] as const] : []));
  if (shown.length !== steps.size || shown.some(([id, step]) => steps.get(id) !== step)) steps = new Map(shown);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The size asked for with them, while it is on its way and is not the vase's own; a drawing's shows with its body. */
export function usePendingVaseSize(id: string | undefined): Size | null {
  const size = () => {
    const work = id === undefined ? undefined : works.get(id);
    return (work?.resized && work.size) || null;
  };
  return useSyncExternalStore(subscribe, size, () => null);
}

/** The settings a vase was asked for last, while they are on their way to it, or null. */
export function usePendingVase(id: string | undefined): VaseSettings | null {
  return useSyncExternalStore(subscribe, () => (id === undefined ? null : works.get(id)?.vase ?? null), () => null);
}

/** The size asked for. A drawing's frame takes a body, so a coarse one, and only where something goes on from it. */
function askedSize(work: Work): Size {
  if (!work.size) {
    const { width, depth, height } = vaseDrawingPatch(work, { ...work.drawing!, quality: "entwurf" });
    work.size = { width, depth, height };
  }
  return work.size;
}

/** The vase as it was asked for last: itself, or with the settings and the size that are on their way. */
export function vaseAsAsked<T extends Frame & { vase?: unknown }>(shape: T): T {
  const work = shape.id === undefined ? undefined : works.get(shape.id);
  return work ? { ...shape, ...askedSize(work), vase: work.vase } : shape;
}

/** The same as the drawing boards see a vase (vaseDrawingSettings). */
export function vaseDrawingAsAsked(shape: Frame & { vase?: unknown }): VaseSettings {
  const work = shape.id === undefined ? undefined : works.get(shape.id);
  if (!work) return vaseDrawingSettings(shape);
  // From the panel: its body is not there yet, so the widest diameter comes from a coarse one.
  return work.drawing ?? { ...vaseDrawingSettings({ ...askedSize(work), vase: { ...work.vase, quality: "entwurf" } }), quality: work.vase.quality };
}

/** What a drawing board draws: its own drawing, or the body as it is on the vase now, so nothing is built for it. */
export function vaseDrawingShown(shape: Frame & { vase?: unknown }): VaseSettings {
  return (shape.id === undefined ? undefined : works.get(shape.id)?.drawing) ?? vaseDrawingSettings(shape);
}

/**
 * A vase in somebody's hand: a value in the panel, or a point of a drawing board. One at a time, with an owner. It is
 * over once, by whatever comes first: its owner lets go (`end`), another hold takes its place, nothing is changed for
 * HOLD_LIMIT_MS, or the design is closed. After that it is nobody's, and `end` does nothing.
 */
export type VaseHold = { live: () => boolean; end: () => void };
type Held = VaseHold & { id: string; board: boolean; released: () => void };
let held: Held | null = null;
let watchdog: ReturnType<typeof setTimeout> | null = null;
/** Whom to tell that nothing is held any more. */
let releases: Array<() => void> = [];
/** A body is being handed on: the editor takes it in, it is no change from elsewhere. */
let handing = false;

/** A hold that is never let go (a lost event) must not leave a vase coarse: its body is built in full after a while. */
const HOLD_LIMIT_MS = 20000;
/** How long the full body is waited for before the vase is built here instead. */
const FULL_BUILD_LIMIT_MS = 8000;

function stopWatchdog() {
  if (watchdog !== null) clearTimeout(watchdog);
  watchdog = null;
}

function watch() {
  stopWatchdog();
  watchdog = setTimeout(() => held?.end(), HOLD_LIMIT_MS);
}

/** Coarse steps of a vase are asked for, and its own body is not there yet. */
export function vaseStepsUnderWay() {
  return [...works.values()].some((work) => work.stepped);
}

/** Tells that nothing is held any more, once that is so and no coarse step is left on a vase. */
function releaseWhenDone() {
  if (held || !releases.length || vaseStepsUnderWay()) return;
  const done = releases;
  releases = [];
  done.forEach((released) => released());
}

/**
 * A value of this vase is taken hold of, on a drawing board with its first move. `released` is called once the hold is
 * over and the body in the vase's own detail is there (at once where nothing was changed). A hold there was on the same
 * vase goes over into this one; any other vase is done with: that was a step of its own.
 */
export function beginVaseDraft(id: string, released: () => void, board = false): VaseHold {
  const before = held;
  const hold: Held = { id, board, released, live: () => held === hold, end: () => endHold(hold) };
  if (before) releases.push(before.released);
  if (before?.id !== id) {
    held = null;
    finishVases(id);
    releaseWhenDone();
  }
  held = hold;
  watch();
  return hold;
}

/** The one way a hold ends: what was asked for in it is built in the vase's own detail. */
function endHold(hold: Held) {
  if (held !== hold) return;
  stopWatchdog();
  held = null;
  // First, as a body built before comes in at once: the editor takes it as the end of the drag, not as one more step in it.
  releases.push(hold.released);
  buildInFull(hold.id);
  releaseWhenDone();
}

/** Built here and handed on at once. */
function landHere(id: string, work: Work) {
  // Never build or commit a patterned vase before its pattern maps chunk has arrived.
  if (vaseNeedsPatternMaps(work.vase) && !patternMapsLoaded()) {
    dropVase(id);
    return;
  }
  let patch: Patch;
  try {
    patch = builtHere(work);
  } catch (error) {
    // Never met, but it must not come again with every key pressed.
    dropVase(id);
    throw error;
  }
  land(id, work, patch);
}

/** The asked state's end: the hold is over, and the body goes in as the one step. */
function land(id: string, work: Work, patch: Patch) {
  works.delete(id);
  setVaseDraftBuild(id, false);
  releaseWhenDone();
  try {
    handOn(work, patch);
  } finally {
    tell();
  }
}

/** The body of what was asked for, built here. */
function builtHere(work: Work): Patch {
  if (work.drawing) return vaseDrawingPatch(work, work.drawing);
  return sizedPatch(work, vaseShapePatch(askedSize(work), work.vase));
}

function sizedPatch(work: Work, patch: Patch): Patch {
  return work.resized ? { ...patch, height: askedSize(work).height } : patch;
}

/** Has the body in the vase's own detail built off the main thread, unless it is being built already. */
function buildInFull(id: string) {
  const work = works.get(id);
  if (!work || work.full) return;
  work.cancel();
  work.full = true;
  const done = (patch: Patch) => {
    if (limit !== null) clearTimeout(limit);
    if (works.get(id) === work) land(id, work, patch);
  };
  // It is waited for so long only; a worker that does not answer in that time is given up on.
  let limit: ReturnType<typeof setTimeout> | null = null;
  if (work.drawing) {
    // It keeps to the same limit itself.
    work.cancel = vaseDrawingPatchOffThread({ id, vase: work.vase }, work.drawing, done);
    return;
  }
  limit = setTimeout(() => {
    cancel();
    giveUpVaseWorker(id);
    if (works.get(id) === work) landHere(id, work);
  }, FULL_BUILD_LIMIT_MS);
  const cancel = vaseShapePatchOffThread({ id, ...askedSize(work) }, work.vase, (patch) => done(sizedPatch(work, patch)), {
    full: true,
    onError: (error) => {
      if (limit !== null) clearTimeout(limit);
      if (works.get(id) === work) dropVase(id);
      reportVasePatternLoadError(error);
    },
  });
  work.cancel = () => {
    if (limit !== null) clearTimeout(limit);
    cancel();
  };
}

function handOn(work: Work, patch: Patch) {
  const before = handing;
  handing = true;
  try {
    work.update(patch);
  } finally {
    handing = before;
  }
}

/** The asked state goes on: in a hold with a coarse step, otherwise with the body in the vase's own detail. */
function ask(id: string, next: Pick<Work, "vase" | "size" | "resized" | "drawing" | "update">, last = false) {
  let work = works.get(id);
  if (!work) {
    work = { ...next, stepped: false, full: false, cancel: () => {} };
    works.set(id, work);
  } else {
    // A body in the own detail for the state before is no longer wanted; a coarse step on its way is still shown.
    if (work.full || next.drawing) work.cancel();
    Object.assign(work, next, { full: false });
  }
  const asked = work;
  if (held?.id !== id || last) {
    tell();
    if (held?.id !== id) buildInFull(id);
    // A change on the board that is no drag, while a field of the panel holds the vase: that hold is over with it.
    else if (!held.board) held.end();
    return;
  }
  asked.stepped = true;
  setVaseDraftBuild(id, true);
  watch();
  if (next.drawing) {
    // Quick enough to build here, and the board needs its frame.
    const patch = vaseDrawingPatch(asked, { ...next.drawing, quality: "entwurf" });
    asked.size = { width: patch.width, depth: patch.depth, height: patch.height };
    asked.step = { ...patch, vase: asked.vase };
    tell();
    return;
  }
  asked.cancel = () => cancelVaseOffThread(id);
  tell();
  vaseShapePatchOffThread({ id, ...askedSize(asked) }, asked.vase, (patch) => {
    if (works.get(id) !== asked) return;
    asked.step = sizedPatch(asked, patch);
    tell();
  }, {
    steps: true,
    onError: (error) => {
      if (works.get(id) === asked) dropVase(id);
      reportVasePatternLoadError(error);
    },
  });
}

/**
 * New settings for a vase from its panel, laid over what was asked for last. `resized`: the frame is a new size asked
 * for with them; otherwise the vase keeps the size it was asked for last.
 */
export function applyVaseChange(frame: Frame, vase: VaseSettings, onUpdate: (patch: Patch) => void, resized = false) {
  const { id, width, depth, height } = frame;
  if (id === undefined) {
    vaseShapePatchOffThread(frame, vase, onUpdate);
    return;
  }
  const before = works.get(id);
  ask(id, {
    vase,
    size: before && !resized ? askedSize(before) : { width, depth, height },
    resized: resized || Boolean(before && (before.resized || before.drawing)),
    drawing: undefined,
    update: onUpdate,
  });
}

/**
 * A change from a drawing board (`drawing`: the settings in real millimetres). `last`: the end of a drag, whose body in
 * the vase's own detail follows with the end of the hold.
 */
export function applyVaseDrawing(shape: { id: string; vase?: unknown }, drawing: VaseSettings, onUpdate: (patch: Patch) => void, last = false) {
  const before = works.get(shape.id);
  ask(shape.id, { vase: vaseDrawingVase(before ?? shape, drawing), size: undefined, resized: true, drawing, update: onUpdate }, last);
}

/**
 * A value of a vase is dragged. A board takes hold with the first move, and its
 * whole drawing goes onto the vase when it is let go, over whatever else was changed meanwhile.
 */
export function vaseBeingDragged() {
  return held !== null && (held.board || works.has(held.id));
}

/** The vases let go of whose body is not there yet, all `but` one. A vase still held goes on. */
function waiting(but?: string) {
  return handing ? [] : [...works.keys()].filter((id) => id !== held?.id && id !== but);
}

export function vasesWaiting(but?: string) {
  return works.size > 0 && waiting(but).length > 0;
}

/**
 * Puts what these vases were asked for onto them now, for something else to build on; true when there was something.
 * `letGo`: one still held is let go of first, as the design is stored or left.
 */
export function finishVases(but?: string, letGo = false) {
  if (!works.size) return false;
  if (letGo && !handing && held && held.id !== but && works.has(held.id)) {
    // As endHold, but its body is not asked of the worker: it is built here, right below.
    stopWatchdog();
    releases.push(held.released);
    held = null;
  }
  const ids = waiting(but);
  for (const id of ids) {
    const work = works.get(id);
    if (!work) continue;
    work.cancel();
    landHere(id, work);
  }
  return ids.length > 0;
}

/** Forgets what this vase was asked for: the drag was taken back, or its design is closed. */
function dropVase(id: string) {
  const work = works.get(id);
  if (!work) return;
  work.cancel();
  works.delete(id);
  setVaseDraftBuild(id, false);
  tell();
  releaseWhenDone();
}

/** `letGo`: the hold there may be is over too, as another state of the design is loaded. */
export function dropVases(letGo = false) {
  for (const id of [...works.keys()]) dropVase(id);
  if (letGo) held?.end();
}

/** The editor is closed: nothing is held or waited for any more, and nobody is told. */
export function forgetVases() {
  stopWatchdog();
  releases = [];
  held = null;
  dropVases();
}
