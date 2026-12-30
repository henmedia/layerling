import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { BUILD_ID, buildsDiffer, isBuildMessage, reportWorkerBuild } from "@/lib/buildStamp";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { printVolume, printWeight, vaseChecks, VASE_MODE_BOTTOM } from "@/lib/vase/vase-geometry.mjs";
import { patternMapsLoaded } from "@/lib/vase/vase-patterns.mjs";
import { assemblyCollisions } from "@/lib/vase/vase-collisions.mjs";
import { assembledMesh, buildParts, layoutParts, meshBox, placePoint, type VasePart } from "@/lib/vase/vase-parts.mjs";
import { t, type MessageKey } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { buildVaseBody, type VaseBody, type VaseBodyWorkerRequest, type VaseBodyWorkerResponse } from "@/lib/vaseBody";
import { ensureVasePatternMaps, reportVasePatternLoadError, vaseNeedsPatternMaps } from "@/lib/vasePatternMaps";
import { normalizeShadePhotos, type ShadeLight } from "@/lib/lithophane/shade";
import { DEFAULT_VASE_SIZE, normalizeVaseSettings, vaseDraftBuild, vaseSettingsInFrame, vaseSettingsKey, type VaseSettings } from "@/lib/vaseSettings";
import { canonicalizeShape, cleanNearZero, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { trimByteLru } from "@/lib/sessionCacheRelease";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The vase, a shape of its own: a body from a body form (a preset or drawn), a
 * cross-section (circle, polygon, wave or drawn), twist and sway, solid for the
 * slicer's vase mode or hollow with a wall, and a relief of grooves, stripes,
 * Voronoi cells or facets. The settings and the body come from the vase tool's
 * core (lib/vase, shared with the stand-alone vase tool), so both build the
 * same vase.
 *
 * The body fills the shape's frame: it is built as tall as the frame and as
 * wide as its larger side, then fitted exactly into width, depth and height -
 * resizing the shape resizes the vase, and a wall stays as thick as set
 * unless the frame is stretched unevenly.
 *
 * Frame as the knurl's: centred on x and z, from y = 0 to the height.
 */

const BUILT_CACHE_SIZE = 3;
const BUILT_CACHE_BYTES = 96 * 1024 * 1024;
const builtCache = new Map<string, VaseBody>();

function vaseMeshBytes(mesh: { vertices: ArrayBufferView; indices: ArrayBufferView }) {
  return mesh.vertices.byteLength + mesh.indices.byteLength;
}

/** The core's body for these settings; the last few are kept (the frame and the fitted mesh both ask). */
function buildVaseCached(settings: VaseSettings): VaseBody {
  const key = vaseSettingsKey(settings);
  const known = builtCache.get(key);
  if (known) {
    builtCache.delete(key);
    builtCache.set(key, known);
    return known;
  }
  return rememberVaseBody(key, buildVaseBody(settings));
}

function rememberVaseBody(key: string, body: VaseBody) {
  builtCache.delete(key);
  builtCache.set(key, body);
  trimByteLru(builtCache, BUILT_CACHE_SIZE, BUILT_CACHE_BYTES, vaseMeshBytes);
  return body;
}

let worker: Worker | null = null;
let workerDisabled = false;
let workerHeardFrom = false;
let requestCounter = 0;
/**
 * Steps of a held value (see vaseShapePatchOffThread) are shown some way apart: showing one takes the editor a
 * moment (the body is shaded, made pickable and drawn), and in that moment the slider cannot move. After a step the
 * slider is left free for a time and a half of what the step took, so on any machine it is free most of the time.
 */
let stepGapMs = 300;
let lastStepShownAt = 0;

function showStep(show: () => void) {
  const started = performance.now();
  lastStepShownAt = started;
  show();
  if (typeof requestAnimationFrame !== "function") return;
  // The editor takes the body in over a few turns (its own state, the shading, the drawing): the step is over when,
  // two frames on, it has nothing left to do.
  const done = () => {
    // Counted from the step's end: the slider is free for a time and a half of what the step took.
    const ended = performance.now();
    stepGapMs = Math.min(4000, Math.max(300, 1.5 * (ended - started)));
    lastStepShownAt = ended;
  };
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(done, { timeout: 3000 });
    else done();
  }));
}
/**
 * One build at a time: while the worker builds, a newer change waits here (the newest per vase only) and goes once the
 * build is done. Dragging a slider so asks for the first and the last value, not for every step on the way.
 */
let building = false;
const waiting = new Map<string, () => void>();
const waitingRequest = new Map<string, number>();

function startNextBuild() {
  building = false;
  const next = waiting.entries().next();
  if (next.done) return;
  waiting.delete(next.value[0]);
  next.value[1]();
}
type PendingEntry = {
  owner: string;
  steps: boolean;
  key: string;
  resolve: () => void;
  reject: (error: Error) => void;
};
const pending = new Map<number, PendingEntry>();
const latestForShape = new Map<string, number>();
/** Steps of a held value that are built and wait for their moment to be shown (showStep). */
const waitingSteps = new Map<string, { requestId: number; timer: ReturnType<typeof setTimeout> }>();

/**
 * A newer change of this vase, or one that takes its place: what is still being built for it, or waits for that, is not
 * handed on any more. `keepStep` leaves the coarse step of a held value that the worker is building: it is still shown,
 * so the vase follows the hand.
 */
function dropRequests(owner: string, keepStep = false) {
  const step = waitingSteps.get(owner);
  if (step) {
    clearTimeout(step.timer);
    waitingSteps.delete(owner);
  }
  const queued = waitingRequest.get(owner);
  for (const [id, entry] of pending) {
    if (entry.owner !== owner || (keepStep && entry.steps && id !== queued)) continue;
    pending.delete(id);
    if (queued === id) {
      waitingRequest.delete(owner);
      waiting.delete(owner);
    }
  }
}

/** Lets go of what is still being built for this vase: it is not handed on any more (its worker request runs out unheard). */
export function cancelVaseOffThread(shapeId: string | undefined) {
  const owner = shapeId ?? "";
  latestForShape.delete(owner);
  dropRequests(owner);
}

/**
 * How long the worker may take for one body before it counts as lost (Discussion #2346). A fine relief vase takes a
 * few seconds at most; a worker that never answers (stopped by the browser, or an answer that could not be read)
 * used to hold every later change of every vase back for good, and the panel showed values the vase never got.
 */
export const VASE_WORKER_LIMIT_MS = 30000;
/** The request the worker builds just now, and the clock that gives up on it. */
let inFlight: number | null = null;
let inFlightOwner = "";
let inFlightLimit: ReturnType<typeof setTimeout> | null = null;

function stopInFlightLimit() {
  if (inFlightLimit !== null) clearTimeout(inFlightLimit);
  inFlightLimit = null;
  inFlight = null;
}

/**
 * Hands a request's answer on and then starts the next build, also when handing on fails: an error in the editor
 * while it takes a body in must not leave the queue standing.
 */
function settleRequest(requestId: number, settle: (entry: PendingEntry) => void) {
  const entry = pending.get(requestId);
  // An answer nobody waits for any more (its worker was given up on) starts nothing.
  if (!entry && inFlight !== requestId) return;
  pending.delete(requestId);
  if (inFlight === requestId) stopInFlightLimit();
  try {
    if (entry) settle(entry);
  } catch (error) {
    console.error("The vase could not take its new body in", error);
  } finally {
    startNextBuild();
  }
}

/**
 * Terminates the vase worker and clears cached vase bodies, fitted meshes and print reports when nobody waits for a
 * body. One it is still building for a vase that was let go of (cancelVaseOffThread) is nobody's either.
 */
export function releaseIdleVaseWorker() {
  if (pending.size > 0 || waiting.size > 0 || waitingSteps.size > 0) return false;
  stopInFlightLimit();
  building = false;
  let released = false;
  if (worker) {
    worker.terminate();
    worker = null;
    workerHeardFrom = false;
    released = true;
  }
  builtCache.clear();
  cache.clear();
  reportCache.clear();
  latestForShape.clear();
  return released;
}

/**
 * The worker is gone or stuck: what it was building is built here instead, and the next change gets a new worker.
 * Changes still waiting for their turn stay in line and go to that new worker.
 */
function dropWorker(reason: string) {
  stopInFlightLimit();
  const queued = new Set(waitingRequest.values());
  const lost = [...pending.entries()].filter(([requestId]) => !queued.has(requestId)).map(([requestId, entry]) => {
    pending.delete(requestId);
    return entry;
  });
  worker?.terminate();
  worker = null;
  workerHeardFrom = false;
  for (const entry of lost) {
    try {
      entry.reject(new Error(reason));
    } catch (error) {
      console.error("The vase could not be built", error);
    }
  }
  startNextBuild();
}

/** The worker did not come round to this vase in time: if it is still at one of its bodies, the next change gets a new worker. */
export function giveUpVaseWorker(shapeId: string | undefined) {
  // Or at one nobody waits for any more, which kept this vase's from its turn.
  if (inFlight !== null && (inFlightOwner === (shapeId ?? "") || !pending.has(inFlight))) dropWorker("The vase worker did not answer");
}

function ensureWorker() {
  if (worker) return worker;
  const next = new Worker(new URL("../workers/vaseBody.worker.ts", import.meta.url), { type: "module" });
  workerHeardFrom = false;
  next.onmessage = (event: MessageEvent<VaseBodyWorkerResponse>) => {
    if (worker !== next) return;
    workerHeardFrom = true;
    if (isBuildMessage(event.data)) {
      reportWorkerBuild(event.data);
      if (buildsDiffer(BUILD_ID, event.data.build)) {
        workerDisabled = true;
        dropWorker("The vase worker belongs to another build");
      }
      return;
    }
    const answer = event.data;
    settleRequest(answer.requestId, (entry) => {
      if ("error" in answer) {
        entry.reject(new Error(answer.error));
      } else {
        rememberVaseBody(entry.key, answer.body);
        entry.resolve();
      }
    });
  };
  next.onerror = (event) => {
    event?.preventDefault?.();
    if (worker !== next) return;
    if (!workerHeardFrom) {
      workerDisabled = true;
      if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
        window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: "vaseBody worker failed to start" }));
      }
    }
    dropWorker("The vase worker stopped");
  };
  // An answer that arrives but cannot be read never reaches onmessage: without this, the queue waited for it forever.
  next.onmessageerror = () => {
    if (worker === next) dropWorker("The vase worker's answer could not be read");
  };
  worker = next;
  return next;
}

/** Sends a request to the worker, with a clock that gives the worker up if no answer comes. */
function postToWorker(owner: string, request: VaseBodyWorkerRequest) {
  if (workerDisabled) {
    dropWorker("The vase worker belongs to another build");
    return;
  }
  let target: Worker;
  try {
    target = ensureWorker();
  } catch {
    dropWorker("The vase worker could not start");
    return;
  }
  stopInFlightLimit();
  inFlight = request.requestId;
  inFlightOwner = owner;
  inFlightLimit = setTimeout(() => {
    if (inFlight === request.requestId) dropWorker("The vase worker did not answer");
  }, VASE_WORKER_LIMIT_MS);
  try {
    target.postMessage(request);
  } catch {
    dropWorker("The vase worker could not take the request");
  }
}

/**
 * vaseShapePatch with the body built on a worker: a hollow vase with Voronoi cells took a fifth of a
 * second to build, a fine one half a second, and the editor stood still while a setting changed. The
 * patch comes once the body is there; for the same shape only the newest change is handed on, so
 * clicking through the choices does not play them all back. Where no worker can run (tests), and for
 * a body built before, it comes at once.
 *
 * While a value of the vase is held and its body is built coarse (vaseDraftBuild), `steps` hands on every body that
 * gets done, also when a newer change is waiting: the vase then follows a dragged slider at the pace it can be built,
 * where it used to stand still until the hand did. `full` builds in the vase's own detail all the same (the end of
 * such a hold).
 *
 * A newer request for the same vase, cancelVaseOffThread or the function handed back drops this one: `apply` is not
 * called any more.
 */
export function vaseShapePatchOffThread(
  shape: { id?: string; width: number; depth: number; height: number },
  vase: VaseSettings,
  apply: (patch: ReturnType<typeof vaseShapePatch>) => void,
  options: { steps?: boolean; full?: boolean; onError?: (error: unknown) => void } = {},
): () => void {
  const owner = shape.id ?? "";
  const size = Math.max(shape.width, shape.depth);
  const draft = !options.full && vaseDraftBuild(shape.id);
  const settings = vaseSettingsInFrame(vase, size, size, shape.height, draft);
  const key = vaseSettingsKey(settings);
  const needsMaps = vaseNeedsPatternMaps(settings);
  const patch = () => vaseShapePatch(shape, vase, draft);
  const failLoad = (error: unknown) => {
    if (options.onError) options.onError(error);
    else reportVasePatternLoadError(error);
  };
  if (builtCache.has(key) || workerDisabled || typeof Worker === "undefined" || typeof window === "undefined") {
    // At once when maps are ready, so nothing asked for before may come after it.
    cancelVaseOffThread(shape.id);
    if (!needsMaps || patternMapsLoaded()) {
      apply(patch());
      return () => {};
    }
    const requestId = ++requestCounter;
    latestForShape.set(owner, requestId);
    void ensureVasePatternMaps().then(
      () => {
        if (latestForShape.get(owner) !== requestId) return;
        latestForShape.delete(owner);
        apply(patch());
      },
      (error) => {
        if (latestForShape.get(owner) !== requestId) return;
        latestForShape.delete(owner);
        failLoad(error);
      },
    );
    return () => {
      if (latestForShape.get(owner) === requestId) latestForShape.delete(owner);
    };
  }
  dropRequests(owner, options.steps);
  const requestId = ++requestCounter;
  latestForShape.set(owner, requestId);
  // Load pattern maps on the main thread in parallel with the worker so subsequent renders, exports, and print checks
  // on the main thread already have them once `apply(patch())` commits the patterned vase into the design.
  const mainMaps = needsMaps && !patternMapsLoaded() ? ensureVasePatternMaps() : null;
  // Prevent an unhandled rejection if this request is cancelled or overtaken before `finishApply` attaches handlers.
  mainMaps?.catch(() => undefined);
  const finishApply = () => {
    if (latestForShape.get(owner) !== requestId && !(options.steps && draft && vaseDraftBuild(shape.id))) return;
    if (!mainMaps || patternMapsLoaded()) {
      handOn();
      return;
    }
    void mainMaps.then(
      () => {
        if (latestForShape.get(owner) !== requestId && !(options.steps && draft && vaseDraftBuild(shape.id))) return;
        handOn();
      },
      (error) => {
        if (latestForShape.get(owner) === requestId) latestForShape.delete(owner);
        failLoad(error);
      },
    );
  };
  const handOn = () => {
    const newest = latestForShape.get(owner) === requestId;
    // A step of a held value, built coarse: shown only so often that the slider stays free (showStep).
    if (options.steps && draft && vaseDraftBuild(shape.id)) {
      const wait = stepGapMs - (performance.now() - lastStepShownAt);
      if (!newest) {
        if (wait <= 0) showStep(() => apply(patch()));
        return;
      }
      const showNewest = () => {
        // A newer change came, or the hold is over and the full body follows: this one is not shown.
        if (latestForShape.get(owner) !== requestId || !vaseDraftBuild(shape.id)) return;
        latestForShape.delete(owner);
        showStep(() => apply(patch()));
      };
      if (wait > 0) {
        const timer = setTimeout(() => {
          waitingSteps.delete(owner);
          showNewest();
        }, wait);
        waitingSteps.set(owner, { requestId, timer });
      } else showNewest();
      return;
    }
    if (!newest) return;
    latestForShape.delete(owner);
    apply(patch());
  };
  pending.set(requestId, {
    owner,
    steps: Boolean(options.steps),
    key,
    resolve: finishApply,
    // The worker could not build it: build it here once maps are loaded, or report a map load error without a broken vase.
    reject: (error) => {
      if (needsMaps && !patternMapsLoaded()) {
        void (mainMaps ?? ensureVasePatternMaps()).then(
          () => {
            if (latestForShape.get(owner) !== requestId) return;
            handOn();
          },
          (loadError) => {
            if (latestForShape.get(owner) === requestId) latestForShape.delete(owner);
            failLoad(loadError ?? error);
          },
        );
        return;
      }
      finishApply();
    },
  });
  const send = () => {
    // A newer change for this vase came while this one waited: only that one is built.
    if (latestForShape.get(owner) !== requestId) {
      pending.delete(requestId);
      startNextBuild();
      return;
    }
    building = true;
    postToWorker(owner, { requestId, settings });
  };
  if (building) {
    waitingRequest.set(owner, requestId);
    waiting.set(owner, () => {
      waitingRequest.delete(owner);
      send();
    });
  } else send();
  return () => {
    if (latestForShape.get(owner) === requestId) cancelVaseOffThread(shape.id);
  };
}

/**
 * The box the vase fills, in the core's coordinates: its body's, and with a teapot lid the whole vase's (the body ends
 * at the cut, and the lid may be the widest part), so the body keeps its size and place in the frame.
 */
function vaseBox(body: VaseBody) {
  const source = body.vertices;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < source.length; i += 3) {
    minX = Math.min(minX, source[i]); maxX = Math.max(maxX, source[i]);
    minY = Math.min(minY, source[i + 1]); maxY = Math.max(maxY, source[i + 1]);
    minZ = Math.min(minZ, source[i + 2]); maxZ = Math.max(maxZ, source[i + 2]);
  }
  const extent = body.extent;
  if (extent) {
    minX = Math.min(minX, extent.min[0]); maxX = Math.max(maxX, extent.max[0]);
    minY = Math.min(minY, extent.min[1]); maxY = Math.max(maxY, extent.max[1]);
    minZ = Math.min(minZ, extent.min[2]); maxZ = Math.max(maxZ, extent.max[2]);
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

/** How the core's coordinates map into the shape's frame: centred, scaled, z up turned into y up. */
type VaseFrameMap = { cx: number; cy: number; minZ: number; sx: number; sy: number; sz: number };

type FittedVase = {
  indices: Uint32Array;
  vertices: Float32Array;
  triangleCount: number;
  notes: string[];
  map: VaseFrameMap;
  /** A lampshade with photos in its wall: how it looks lit, and whether they are smaller than asked for want of room. */
  light?: ShadeLight;
  photosSmaller?: boolean;
};

const CACHE_SIZE = 6;
const FITTED_CACHE_BYTES = 96 * 1024 * 1024;
const cache = new Map<string, FittedVase>();

function safeVaseExtent(value: number, fallback: number) {
  return Math.max(0.1, Number.isFinite(value) ? value : fallback);
}

/**
 * The vase's mesh in the shape's frame, from a small cache: the editor asks for the same body
 * for drawing, bounds, cuts and export, and building one takes a tenth of a second or more.
 * The arrays are shared; callers copy before they change them.
 */
export function fittedVaseMesh(shape: { id?: string; width: number; depth: number; height: number; vase?: unknown }): FittedVase {
  const width = safeVaseExtent(shape.width, DEFAULT_VASE_SIZE.width);
  const depth = safeVaseExtent(shape.depth, DEFAULT_VASE_SIZE.depth);
  const height = safeVaseExtent(shape.height, DEFAULT_VASE_SIZE.height);
  // Coarse while a value of this vase is held in its panel (only a caller that names the vase gets that).
  const settings = vaseSettingsInFrame(shape.vase, width, depth, height, vaseDraftBuild(shape.id));
  const key = vaseSettingsKey([width, depth, height, settings]);
  const known = cache.get(key);
  if (known) {
    cache.delete(key);
    cache.set(key, known);
    return known;
  }
  const mesh = buildVaseCached(settings);
  const source = mesh.vertices;
  const { minX, maxX, minY, maxY, minZ, maxZ } = vaseBox(mesh);
  // The core stands the vase on z = 0 with z up; the editor's y is up and its z points to the viewer.
  // (x, y, z) -> (x, z, -y) is a turn, not a mirror, so the triangles keep facing out.
  const sx = width / Math.max(1e-9, maxX - minX);
  const sy = height / Math.max(1e-9, maxZ - minZ);
  const sz = depth / Math.max(1e-9, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const vertices = new Float32Array(source.length);
  for (let i = 0; i < source.length; i += 3) {
    vertices[i] = (source[i] - cx) * sx;
    vertices[i + 1] = (source[i + 2] - minZ) * sy;
    vertices[i + 2] = -(source[i + 1] - cy) * sz;
  }
  const fitted: FittedVase = { indices: mesh.indices, vertices, triangleCount: mesh.triangleCount, notes: mesh.notes, map: { cx, cy, minZ, sx, sy, sz }, ...(mesh.light ? { light: mesh.light, photosSmaller: mesh.photosSmaller } : {}) };
  cache.set(key, fitted);
  trimByteLru(cache, CACHE_SIZE, FITTED_CACHE_BYTES, vaseMeshBytes);
  return fitted;
}

/**
 * How a lampshade with photos in its wall looks with its light on, for the view: a picture laid round the axis, and how
 * the shape's own points come to lie on it. Null for a vase without photos and with their light switched off.
 */
export function vaseShadeLight(shape: { id?: string; width: number; depth: number; height: number; vase?: unknown }): { light: ShadeLight; map: VaseFrameMap; height: number } | null {
  const photos = normalizeShadePhotos((shape.vase as Partial<VaseSettings> | null | undefined)?.photoWall);
  if (!photos?.glow) return null;
  const { light, map } = fittedVaseMesh(shape);
  return light ? { light, map, height: safeVaseExtent(shape.height, DEFAULT_VASE_SIZE.height) } : null;
}

/** Whether the photos of this lampshade had to be made smaller than asked to fit on its wall. */
export function vasePhotosSmaller(shape: { id?: string; width: number; depth: number; height: number; vase?: unknown }): boolean {
  return Boolean(normalizeShadePhotos((shape.vase as Partial<VaseSettings> | null | undefined)?.photoWall)) && fittedVaseMesh(shape).photosSmaller === true;
}

/**
 * The triangles the editor draws of a vase. A solid vase is the body the slicer's vase mode asks for, but what gets
 * printed is one thin wall, open at the top (and at the bottom, for a shade printed without bottom layers). Drawn
 * "as printed" (the setting printView), the solid's lid is left out, so one looks into a thin vessel and not at a
 * block (the editor draws a body's faces from both sides). Only the drawing: the body for export, checks and cuts
 * stays the solid.
 */
function vaseDrawnIndices(shape: { height: number; vase?: unknown }, mesh: FittedVase): Uint32Array {
  const vase = normalizeVaseSettings(shape.vase);
  if (vase.body !== "voll" || vase.printView !== "ja") return mesh.indices.slice();
  const height = Math.max(0.1, shape.height);
  const openBelow = vase.lamp === "puck" || vase.lamp === "sockel" || vase.lamp === "wand";
  const y = (index: number) => mesh.vertices[index * 3 + 1];
  const kept: number[] = [];
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = mesh.indices[t], b = mesh.indices[t + 1], c = mesh.indices[t + 2];
    // The flat face at the very top: the solid's lid, which is not printed.
    if (y(a) > height - 1e-3 && y(b) > height - 1e-3 && y(c) > height - 1e-3) continue;
    if (openBelow && y(a) < 1e-3 && y(b) < 1e-3 && y(c) < 1e-3) continue;
    kept.push(a, b, c);
  }
  return Uint32Array.from(kept);
}

/** A new geometry of the vase (the editor disposes and moves its geometries, so each gets its own arrays). */
export function createVaseGeometry(shape: { id?: string; width: number; depth: number; height: number; vase?: unknown }): THREE.BufferGeometry {
  const mesh = fittedVaseMesh(shape);
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(mesh.vertices.slice(), 3));
  indexed.setIndex(new THREE.BufferAttribute(vaseDrawnIndices(shape, mesh), 1));
  // Smooth over the body, sharp at ribs, corners and rims - as the loft shades.
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  return geometry;
}

/**
 * The frame a vase with these settings fills without being stretched, as large as the given
 * frame's larger side: a hexagon is a little narrower across its flats than across its corners.
 */
export function vaseNaturalFrame(vase: unknown, width: number, depth: number, height: number, draft = false) {
  const safeW = safeVaseExtent(width, DEFAULT_VASE_SIZE.width);
  const safeD = safeVaseExtent(depth, DEFAULT_VASE_SIZE.depth);
  const safeH = safeVaseExtent(height, DEFAULT_VASE_SIZE.height);
  const size = Math.max(safeW, safeD);
  const settings = vaseSettingsInFrame(vase, size, size, safeH, draft);
  const { minX, maxX, minY, maxY } = vaseBox(buildVaseCached(settings));
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const scale = size / Math.max(spanX, spanY);
  // The core's y is the editor's depth (z), see fittedVaseMesh.
  return { width: spanX * scale, depth: spanY * scale };
}

/** New settings for a vase, with the frame they fill unstretched (its larger side kept). */
export function vaseShapePatch(shape: { width: number; depth: number; height: number }, vase: VaseSettings, draft = false) {
  const frame = vaseNaturalFrame(vase, shape.width, shape.depth, shape.height, draft);
  return { vase, width: frame.width, depth: frame.depth, size: Math.max(frame.width, frame.depth) };
}

/** How far the core's vase reaches across, in x and y, for these settings (its widest diameter is settings.diameter). */
function vaseSpans(settings: VaseSettings) {
  const { minX, maxX, minY, maxY } = vaseBox(buildVaseCached(settings));
  return { x: Math.max(1e-6, maxX - minX), y: Math.max(1e-6, maxY - minY) };
}

/**
 * The vase as the drawing boards see it: its settings with the height of the body and the widest
 * diameter in real millimetres. The frame holds the vase by its outline's box, which for an outline
 * that is not round is narrower than its widest diameter, so the diameter is worked back from it.
 */
export function vaseDrawingSettings(shape: { width: number; depth: number; height: number; vase?: unknown }): VaseSettings {
  const size = Math.max(0.1, shape.width, shape.depth);
  const settings = vaseSettingsInFrame(shape.vase, size, size, Math.max(0.1, shape.height));
  const spans = vaseSpans(settings);
  return { ...settings, diameter: (size * settings.diameter) / Math.max(spans.x, spans.y) };
}

/**
 * A shape change from the drawing boards' settings (real height of the body, real widest diameter):
 * the vase's own settings and the frame that holds it at those measures. The settings keep the
 * height and diameter they had; the frame carries the measures.
 */
export function vaseDrawingPatch(shape: { vase?: unknown }, drawing: VaseSettings) {
  const { vase, height } = vaseDrawingTarget(shape, drawing);
  // Built at the real diameter, the vase's box is the frame (spans scale with the diameter).
  const spans = vaseSpans(vaseSettingsInFrame(vase, drawing.diameter, drawing.diameter, height));
  return { vase, width: spans.x, depth: spans.y, size: Math.max(spans.x, spans.y), height };
}

/** The vase's own settings from the drawing boards' ones (height and diameter kept as stored). */
export function vaseDrawingVase(shape: { vase?: unknown }, drawing: VaseSettings) {
  return vaseDrawingTarget(shape, drawing).vase;
}

/** The vase's own settings from the drawing boards' ones (height and diameter kept as stored) and the frame's height. */
function vaseDrawingTarget(shape: { vase?: unknown }, drawing: VaseSettings) {
  const stored = normalizeVaseSettings(shape.vase);
  const vase = normalizeVaseSettings({ ...drawing, height: stored.height, diameter: stored.diameter, ...(stored.vaseV2 === true ? { vaseV2: true } : { vaseV2: undefined }) });
  const body = Math.max(1, drawing.height);
  return { vase, height: vase.legMode === "angeformt" ? body + vase.legHeight : body };
}

/** How long vaseDrawingPatchOffThread waits for the worker before the vase is built here instead. */
const DRAWING_BUILD_LIMIT_MS = 8000;

/**
 * vaseDrawingPatch with both bodies it takes built on the worker (Discussion #2232): when a drag in the drawing window
 * ended, the vase was built in its own detail on the thread the editor runs on, and the editor stood still for as long
 * as that took. First the body at the drawn diameter is built, whose box is the frame; then the body the editor draws
 * in that frame, which is as wide as the frame's larger side and so another body where that side is narrower than the
 * widest diameter (a twisted polygon, say).
 * `apply` gets the patch once both are there, so taking it in builds nothing here; where no worker can run (tests),
 * and for bodies built before, it comes at once.
 *
 * `apply` is called once, unless a newer request for the same vase or the function handed back drops this one. A worker
 * that does not answer is given up on after DRAWING_BUILD_LIMIT_MS and the patch is built here, as before there was one.
 */
export function vaseDrawingPatchOffThread(
  shape: { id?: string; vase?: unknown },
  drawing: VaseSettings,
  apply: (patch: ReturnType<typeof vaseDrawingPatch>) => void,
): () => void {
  const { vase, height } = vaseDrawingTarget(shape, drawing);
  let finished = false;
  let limit: ReturnType<typeof setTimeout> | null = null;
  let cancelBuild: () => void = () => {};
  // The body asked for last here: a newer change of the vase puts its own in that place.
  const owner = shape.id ?? "";
  let mine: number | undefined;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (limit !== null) clearTimeout(limit);
    apply(vaseDrawingPatch(shape, drawing));
  };
  const cancelFirst = vaseShapePatchOffThread({ id: shape.id, width: drawing.diameter, depth: drawing.diameter, height }, vase, () => {
    if (finished) return;
    // The first body is known now: the frame is worked out from it without building anything.
    const frame = vaseDrawingPatch(shape, drawing);
    cancelBuild = vaseShapePatchOffThread({ id: shape.id, width: frame.width, depth: frame.depth, height: frame.height }, vase, finish, { full: true });
    mine = latestForShape.get(owner);
  }, { full: true });
  if (mine === undefined) mine = latestForShape.get(owner);
  const cancel = () => {
    if (finished) return;
    finished = true;
    if (limit !== null) clearTimeout(limit);
    cancelFirst();
    cancelBuild();
  };
  if (finished) return cancel;
  limit = setTimeout(() => {
    if (finished || latestForShape.get(owner) !== mine) return;
    cancel();
    giveUpVaseWorker(shape.id);
    apply(vaseDrawingPatch(shape, drawing));
  }, DRAWING_BUILD_LIMIT_MS);
  return cancel;
}

/** What printing a vase takes, and what to look out for: the core's checks and the notes it was built with (in German). */
export type VasePrintReport = { grams: number; meters: number; material: string; vaseMode: boolean; line: number; bottom: number; notes: string[] };

const reportCache = new Map<string, VasePrintReport>();

/**
 * Weight and filament of the vase as it stands (walls solid, no infill; in the slicer's vase mode one
 * line along the wall and a thin bottom), with the core's printing checks: overhangs, thin walls, what
 * a lid, a lamp or legs need. The last few are kept; the checks walk the whole wall.
 */
export function vasePrintReport(shape: { id?: string; width: number; depth: number; height: number; vase?: unknown }): VasePrintReport {
  const size = Math.max(0.1, shape.width, shape.depth);
  const settings = vaseSettingsInFrame(shape.vase, size, size, Math.max(0.1, shape.height), vaseDraftBuild(shape.id));
  const key = vaseSettingsKey([shape.width, shape.depth, shape.height, settings]);
  const known = reportCache.get(key);
  if (known) return known;
  // The fitted body, turned back to the core's z up: the vase mode's sums tell the bottom by its height.
  const fitted = fittedVaseMesh(shape);
  const { vertices, indices } = fitted;
  const positions = new Float32Array(indices.length * 3);
  for (let t = 0; t < indices.length; t += 1) {
    const v = indices[t] * 3;
    positions[t * 3] = vertices[v];
    positions[t * 3 + 1] = -vertices[v + 2];
    positions[t * 3 + 2] = vertices[v + 1];
  }
  const volume = printVolume(settings, positions);
  const weight = printWeight(volume.mm3, settings.material);
  // The checks came with the body from the worker where it was built there; else they are worked out here.
  const body = buildVaseCached(settings);
  const notes = [...(body.checks ?? vaseChecks(settings)), ...body.notes].filter((note, index, all) => all.indexOf(note) === index);
  const report = { grams: weight.grams, meters: weight.meters, material: weight.material, vaseMode: volume.mode === "vasenmodus", line: settings.lineWidth, bottom: VASE_MODE_BOTTOM, notes };
  reportCache.set(key, report);
  while (reportCache.size > 4) reportCache.delete(reportCache.keys().next().value as string);
  return report;
}

/** An accessory of a vase, laid out for printing beside it: triangles in the vase shape's frame. */
export type VaseAccessory = { id: string; kind: VaseAccessoryKind; index: number; positions: number[] };

export type VaseAccessoryKind = "leg" | "stand" | "saucer" | "hiddenSaucer" | "plantInsert" | "wateringInsert" | "frog" | "tube" | "lid" | "knob" | "lampBase" | "wallPlate" | "dockedSaucer" | "wallHolder";

function accessoryKind(part: VasePart, settings: VaseSettings): VaseAccessoryKind {
  if (part.id.startsWith("bein-")) return "leg";
  if (part.id === "staender") return "stand";
  if (part.id === "untersetzer") return "saucer";
  if (part.id === "schale") return "hiddenSaucer";
  if (part.id === "einsatz") return settings.insertMode === "bewaesserung" ? "wateringInsert" : "plantInsert";
  if (part.id === "stecker") return "frog";
  if (part.id === "roehrchen") return "tube";
  if (part.id === "knauf") return "knob";
  if (part.id === "sockel") return "lampBase";
  if (part.id === "wandplatte") return "wallPlate";
  if (part.id === "andockschale") return "dockedSaucer";
  if (part.id === "wandhalter") return "wallHolder";
  return "lid";
}

/**
 * The vase's accessories - legs to plug in, a stand, a saucer, an insert, a lid - each a closed
 * mesh, laid out for printing to the right of the vase as the vase tool lays them out (upside
 * down where that prints better), in the vase shape's frame: x and z from its middle, y from its
 * bottom. Legs moulded on are part of the vase itself and not among them.
 *
 * `assembled`: every part where it belongs instead - the saucer under the vase, the insert in it, the lid on it, a
 * wall holder behind it - still in the vase shape's frame, so a saucer lies below the vase's bottom (y < 0); the vase
 * is raised by vaseAssemblyRaise to stand on it.
 */
export function vaseAccessories(shape: { width: number; depth: number; height: number; vase?: unknown }, assembled = false): VaseAccessory[] {
  return accessoriesOf(shape, assembled).accessories;
}

/**
 * Two bodies that run into one another when a vase's accessories are put together round it: accessories, or the
 * vase itself (null), and how deep at least they overlap (mm; see vase-collisions.mjs).
 */
export type VaseCollision = { a: VaseAccessory | null; b: VaseAccessory | null; mm: number };

/**
 * Whether a vase and its accessories collide when put together: the pairs that overlap by more than a play of
 * 0.2 mm. A vase built solid for the slicer's vase mode is not held against its parts (printed, it is a thin shell);
 * its parts are still held against one another.
 */
export function vaseAssemblyCollisions(shape: { width: number; depth: number; height: number; vase?: unknown }): VaseCollision[] {
  return accessoriesOf(shape, true, true).collisions;
}

function accessoriesOf(shape: { width: number; depth: number; height: number; vase?: unknown }, assembled: boolean, collide = false): { accessories: VaseAccessory[]; collisions: VaseCollision[]; raise: number } {
  const width = safeVaseExtent(shape.width, DEFAULT_VASE_SIZE.width);
  const depth = safeVaseExtent(shape.depth, DEFAULT_VASE_SIZE.depth);
  const height = safeVaseExtent(shape.height, DEFAULT_VASE_SIZE.height);
  const settings = vaseSettingsInFrame(shape.vase, width, depth, height);
  const { parts, lift } = buildParts(settings);
  const own = parts.filter((part) => !part.merge);
  if (!own.length) return { accessories: [], collisions: [], raise: 0 };
  const body = buildVaseCached(settings);
  const { map } = fittedVaseMesh(shape);
  const raise = Math.max(0, (lift + map.minZ) * map.sy);
  // In this layout the vase and every part stand on the bed (z = 0), the vase where it is.
  const layout = layoutParts(meshBox(body.vertices), parts, lift, "druck");
  const result: VaseAccessory[] = [];
  const counts = new Map<VaseAccessoryKind, number>();
  parts.forEach((part, index) => {
    if (part.merge) return;
    const pose = layout.parts[index];
    // Put together: in the vase's own coordinates, where the part sits (assembledMesh). Heights count from the
    // lowest point of the vase's object, as the vase's own do.
    const { vertices, indices } = assembled ? assembledMesh(part) : part.mesh;
    const positions: number[] = [];
    for (let t = 0; t < indices.length; t += 1) {
      const v = indices[t] * 3;
      if (assembled) {
        positions.push((vertices[v] - map.cx) * map.sx, (vertices[v + 2] - map.minZ) * map.sy, -(vertices[v + 1] - map.cy) * map.sz);
        continue;
      }
      const [x, y, z] = placePoint(pose, vertices[v], vertices[v + 1], vertices[v + 2]);
      // Mapped as the vase is (fittedVaseMesh); turned over is a half turn about x, so the triangles still face out.
      positions.push((x - map.cx) * map.sx, z * map.sy, -(y - map.cy) * map.sz);
    }
    const kind = accessoryKind(part, settings);
    const count = (counts.get(kind) ?? 0) + 1;
    counts.set(kind, count);
    result.push({ id: part.id, kind, index: count, positions });
  });
  if (!collide) return { accessories: result, collisions: [], raise };
  const named = (id: string) => result.find((accessory) => accessory.id === id) ?? null;
  const bodies = [
    ...(settings.body === "voll" ? [] : [{ id: "", vertices: body.vertices, indices: body.indices }]),
    ...own.map((part) => ({ id: part.id, ...assembledMesh(part) })),
  ];
  const collisions = assemblyCollisions(bodies).map(({ a, b, depth }) => ({ a: named(a), b: named(b), mm: depth }));
  return { accessories: result, collisions, raise };
}

/**
 * How far a vase is raised to stand on its accessories when they are put together round it (mm): the height of its
 * saucer's floor and ribs, of its legs or stand, of a docked bowl or a lamp's base. 0 for a vase that stands on the
 * table itself.
 */
export function vaseAssemblyRaise(shape: { width: number; depth: number; height: number; vase?: unknown }) {
  const width = safeVaseExtent(shape.width, DEFAULT_VASE_SIZE.width);
  const depth = safeVaseExtent(shape.depth, DEFAULT_VASE_SIZE.depth);
  const height = safeVaseExtent(shape.height, DEFAULT_VASE_SIZE.height);
  const settings = vaseSettingsInFrame(shape.vase, width, depth, height);
  const { lift } = buildParts(settings);
  const { map } = fittedVaseMesh(shape);
  // (Legs moulded on are part of the vase's object: it reaches below its body's bottom by them already.)
  return Math.max(0, (lift + map.minZ) * map.sy);
}

/**
 * Where an accessory whose own frame begins at (cx, minY, cz) of the vase's frame stands, and how it is turned, so that
 * it lies where the vase's frame puts that spot. The 3D view places a body's frame at its middle (x, elevation +
 * height / 2, z), turned (x, then y = rotation, then z) and mirrored there (see paintBodyMatrix); the frame's floor
 * lies half the height below. A vase neither turned nor mirrored gives the sums as before, to the last digit.
 * Laid out (not `assembled`) the part stays upright to be printed: turned about the vertical only, and a vase mirrored
 * top to bottom gives a part mirrored across instead (the same handedness, so a thread still fits).
 */
function accessoryPlace(vase: WorkplaneShape, cx: number, minY: number, cz: number, height: number, assembled: boolean) {
  const elevation = vase.elevation ?? 0;
  const rotationX = assembled ? vase.rotationX ?? 0 : 0;
  const rotationZ = assembled ? vase.rotationZ ?? 0 : 0;
  const rotation = vase.rotation ?? 0;
  const mirrorX = assembled ? Boolean(vase.mirrorX) : Boolean(vase.mirrorX) !== Boolean(vase.mirrorY);
  const mirrorY = assembled && Boolean(vase.mirrorY);
  const mirrorZ = Boolean(vase.mirrorZ);
  const turn = {
    ...(rotationX ? { rotationX } : {}),
    ...(rotationZ ? { rotationZ } : {}),
    ...(mirrorX ? { mirrorX: true } : {}),
    ...(mirrorY ? { mirrorY: true } : {}),
    ...(mirrorZ ? { mirrorZ: true } : {}),
  };
  if (!rotation && !rotationX && !rotationZ && !mirrorX && !mirrorY && !mirrorZ) {
    return { x: vase.x + cx, z: vase.z + cz, elevation: elevation + minY, rotation: 0, turn };
  }
  const degrees = THREE.MathUtils.degToRad;
  const frame = new THREE.Matrix4().compose(
    new THREE.Vector3(),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(degrees(rotationX), degrees(rotation), degrees(rotationZ), "XYZ")),
    new THREE.Vector3(mirrorX ? -1 : 1, mirrorY ? -1 : 1, mirrorZ ? -1 : 1),
  );
  // From the vase's middle to the accessory's middle, in the vase's frame, then as the world sees it.
  const offset = new THREE.Vector3(cx, minY + height / 2 - vase.height / 2, cz).applyMatrix4(frame);
  // Laid out: at the same height as before, only turned round the vase.
  if (!assembled) return { x: vase.x + offset.x, z: vase.z + offset.z, elevation: elevation + minY, rotation, turn };
  return { x: vase.x + offset.x, z: vase.z + offset.z, elevation: elevation + vase.height / 2 + offset.y - height / 2, rotation, turn };
}

/**
 * An accessory as an object of its own beside its vase: a mesh in the vase's colour, remembering whose part it is.
 * It is turned and mirrored as the vase is, so it fits a turned or mirrored vase (a lid's thread runs the other way
 * on a mirrored one). `assembled`: put together round the vase, so it is placed and tilted exactly as the vase's own
 * frame places it; laid out, it stays upright to be printed (turned about the vertical only, mirrored across it).
 */
export function vaseAccessoryShape(vase: WorkplaneShape, accessory: VaseAccessory, name: string, assembled = false): WorkplaneShape {
  const p = accessory.positions;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
    minY = Math.min(minY, p[i + 1]); maxY = Math.max(maxY, p[i + 1]);
    minZ = Math.min(minZ, p[i + 2]); maxZ = Math.max(maxZ, p[i + 2]);
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const local = new Array<number>(p.length);
  for (let i = 0; i < p.length; i += 3) {
    local[i] = p[i] - cx;
    local[i + 1] = p[i + 1] - minY;
    local[i + 2] = p[i + 2] - cz;
  }
  const width = Math.max(0.01, maxX - minX);
  const depth = Math.max(0.01, maxZ - minZ);
  const height = Math.max(0.01, maxY - minY);
  const place = accessoryPlace(vase, cx, minY, cz, height, assembled);
  return canonicalizeShape({
    id: createLocalId("mesh"),
    name,
    kind: "mesh",
    color: vase.color,
    x: cleanNearZero(place.x, 0.0005),
    z: cleanNearZero(place.z, 0.0005),
    elevation: cleanNearZero(place.elevation, 0.0005),
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: place.rotation,
    ...place.turn,
    importedMesh: { positions: local, baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: Math.floor(local.length / 9), sourceFormat: "json" },
    vasePartOf: vase.id,
  });
}

/**
 * The scene with a vase's accessories laid out anew beside it: the parts laid out for it before give
 * way, so changed settings come out new. Unchanged when the vase is not there or has no accessories.
 *
 * `assembled`: the parts are put together round the vase instead, to look at how they fit - the vase raised onto its
 * saucer, legs or base (it remembers by how much, `vaseAssembled`). Laying them out for printing again sets it down.
 */
export function sceneWithVaseAccessories(
  shapes: WorkplaneShape[],
  vaseId: string,
  name: (vase: WorkplaneShape, accessory: VaseAccessory) => string,
  assembled = false,
): { shapes: WorkplaneShape[]; parts: WorkplaneShape[]; missing: VaseAccessoryKind[]; collisions?: VaseCollision[] } {
  const found = shapes.find((shape) => shape.id === vaseId);
  if (!found || found.kind !== "vase") return { shapes, parts: [], missing: [] };
  const frame = { width: shapeWidth(found), depth: shapeDepth(found), height: found.height, vase: found.vase };
  // Put together, the parts are held against the vase and against one another.
  const { accessories, collisions, raise: assembledRaise } = accessoriesOf(frame, assembled, assembled);
  const missing = askedAccessories(found.vase).filter((kind) => !accessories.some((accessory) => accessory.kind === kind));
  // The vase where it stands without its parts under it, and from there raised onto them if they are put together.
  const rest = (found.elevation ?? 0) - (found.vaseAssembled ?? 0);
  const raise = assembled && accessories.length ? assembledRaise : undefined;
  const moved = raise !== found.vaseAssembled;
  const { vaseAssembled: _before, ...plain } = found;
  const vase: WorkplaneShape = moved ? { ...plain, elevation: cleanNearZero(rest + (raise ?? 0), 0.0005), ...(raise === undefined ? {} : { vaseAssembled: raise }) } : found;
  const scene = moved ? shapes.map((shape) => (shape.id === vaseId ? vase : shape)) : shapes;
  if (!accessories.length) return { shapes: moved ? scene.filter((shape) => shape.vasePartOf !== vase.id) : shapes, parts: [], missing };
  const parts = accessories.map((accessory) => vaseAccessoryShape(vase, accessory, name(vase, accessory), assembled));
  return { shapes: [...scene.filter((shape) => shape.vasePartOf !== vase.id), ...parts], parts, missing, ...(assembled ? { collisions } : {}) };
}

/** The kinds of part the settings ask for: what the vase tool builds when the vase allows it (an insert needs a wide enough opening). */
function askedAccessories(settings: unknown): VaseAccessoryKind[] {
  const vase = normalizeVaseSettings(settings);
  const asked: VaseAccessoryKind[] = [];
  if (vase.legMode === "stecken") asked.push("leg");
  if (vase.legMode === "staender") asked.push("stand");
  if (vase.saucerMode === "schale") asked.push("saucer");
  if (vase.saucerMode === "versteckt") asked.push("hiddenSaucer");
  // A bowl docked under a pot (not under a lampshade); the holder of a pot that hangs on the wall.
  if (vase.saucerMode === "andock" && vase.body === "hohl" && vase.lamp === "keine") asked.push("dockedSaucer");
  if (vase.wallMount === "schiene" && vase.body === "hohl" && vase.lamp === "keine") asked.push("wallHolder");
  const inserts: Record<string, VaseAccessoryKind> = { pflanze: "plantInsert", bewaesserung: "wateringInsert", stecker: "frog", roehrchen: "tube" };
  if (inserts[vase.insertMode]) asked.push(inserts[vase.insertMode]);
  if (vase.lidMode !== "keiner") asked.push("lid");
  if (vase.lidMode === "kanne" && vase.lidKnob === "ja") asked.push("knob");
  // A lampshade on a base: the base it stands on.
  if (vase.lamp === "sockel") asked.push("lampBase");
  // A shade for the wall, with a real wall: the plate at its back.
  if (vase.body === "hohl" && vase.lamp === "wand") asked.push("wallPlate");
  return asked;
}

const ACCESSORY_NAMES: Record<VaseAccessoryKind, MessageKey> = {
  leg: "vase.partLeg",
  stand: "vase.partStand",
  saucer: "vase.partSaucer",
  hiddenSaucer: "vase.partHiddenSaucer",
  plantInsert: "vase.partPlantInsert",
  wateringInsert: "vase.partWateringInsert",
  frog: "vase.partFrog",
  tube: "vase.partTube",
  lid: "vase.partLid",
  knob: "vase.partKnob",
  lampBase: "vase.partLampBase",
  wallPlate: "vase.partWallPlate",
  dockedSaucer: "vase.partDockedSaucer",
  wallHolder: "vase.partWallHolder",
};

/** An accessory's name in the current language, legs numbered. */
export function vaseAccessoryName(accessory: VaseAccessory) {
  return t(ACCESSORY_NAMES[accessory.kind], { n: accessory.index });
}

/** The name of a kind of accessory, legs all together: for saying which ones could not be made. */
export function vaseAccessoryKindName(kind: VaseAccessoryKind) {
  return kind === "leg" ? t("vase.partLegs") : t(ACCESSORY_NAMES[kind]);
}
