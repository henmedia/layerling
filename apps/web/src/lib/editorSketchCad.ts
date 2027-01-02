
import { flushSketchSolid } from "@/lib/flushSketch";
import { t, tPlural } from "@/lib/i18n";
import { isBuildMessage, reportWorkerBuild } from "@/lib/buildStamp";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { createKernelGate, isKernelStatusMessage, type KernelGate } from "@/lib/cadKernelGate";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import { withTaperAnglesKept } from "@/lib/taperAngle";
import { canonicalizeShape, cleanNearZero, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { carryShapePivot } from "@/lib/rotationPivot";
import { SKETCH_CAD_DEFLECTION } from "@/lib/cadModifierRuntime";
import { createLocalId } from "@/lib/localIds";
import { revolveProfileFitsAxis } from "@/lib/cadSketchRevolve";
import { buildSketchRevolveMesh, normalizeSketchRevolveSettings } from "@/lib/sketchRevolve";
import { placementWorkplaneCoordinates, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { cubicPoint } from "@/lib/sketchPaths";
import { solidSketchProfile } from "@/lib/sketchConstruction";
import { sweepPlan, type SweepProblem } from "@/lib/cadSketchSweep";
import type { CableCut } from "@/lib/tagCableOffset";
import type { MessageKey } from "@/lib/messages.en";
import { SKETCH_LOFT_FAILED, SKETCH_LOFT_HOLES, SKETCH_LOFT_OUTLINES, SKETCH_LOFT_STROKE_UNSUPPORTED, type SketchLoftSection } from "@/lib/cadSketchLoft";
import { builtSketchStroke, filledGrowPockets, steppedEdgeWall, strokeEdgeChamfer, strokedSketchProfile } from "@/lib/sketchStroke";
import { keyringSketchProfile } from "@/lib/sketchKeyring";
import { bakedSketchPose, placeKeepingBase, sketchBodyAnchor } from "@/lib/sketchPlacement";
import type { ManifoldToplevel } from "manifold-3d";
import type { CadModifierDeflection } from "@/lib/cadModifierTypes";
import { SKETCH_EDGE_FAILED, SKETCH_INSET_UNSUPPORTED, SKETCH_STROKE_UNSUPPORTED, type SketchCadBuildResponse, type SketchPrism } from "@/lib/sketchCadTypes";
import { insetSketchProfile } from "@/lib/faceTool";
import type { SketchInset, SketchOperation, SketchProfile, SketchRevolveSettings, SketchStroke, WorkplaneShape } from "@/types/layerling";
import { MIN_SHAPE_DIMENSION, cleanModelDimension, getManifoldRuntime, meshForShape, shapePlacementOf } from "@/lib/editorMeshCore";

export function emptySketchProfile(): SketchProfile {
  return { points: [], segments: [], images: [] };
}

let sketchCadWorker: Worker | null = null;
let sketchCadGate: KernelGate | null = null;

let sketchCadRequestId = 0;

type PendingSketchCad = {
  resolve: (response: SketchCadBuildResponse) => void;
  reject: (error: Error) => void;
  cancelTimer: () => void;
  stopListening?: () => void;
  signal?: AbortSignal;
  message: Record<string, unknown>;
  timeoutMs: number;
};

const sketchCadPending = new Map<number, PendingSketchCad>();

function sketchAbortError(): Error {
  return typeof DOMException !== "undefined"
    ? new DOMException("Sketch CAD request aborted", "AbortError")
    : Object.assign(new Error("Sketch CAD request aborted"), { name: "AbortError" });
}

function ensureSketchCadWorker() {
  if (sketchCadWorker) return sketchCadWorker;
  let worker: Worker;
  try {
    worker = new Worker(new URL("../workers/sketchCad.worker.ts", import.meta.url), { type: "module" });
  } catch {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: "sketchCad worker failed to start" }));
    }
    throw new Error(t("edge.errorWorkerFailed"));
  }
  const gate = createKernelGate();
  worker.onmessage = (event: MessageEvent<SketchCadBuildResponse>) => {
    if (sketchCadWorker !== worker) return;
    if (isBuildMessage(event.data)) {
      reportWorkerBuild(event.data);
      return;
    }
    if (isKernelStatusMessage(event.data)) {
      gate.open();
      return;
    }
    const pending = sketchCadPending.get(event.data.requestId);
    if (!pending) return;
    pending.cancelTimer();
    pending.stopListening?.();
    sketchCadPending.delete(event.data.requestId);
    pending.resolve(event.data);
  };
  const failWorker = () => {
    if (sketchCadWorker !== worker) return;
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: "sketchCad worker failed to start" }));
    }
    sketchCadPending.forEach((pending) => {
      pending.cancelTimer();
      pending.stopListening?.();
      // Most often the page outlived an update and its worker file is gone.
      pending.reject(new Error(t("edge.errorWorkerFailed")));
    });
    sketchCadPending.clear();
    worker.terminate();
    gate.dispose();
    sketchCadWorker = null;
    sketchCadGate = null;
  };
  worker.onerror = (event) => {
    event?.preventDefault?.();
    failWorker();
  };
  worker.onmessageerror = failWorker;
  sketchCadWorker = worker;
  sketchCadGate = gate;
  return worker;
}

/** How long the kernel may take for a sketch; a sweep runs a profile along a whole path and gets longer (#884). */
const SKETCH_CAD_TIMEOUT_MS = 30_000;
const SKETCH_SWEEP_TIMEOUT_MS = 120_000;

/**
 * One build on the sketch worker. When it takes too long the worker is stopped, not left to finish: it
 * worked on in the background, and the next try waited behind it and timed out as well (#884). Every
 * build still waiting on it is answered with the same message; the next one starts a fresh worker.
 * The time counts from when the worker's kernel is loaded, not from its download (#1612).
 */
function dispatchSketchCad(worker: Worker, gate: KernelGate | null, requestId: number, entry: PendingSketchCad) {
  const giveUp = () => {
    const error = new Error(t("sketch.cadTimedOut"));
    sketchCadPending.forEach((pending) => {
      pending.cancelTimer();
      pending.stopListening?.();
      pending.reject(error);
    });
    sketchCadPending.clear();
    worker.terminate();
    gate?.dispose();
    if (sketchCadWorker === worker) {
      sketchCadWorker = null;
      sketchCadGate = null;
    }
  };
  entry.cancelTimer = gate ? gate.timeout(giveUp, entry.timeoutMs) : (() => {
    const timer = window.setTimeout(giveUp, entry.timeoutMs);
    return () => window.clearTimeout(timer);
  })();
  try {
    worker.postMessage({ ...entry.message, requestId });
  } catch (error) {
    entry.cancelTimer();
    entry.stopListening?.();
    sketchCadPending.delete(requestId);
    entry.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

function replaceSketchCadWorker() {
  sketchCadWorker?.terminate();
  sketchCadGate?.dispose();
  sketchCadWorker = null;
  sketchCadGate = null;
  if (sketchCadPending.size === 0) return;
  const waiting: Array<[number, PendingSketchCad]> = [];
  for (const [id, entry] of [...sketchCadPending.entries()]) {
    entry.cancelTimer();
    if (entry.signal?.aborted) {
      entry.stopListening?.();
      sketchCadPending.delete(id);
      entry.reject(sketchAbortError());
    } else {
      waiting.push([id, entry]);
    }
  }
  if (waiting.length === 0) return;
  let fresh: Worker;
  try {
    fresh = ensureSketchCadWorker();
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    waiting.forEach(([id, entry]) => {
      entry.stopListening?.();
      sketchCadPending.delete(id);
      entry.reject(failure);
    });
    return;
  }
  const freshGate = sketchCadGate;
  waiting.forEach(([id, entry]) => {
    if (sketchCadPending.get(id) === entry) dispatchSketchCad(fresh, freshGate, id, entry);
  });
}

function requestSketchCad(message: Record<string, unknown>, timeoutMs = SKETCH_CAD_TIMEOUT_MS, signal?: AbortSignal) {
  if (signal?.aborted) return Promise.reject(sketchAbortError());
  const worker = ensureSketchCadWorker();
  const gate = sketchCadGate;
  const requestId = ++sketchCadRequestId;
  return new Promise<SketchCadBuildResponse>((resolve, reject) => {
    const entry: PendingSketchCad = {
      resolve,
      reject,
      cancelTimer: () => undefined,
      signal,
      message,
      timeoutMs,
    };
    const onAbort = () => {
      if (sketchCadPending.get(requestId) !== entry) return;
      const wasFront = sketchCadPending.keys().next().value === requestId;
      entry.cancelTimer();
      entry.stopListening?.();
      sketchCadPending.delete(requestId);
      entry.reject(sketchAbortError());
      // If this aborted build was at the head (occupying OCCT) or nothing else is pending, terminate immediately so the next design is not blocked.
      if (wasFront || sketchCadPending.size === 0) replaceSketchCadWorker();
    };
    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
      entry.stopListening = () => signal.removeEventListener("abort", onAbort);
    }
    sketchCadPending.set(requestId, entry);
    dispatchSketchCad(worker, gate, requestId, entry);
  });
}

/** Terminates the sketch CAD worker when no build is waiting so its OCCT WASM heap is freed. */
export function releaseIdleSketchCadWorker() {
  if (sketchCadPending.size > 0 || !sketchCadWorker) return false;
  sketchCadWorker.terminate();
  sketchCadGate?.dispose();
  sketchCadWorker = null;
  sketchCadGate = null;
  return true;
}

/** A stored body meshed again on the sketch worker (lib/cadMeshRelief.ts): its triangles in the body's own place, or null when the kernel could not. */
export async function remeshCadBrep(brep: string, deflection: CadModifierDeflection, capped: CadModifierDeflection) {
  const response = await requestSketchCad({ type: "remesh", brep, deflection, capped });
  return response.type === "built" ? response : null;
}

/**
 * What shapeFromCadMesh measures a rebuilt sketch body against: the body is built in the sketch's own coordinates, so
 * its middle is compared with where the body's sketch had its middle before (sketchBodyAnchor, the CAD frame), not with
 * where the body stands in the world. Compared with the world place, a body standing within a tenth of a millimetre
 * of where it was drawn had its new middle snapped to that place while the old one was not, and every sketch edit moved
 * it by half a facet's reach: a hook went 0.00024 mm off the plate it was aligned to, and a fillet along the joint then
 * treated it as a body of its own (#1954). Against the old middle, a body whose outline did not move keeps it exactly.
 */
export function sketchMeshReference(source: WorkplaneShape, existing?: WorkplaneShape | null): WorkplaneShape {
  if (!existing) return source;
  const anchor = sketchBodyAnchor(existing);
  return { ...source, x: anchor.x, z: anchor.z, elevation: existing.cadBrepFrame?.elevation ?? 0, rotation: 0, rotationX: 0, rotationZ: 0 };
}

/** The box round a sketch's points and its curves (16 steps a curve), for telling whether an edit changed its extent. */
function sketchOutlineExtent(profile: SketchProfile) {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  const take = (point: { x: number; z: number }) => {
    if (point.x < box.minX) box.minX = point.x;
    if (point.x > box.maxX) box.maxX = point.x;
    if (point.z < box.minZ) box.minZ = point.z;
    if (point.z > box.maxZ) box.maxZ = point.z;
  };
  profile.points.forEach(take);
  profile.segments.forEach((segment) => {
    const start = byId.get(segment.startId);
    const end = byId.get(segment.endId);
    if (!start || !end || (segment.kind ?? "line") === "line" || !start.handleOut || !end.handleIn) return;
    for (let index = 1; index < 16; index += 1) take(cubicPoint(start, start.handleOut, end.handleIn, end, index / 16));
  });
  return box;
}

/** A value written with its keys in order, so two settings alike compare alike whatever order their keys were set in. */
export function orderedJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(orderedJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${orderedJson((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/**
 * Along which axes a sketch body built from `profile` is still `existing` (see CadMeshSnap), so shapeFromCadMesh may
 * keep its size and place against the facets falling short (#1954, Jürgen Keller 25.10.2026) without swallowing an edit
 * (Antigravity round 31). A new body keeps only its foot and height. An edited one keeps an axis only where its outline reaches
 * exactly as far as before and nothing else that shapes it (line, key ring, set-in edge...) changed; the height only
 * when it is built as high as it stood. `whole`: a sweep, whose axes all hang on the whole sketch, keeps all or none.
 * A body that has no sketch of its own to compare keeps snapping as before.
 */
export function sketchRebuildSnap(profile: SketchProfile, existing: WorkplaneShape | null | undefined, height?: number, whole = false): CadMeshSnap {
  // A new extrusion stands on its foot as high as it is built (both true), but its width, depth and middle in the
  // stand-in frame (1 x 1 at 0) are nobody's: a 1.06 mm wide body was squeezed to 1, one drawn 0.06 off the middle
  // sat off its frame. A new sweep's stand-in height is a placeholder too.
  if (!existing) return whole ? SNAP_NONE : { x: false, y: true, z: false };
  const before = existing.sketchProfile;
  if (!before) return SNAP_ALL;
  const settings = (entry: SketchProfile) => orderedJson({ ...entry, points: undefined, segments: undefined, images: undefined });
  if (settings(before) !== settings(profile)) return SNAP_NONE;
  const solidBefore = solidSketchProfile(before);
  const solidNow = solidSketchProfile(profile);
  const was = sketchOutlineExtent(solidBefore.points.length ? solidBefore : before);
  const now = sketchOutlineExtent(solidNow.points.length ? solidNow : profile);
  const same = (a: number, b: number) => a === b || Math.abs(a - b) <= 1e-9;
  const x = same(was.minX, now.minX) && same(was.maxX, now.maxX);
  const z = same(was.minZ, now.minZ) && same(was.maxZ, now.maxZ);
  if (whole) return x && z && orderedJson(before.points) === orderedJson(profile.points) && orderedJson(before.segments) === orderedJson(profile.segments) ? SNAP_ALL : SNAP_NONE;
  const y = height === undefined || same(existing.height, height);
  return { x, y, z };
}

export async function cadShapeFromSketchProfile(profile: SketchProfile, height: number, existing?: WorkplaneShape | null, signal?: AbortSignal) {
  if (signal?.aborted) throw sketchAbortError();
  const safeHeight = Math.max(MIN_SHAPE_DIMENSION, height);
  // A silhouette leaves its holes out first, so its outer line runs round the outside only (#197).
  const buildProfile = profile.silhouette ? silhouetteSketchProfile(profile) : profile;
  // A cutting edge (#982) is chamfered onto whatever the stroke is built as, the kernel's own outline or the straight pieces.
  const topChamfer = strokeEdgeChamfer(builtSketchStroke(profile), safeHeight);
  const buildOnWorker = (build: SketchProfile, stroke?: SketchStroke, inset?: SketchInset) =>
    requestSketchCad({ type: "build", profile: cloneSketchProfile(build), height: safeHeight, ...(stroke ? { stroke } : {}), ...(inset ? { inset } : {}), ...(topChamfer > 0 ? { topChamfer } : {}) }, SKETCH_CAD_TIMEOUT_MS, signal);
  // An icon tag layer laid in flush (#215): the layer above lies in a pocket in its top, which the 2D kernel builds as a mesh.
  // Text on an icon tag's back (tagBack.ts) is cut, or filled, the same way.
  const flushed = profile.flush?.pocket || profile.back ? flushSketchSolid(await getManifoldRuntime(), profile, safeHeight) : null;
  if ((profile.flush?.pocket || profile.back) && !flushed) throw new Error(t("sketch.strokeEmpty"));
  let response: SketchCadBuildResponse | null = null;
  // A key ring hole (#391): the outline the sketch fills with its ear and its hole is worked out here and built as an area.
  const withKeyring = profile.keyring ? keyringSketchProfile(await getManifoldRuntime(), profile) : null;
  // With No holes and a "Wider" line, parts that touch once wider can close a pocket between
  // them; without holes means without those too, as for a text (#215). Only then is the outline
  // worked out here, as the polygon stroke with its outer rings only, and built as an area.
  const pocketsFilled = builtSketchStroke(profile)?.align === "grow" && profile.silhouette && !profile.inset ? filledGrowPockets(await getManifoldRuntime(), buildProfile) : null;
  // A face tool body given a stroke: the stroke runs along the outline set in, built as straight lines.
  const strokedInset = profile.stroke && profile.inset ? insetSketchProfile(await getManifoldRuntime(), buildProfile, profile.inset) : null;
  if (profile.stroke && profile.inset && !strokedInset) throw new Error(t("faceTool.empty"));
  if (flushed) {
    // Built below as a mesh, as a stepped cutting edge is.
  } else if (withKeyring) {
    response = await buildOnWorker(withKeyring);
  } else if (pocketsFilled) {
    response = await buildOnWorker(pocketsFilled);
  } else if (strokedInset && profile.stroke) {
    const stroked = strokedSketchProfile(await getManifoldRuntime(), { ...strokedInset, stroke: profile.stroke });
    if (!stroked) throw new Error(t("sketch.strokeEmpty"));
    response = await buildOnWorker(stroked);
  } else if (profile.stroke) {
    // The kernel moves the outlines of a stroked sketch itself, so its walls stay planes, arcs and
    // single curves (#154); where it cannot (open lines, bevelled corners ...), a stroked outline of
    // straight lines is worked out here and the usual extrusion builds that. The body keeps the drawn line.
    response = await buildOnWorker(buildProfile, profile.stroke);
    if (response.type === "error" && response.message === SKETCH_STROKE_UNSUPPORTED) {
      const stroked = strokedSketchProfile(await getManifoldRuntime(), buildProfile);
      if (!stroked) throw new Error(t("sketch.strokeEmpty"));
      response = await buildOnWorker(stroked);
    }
  } else if (profile.inset) {
    // The face tool's outline set in (cadSketchInset.ts): the kernel moves the lines and arcs
    // itself; where it cannot, the polygon inset of the outline is built as an area.
    response = await buildOnWorker(buildProfile, undefined, profile.inset);
    if (response.type === "error" && response.message === SKETCH_INSET_UNSUPPORTED) {
      const inset = insetSketchProfile(await getManifoldRuntime(), buildProfile, profile.inset);
      if (!inset) throw new Error(t("faceTool.empty"));
      response = await buildOnWorker(inset);
    }
  } else {
    response = await buildOnWorker(buildProfile);
  }
  // Where the kernel cannot chamfer the cutting edge (a logo's sharp points), the wall is built with the edge in fine steps,
  // from polygon offsets, as a mesh instead of an exact body (#982).
  let stepped: ReturnType<typeof steppedEdgeWall> = flushed;
  if (response?.type === "error" && response.message === SKETCH_EDGE_FAILED) {
    stepped = steppedEdgeWall(await getManifoldRuntime(), { ...buildProfile, stroke: profile.stroke }, safeHeight, topChamfer);
    if (!stepped) throw new Error(t("sketch.edgeFailed"));
  } else if (response?.type === "error") {
    throw new Error(response.message);
  }
  const source = canonicalizeShape({
    ...(existing ?? {
      id: createLocalId("sketch-extrusion"),
      name: "Sketch extrusion",
      kind: "mesh" as const,
      color: "#d41721",
      x: 0,
      z: 0,
      size: 1,
      width: 1,
      depth: 1,
      height: safeHeight,
      rotation: 0,
    }),
    sketchProfile: cloneSketchProfile(profile),
    sketchOperation: "extrude",
    edgeTreatments: undefined,
    edgeTreatmentHistory: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
  });
  if (stepped) {
    const mesh = shapeFromCadMesh(sketchMeshReference(source, existing), stepped.positions, new Float32Array(0), stepped.indices, "", undefined, sketchRebuildSnap(profile, existing, safeHeight));
    if (!mesh) throw new Error(t("sketch.edgeFailed"));
    return withExtrudeDeformsKept({ ...mesh, cadBrep: undefined, cadBrepFrame: undefined, cadMeshDeflection: undefined, sketchProfile: cloneSketchProfile(profile), sketchOperation: "extrude" as const, sketchPose: undefined }, existing);
  }
  if (!response || response.type === "error") throw new Error(response?.message ?? t("sketch.strokeEmpty"));
  const shape = shapeFromCadMesh(sketchMeshReference(source, existing), response.positions, response.normals, response.indices, response.brep, response.deflection ?? SKETCH_CAD_DEFLECTION, sketchRebuildSnap(profile, existing, safeHeight));
  if (!shape) throw new Error(t("sketch.solidEmpty"));
  // Built in the sketch's own coordinates, not baked where a body stands: no pose to keep.
  return withExtrudeDeformsKept({ ...shape, sketchProfile: cloneSketchProfile(profile), sketchOperation: "extrude" as const, sketchPose: undefined }, existing);
}

/**
 * A body built in straight layers (cadPrismStack.ts), exact, standing where its outlines lie; `volume` is what it holds, and
 * `deflection` how finely it is cut into facets.
 */
export async function cadShapeFromPrisms(prisms: SketchPrism[], volume: number, deflection: CadModifierDeflection): Promise<WorkplaneShape | null> {
  const height = Math.max(MIN_SHAPE_DIMENSION, ...prisms.filter(({ op }) => op === "add").map(({ to }) => to));
  const response = await requestSketchCad({ type: "build", profile: prisms[0].profile, height, prisms, volume, deflection });
  if (response.type === "error") throw new Error(response.message);
  const stand = canonicalizeShape({ id: createLocalId("prisms"), name: "Mesh", kind: "mesh" as const, color: "#d41721", x: 0, z: 0, size: 1, width: 1, depth: 1, height, rotation: 0 });
  return shapeFromCadMesh(stand, response.positions, response.normals, response.indices, response.brep, response.deflection ?? deflection, { x: false, y: false, z: false });
}

/** The offset body of a name tag with a cable channel (tagCableOffset.ts): its outline pulled up, the channel cut along it. No sketch to edit. */
export async function cadShapeFromCableTag(profile: SketchProfile, height: number, cable: { cut: CableCut; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }): Promise<WorkplaneShape | null> {
  const response = await requestSketchCad({ type: "build", profile: cloneSketchProfile(profile), height, cable });
  if (response.type === "error") throw new Error(response.message);
  const stand = canonicalizeShape({ id: createLocalId("cable-tag"), name: "Mesh", kind: "mesh" as const, color: "#d41721", x: 0, z: 0, size: 1, width: 1, depth: 1, height, rotation: 0 });
  return shapeFromCadMesh(stand, response.positions, response.normals, response.indices, response.brep, response.deflection ?? SKETCH_CAD_DEFLECTION, { x: false, y: false, z: false });
}

/**
 * A sketch body built again after its sketch was edited keeps its taper, twist and lean (Federico Garcia, Facebook,
 * 11.11.2026). They are settings on top of the extruded outline, not part of it: shapeFromCadMesh drops them because a
 * mesh it is given usually has them in it already, but a freshly extruded sketch never has. A taper is kept in
 * proportion: an outline drawn wider gets an end as much wider. Fillets and chamfers still go, their edges are new.
 */
export function withExtrudeDeformsKept(rebuilt: WorkplaneShape, existing?: WorkplaneShape | null): WorkplaneShape {
  if (!existing || (existing.sketchOperation && existing.sketchOperation !== "extrude")) return rebuilt;
  const widthScale = shapeWidth(rebuilt) / Math.max(MIN_SHAPE_DIMENSION, shapeWidth(existing));
  const depthScale = shapeDepth(rebuilt) / Math.max(MIN_SHAPE_DIMENSION, shapeDepth(existing));
  const scaled = (value: number | undefined, scale: number) => (typeof value === "number" && Number.isFinite(value) ? cleanModelDimension(value * scale) : undefined);
  const kept: Partial<WorkplaneShape> = {
    taperTopWidth: scaled(existing.taperTopWidth, widthScale),
    taperTopDepth: scaled(existing.taperTopDepth, depthScale),
    taperBottomWidth: scaled(existing.taperBottomWidth, widthScale),
    taperBottomDepth: scaled(existing.taperBottomDepth, depthScale),
    taperTopScale: existing.taperTopScale,
    taperBottomScale: existing.taperBottomScale,
    taperAngleWidth: existing.taperAngleWidth,
    taperAngleDepth: existing.taperAngleDepth,
    extrudeTwist: existing.extrudeTwist,
    extrudeTopOffsetX: existing.extrudeTopOffsetX,
    extrudeTopOffsetZ: existing.extrudeTopOffsetZ,
  };
  const present = Object.fromEntries(Object.entries(kept).filter(([, value]) => value !== undefined));
  return Object.keys(present).length ? canonicalizeShape({ ...rebuilt, ...withTaperAnglesKept(present, rebuilt, existing) }) : rebuilt;
}

const SWEEP_PROBLEM_MESSAGES: Record<SweepProblem, MessageKey> = {
  "no-profile": "sketch.sweepNoProfile",
  "no-path": "sketch.sweepNoPath",
  "many-paths": "sketch.sweepManyPaths",
  "end-size-closed": "sketch.sweepEndSizeClosed",
  "end-size-corner": "sketch.sweepEndSizeCorner",
};

/**
 * A sketch swept along its path (#400): the closed outlines are the cross-section, the construction
 * line the path. An exact CAD body like an extruded one, so Fillet, Chamfer and the STEP export work.
 * Throws with a sentence for what is missing or what the kernel cannot sweep.
 */
export async function cadShapeFromSketchSweep(profile: SketchProfile, existing?: WorkplaneShape | null, signal?: AbortSignal) {
  if (signal?.aborted) throw sketchAbortError();
  const planned = sweepPlan(profile);
  if ("problem" in planned) {
    throw new Error(
      planned.problem === "many-paths"
        ? tPlural(planned.pathCount ?? 2, "sketch.sweepManyPaths", "sketch.sweepManyPaths")
        : t(SWEEP_PROBLEM_MESSAGES[planned.problem]),
    );
  }
  const response = await requestSketchCad({ type: "build", profile: cloneSketchProfile(profile), height: MIN_SHAPE_DIMENSION, sweep: true }, SKETCH_SWEEP_TIMEOUT_MS, signal);
  if (response.type === "error") throw new Error(isProgramLoadErrorMessage(response.message) ? response.message : t("sketch.sweepFailed"));
  const source = canonicalizeShape({
    ...(existing ?? {
      id: createLocalId("sketch-sweep"),
      name: "Sketch sweep",
      kind: "mesh" as const,
      color: "#3d8fb5",
      x: 0,
      z: 0,
      size: 1,
      width: 1,
      depth: 1,
      height: MIN_SHAPE_DIMENSION,
      rotation: 0,
    }),
    sketchProfile: cloneSketchProfile(profile),
    sketchOperation: "sweep",
    edgeTreatments: undefined,
    edgeTreatmentHistory: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
  });
  const shape = shapeFromCadMesh(sketchMeshReference(source, existing), response.positions, response.normals, response.indices, response.brep, response.deflection ?? SKETCH_CAD_DEFLECTION, sketchRebuildSnap(profile, existing, undefined, true));
  if (!shape) throw new Error(t("sketch.sweepFailed"));
  return { ...shape, sketchProfile: cloneSketchProfile(profile), sketchOperation: "sweep" as const, sketchPose: undefined };
}

/**
 * A loft through the outlines of sketches, lowest first, each placed where its body stands: an exact CAD body
 * standing in the world, so its middle and bottom are where the loft is. A sketch built as a line goes as that line,
 * which the kernel widens itself so its corners stay arcs; where it cannot, `filled` gives the line's area as straight
 * pieces instead. Throws with a sentence for what does not fit.
 */
export async function cadShapeFromSketchLoft(sections: ReadonlyArray<SketchLoftSection & { filled: SketchProfile }>, smooth = false) {
  const section = ({ profile, stroke, place }: SketchLoftSection): SketchLoftSection => ({ profile: cloneSketchProfile(profile), ...(stroke ? { stroke } : {}), place });
  // Through many sketches the kernel works for longer than a single sketch takes.
  const build = (parts: readonly SketchLoftSection[]) =>
    requestSketchCad({ type: "build", profile: cloneSketchProfile(parts[0].profile), height: MIN_SHAPE_DIMENSION, loft: { sections: parts.map(section), smooth } }, parts.length > 2 ? SKETCH_SWEEP_TIMEOUT_MS : SKETCH_CAD_TIMEOUT_MS);
  let response = await build(sections);
  if (response.type === "error" && response.message === SKETCH_LOFT_STROKE_UNSUPPORTED) {
    response = await build(sections.map(({ filled, place }) => ({ profile: filled, place })));
  }
  if (response.type === "error") {
    throw new Error(response.message === SKETCH_LOFT_OUTLINES
      ? t("status.loftOneOutline")
      : response.message === SKETCH_LOFT_HOLES
        ? t("status.loftHoles")
        : response.message === SKETCH_LOFT_FAILED ? t("status.loftFailed") : response.message);
  }
  const source = canonicalizeShape({
    id: createLocalId("sketch-loft"),
    name: "Loft",
    kind: "mesh",
    color: "#d41721",
    x: 0,
    z: 0,
    size: 1,
    width: 1,
    depth: 1,
    height: 1,
    rotation: 0,
  });
  // A new body: nothing of the stand-in frame is its own to keep (round 31).
  const shape = shapeFromCadMesh(source, response.positions, response.normals, response.indices, response.brep, response.deflection ?? SKETCH_CAD_DEFLECTION, SNAP_NONE);
  if (!shape) throw new Error(t("status.loftFailed"));
  return shape;
}

/**
 * A revolved sketch as an exact CAD body, like an extruded one: the profile is turned about the
 * axis by OpenCascade, so Hollow, Fillet and Chamfer work on it and it has a few hundred
 * triangles, not tens of thousands (#167). Null when the profile cannot be built that way (it
 * crosses the axis) or the kernel refuses; the mesh revolve takes over then.
 */
/**
 * What a revolve turns: the sketch as drawn, or, with a stroke, the band the line makes - an open
 * line of a width turns into a thin wall, as a vase is drawn in Tinkercad (#347). The band is
 * cut off at the axis. The body keeps the drawn line, as an extruded stroke does.
 */
export function revolveBuildProfile(runtime: ManifoldToplevel, profile: SketchProfile): SketchProfile {
  if (!profile.stroke) return profile;
  const stroked = strokedSketchProfile(runtime, profile, { clipToRevolveSide: true });
  if (!stroked) throw new Error(t("sketch.strokeEmpty"));
  return stroked;
}

async function cadShapeFromSketchRevolve(
  profile: SketchProfile,
  settings: SketchRevolveSettings,
  existing?: WorkplaneShape | null,
  drawn: SketchProfile = profile,
  signal?: AbortSignal,
): Promise<WorkplaneShape | null> {
  if (signal?.aborted) throw sketchAbortError();
  // A helix has no exact body yet; the mesh revolve winds it.
  if (!revolveProfileFitsAxis(profile) || settings.pitch) return null;
  try {
    const response = await requestSketchCad({
      type: "build",
      profile: cloneSketchProfile(profile),
      height: MIN_SHAPE_DIMENSION,
      revolve: { startAngle: settings.startAngle, sweepAngle: settings.sweepAngle, ...(settings.smoothness ? { smoothness: settings.smoothness } : {}) },
    }, SKETCH_CAD_TIMEOUT_MS, signal);
    if (response.type === "error") return null;
    const source = canonicalizeShape({
      id: existing?.id ?? createLocalId("sketch-revolve"),
      name: existing?.name ?? "Sketch revolve",
      kind: "mesh",
      color: existing?.color ?? "#78b96b",
      hole: existing?.hole,
      x: 0,
      z: 0,
      elevation: 0,
      size: 1,
      width: 1,
      depth: 1,
      height: MIN_SHAPE_DIMENSION,
      rotation: 0,
      sketchProfile: cloneSketchProfile(drawn),
      sketchOperation: "revolve",
      sketchRevolve: settings,
      locked: existing?.locked ?? false,
      hidden: existing?.hidden ?? false,
    } satisfies WorkplaneShape);
    // Nothing of the stand-in frame is the revolve's own to keep (round 31).
    const shape = shapeFromCadMesh(source, response.positions, response.normals, response.indices, response.brep, response.deflection ?? SKETCH_CAD_DEFLECTION, SNAP_NONE);
    if (!shape) return null;
    // Like the mesh revolve: the body stands at the origin (or where the edited one stood); the
    // exact body keeps its own frame, so it follows the move.
    const revolved = canonicalizeShape({
      ...shape,
      x: existing?.x ?? 0,
      z: existing?.z ?? 0,
      elevation: existing?.elevation ?? 0,
      rotation: existing?.rotation ?? 0,
      rotationX: existing?.rotationX ?? 0,
      rotationZ: existing?.rotationZ ?? 0,
      mirrorX: existing?.mirrorX,
      mirrorY: existing?.mirrorY,
      mirrorZ: existing?.mirrorZ,
      ...(existing?.formulas ? { formulas: existing.formulas } : {}),
      sketchProfile: cloneSketchProfile(drawn),
      sketchOperation: "revolve",
      sketchRevolve: settings,
      sketchPose: undefined,
    });
    return existing ? canonicalizeShape(carryShapePivot(existing, carryPreservedShapeMetadata(existing, revolved))) : revolved;
  } catch (error) {
    if (signal?.aborted || (error instanceof Error && error.name === "AbortError")) throw error;
    return null;
  }
}

export async function shapeFromRevolvedSketchProfile(
  profile: SketchProfile,
  settings: Partial<SketchRevolveSettings>,
  existing?: WorkplaneShape | null,
  signal?: AbortSignal,
) {
  if (signal?.aborted) throw sketchAbortError();
  const runtime = await getManifoldRuntime();
  if (signal?.aborted) throw sketchAbortError();
  const buildProfile = revolveBuildProfile(runtime, profile);
  const exact = await cadShapeFromSketchRevolve(buildProfile, normalizeSketchRevolveSettings(settings), existing, profile, signal);
  if (exact) return exact;
  if (signal?.aborted) throw sketchAbortError();
  const normalizedSettings = normalizeSketchRevolveSettings(settings);
  const mesh = buildSketchRevolveMesh(runtime, buildProfile, normalizedSettings);
  const revolved = canonicalizeShape({
    id: existing?.id ?? createLocalId("sketch-revolve"),
    name: existing?.name ?? "Sketch revolve",
    kind: "mesh",
    color: existing?.color ?? "#78b96b",
    hole: existing?.hole,
    x: existing?.x ?? 0,
    z: existing?.z ?? 0,
    elevation: existing?.elevation ?? 0,
    size: Math.max(mesh.width, mesh.depth),
    width: mesh.width,
    depth: mesh.depth,
    height: mesh.height,
    rotation: existing?.rotation ?? 0,
    rotationX: existing?.rotationX ?? 0,
    rotationZ: existing?.rotationZ ?? 0,
    mirrorX: existing?.mirrorX,
    mirrorY: existing?.mirrorY,
    mirrorZ: existing?.mirrorZ,
    importedMesh: {
      positions: mesh.positions,
      baseWidth: mesh.width,
      baseDepth: mesh.depth,
      baseHeight: mesh.height,
      triangleCount: mesh.triangleCount,
      sourceFormat: "json",
    },
    sketchProfile: cloneSketchProfile(profile),
    sketchOperation: "revolve",
    sketchRevolve: normalizedSettings,
    locked: existing?.locked ?? false,
    hidden: existing?.hidden ?? false,
    ...(existing?.formulas ? { formulas: existing.formulas } : {}),
  } satisfies WorkplaneShape);
  return existing ? canonicalizeShape(carryShapePivot(existing, carryPreservedShapeMetadata(existing, revolved))) : revolved;
}

/**
 * Along which of the body's own axes shapeFromCadMesh may take the size and place `source` had (see there): x for its
 * width and middle along x, z for its depth and middle along z, y for its height and bottom.
 */
export type CadMeshSnap = { x: boolean; y: boolean; z: boolean };
const SNAP_ALL: CadMeshSnap = { x: true, y: true, z: true };
const SNAP_NONE: CadMeshSnap = { x: false, y: false, z: false };

export function shapeFromCadMesh(
  source: WorkplaneShape,
  positions: Float32Array,
  normals: Float32Array,
  indices: Uint32Array,
  brep: string,
  deflection?: CadModifierDeflection,
  snap: CadMeshSnap = SNAP_ALL,
): WorkplaneShape | null {
  if (positions.length < 9 || indices.length < 3) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < positions.length; index += 3) {
    minX = Math.min(minX, positions[index]);
    minY = Math.min(minY, positions[index + 1]);
    minZ = Math.min(minZ, positions[index + 2]);
    maxX = Math.max(maxX, positions[index]);
    maxY = Math.max(maxY, positions[index + 1]);
    maxZ = Math.max(maxZ, positions[index + 2]);
  }
  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) return null;
  const meshCenterX = (minX + maxX) / 2;
  const meshCenterZ = (minZ + maxZ) / 2;
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, maxX - minX);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, maxY - minY);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, maxZ - minZ);
  // The kernel's mesh is the exact body cut into facets, so a round side measures a few hundredths short of the body:
  // a 38.7 mm cylinder hollowed showed 38.69, and typing 38.7 again stretched the body before it into an ellipse that
  // drifted further with every try (Jürgen Keller, 25.10.2026). A size or place within the facets' reach of what the
  // body had before is the body's own, so it keeps it; the mesh is stretched by that hair to meet the true surface.
  const near = Math.min(0.1, Math.max(0.02, 2 * (deflection?.linear ?? source.cadMeshDeflection?.linear ?? 0)));
  const unturned = !source.rotation && !source.rotationX && !source.rotationZ;
  // Only along an axis where the body is the one it was (round 31): a new sketch body has no size of its own yet, and
  // an outline edited by a few hundredths is meant to be that much larger.
  const exact = (measured: number, before: number | undefined, along: boolean) => (
    along && unturned && typeof before === "number" && Number.isFinite(before) && Math.abs(measured - before) <= near ? before : measured
  );
  const centerX = exact(meshCenterX, source.x, snap.x);
  const centerZ = exact(meshCenterZ, source.z, snap.z);
  const bottom = exact(minY, source.elevation ?? 0, snap.y);
  const flattenedPositions: number[] = [];
  const flattenedNormals: number[] = [];
  for (let index = 0; index < indices.length; index += 1) {
    const vertex = indices[index] * 3;
    flattenedPositions.push(positions[vertex] - centerX, positions[vertex + 1] - bottom, positions[vertex + 2] - centerZ);
    if (normals.length >= vertex + 3) flattenedNormals.push(normals[vertex], normals[vertex + 1], normals[vertex + 2]);
  }
  const width = cleanModelDimension(exact(rawWidth, shapeWidth(source), snap.x));
  const height = cleanModelDimension(exact(rawHeight, source.height, snap.y));
  const depth = cleanModelDimension(exact(rawDepth, shapeDepth(source), snap.z));
  return canonicalizeShape({
    ...source,
    kind: "mesh",
    x: cleanNearZero(centerX, 0.0005),
    z: cleanNearZero(centerZ, 0.0005),
    elevation: cleanNearZero(bottom, 0.0005),
    width,
    depth,
    height,
    size: Math.max(width, depth),
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    mirrorX: undefined,
    mirrorY: undefined,
    mirrorZ: undefined,
    radius: undefined,
    // The CAD result is already generated from the final tapered surface. Do
    // not carry the parametric taper fields onto this baked mesh or the viewport
    // and subsequent mesh exports will apply the deformation a second time.
    taperTopWidth: undefined,
    taperTopDepth: undefined,
    taperBottomWidth: undefined,
    taperBottomDepth: undefined,
    taperTopScale: undefined,
    taperBottomScale: undefined,
    // Twist and lean are in the mesh as well, so they go the way the taper does.
    extrudeTwist: undefined,
    extrudeTopOffsetX: undefined,
    extrudeTopOffsetZ: undefined,
    // So is a slope along.
    slopeEnd: undefined,
    slopeSide: undefined,
    slopeCurve: undefined,
    slopeFrom: undefined,
    sideDrop: undefined,
    sideCurve: undefined,
    narrowEnd: undefined,
    narrowSide: undefined,
    narrowCurve: undefined,
    narrowStart: undefined,
    narrowBoth: undefined,
    importedMesh: {
      positions: flattenedPositions,
      normals: flattenedNormals.length === flattenedPositions.length ? flattenedNormals : undefined,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: Math.floor(indices.length / 3),
      sourceFormat: "json",
    },
    imagePlate: undefined,
    // A mesh is no texture mask (offersSurfaceTextureMask): the flag would stay on it unseen (Antigravity round 35).
    surfaceTextureMask: undefined,
    keepShapeZone: undefined,
    cadBrep: brep,
    cadMeshDeflection: deflection ?? source.cadMeshDeflection,
    cadBrepFrame: {
      x: cleanNearZero(centerX, 0.0005),
      z: cleanNearZero(centerZ, 0.0005),
      elevation: cleanNearZero(bottom, 0.0005),
      width,
      depth,
      height,
    },
    cadPrimitiveFrame: undefined,
    energyChainPart: undefined,
    // The turn and place are baked in now: a sketch body keeps where its sketch lay, for Edit sketch (#1006).
    sketchPose: bakedSketchPose(source),
  });
}

/** A group's triangles part by part, by the range of vertices each visible part takes in the group's mesh; null for a single body or a mesh that does not add up. */function groupPartFaces(shape: WorkplaneShape, mesh: ReturnType<typeof meshForShape>): number[][][] | null {
  const children = (shape.groupedShapes ?? []).filter((entry) => !entry.hidden);
  if (children.length < 2) return null;
  const ends: number[] = [];
  let end = 0;
  for (const child of children) {
    try {
      end += meshForShape(child).vertices.length;
    } catch {
      return null;
    }
    ends.push(end);
  }
  if (end !== mesh.vertices.length) return null;
  const parts: number[][][] = children.map(() => []);
  mesh.faces.forEach((face) => {
    const part = ends.findIndex((partEnd) => face[0] < partEnd);
    if (part >= 0) parts[part].push(face);
  });
  return parts.filter((faces) => faces.length > 0);
}

/**
 * A body as the sketch shows it on a workplane. With `seen` (a workplane on a face) the sketch shows each part as it is seen
 * from the plane, not only the face on it (#778): a plane set on a facet of a round body stands a little askew, and the face
 * "on the plane" was then a thin strip of one end, with the parts behind it left out.
 *
 * `mirrorAbout`: the sketch of a mirrored body is shown as it was drawn, not mirrored, so the bodies around it are mirrored
 * to match, about the place of the body's middle in the sketch's own coordinates (#896).
 */
export type SketchMirrorAbout = { x?: number; z?: number };

export function sketchReferenceShapeOnWorkplane(shape: WorkplaneShape, workplane: PlacementWorkplane, seen = false, mirrorAbout?: SketchMirrorAbout): WorkplaneShape {
  const mesh = meshForShape(shape);
  const projectedVertices = mesh.vertices.map(([x, y, z]) => {
    const local = placementWorkplaneCoordinates(workplane, { x, y, z });
    return {
      x: mirrorAbout?.x !== undefined ? 2 * mirrorAbout.x - local.x : local.x,
      y: -local.y,
      z: mirrorAbout?.z !== undefined ? 2 * mirrorAbout.z - local.z : local.z,
    };
  });
  // One mirror turns the triangles inside out; two do not.
  const reversed = (mirrorAbout?.x !== undefined) !== (mirrorAbout?.z !== undefined);
  // A loop, not Math.min(...list): a large imported mesh has more points than a call takes
  // arguments, and the spread overflowed the stack when the design was opened (#190).
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (const vertex of projectedVertices) {
    if (vertex.x < minX) minX = vertex.x;
    if (vertex.x > maxX) maxX = vertex.x;
    if (vertex.y < minY) minY = vertex.y;
    if (vertex.y > maxY) maxY = vertex.y;
    if (vertex.z < minZ) minZ = vertex.z;
    if (vertex.z > maxZ) maxZ = vertex.z;
  }
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const triangle = ([a, b, c]: number[]) => (reversed ? [a, c, b] : [a, b, c]).flatMap((index) => {
    const vertex = projectedVertices[index];
    return [vertex.x - centerX, vertex.y - centerY, vertex.z - centerZ];
  });
  // A group keeps its parts apart, part after part, so that the sketch shows the outline of each (#778). The mesh holds the
  // visible parts one after the other.
  const parts = seen ? groupPartFaces(shape, mesh) ?? [mesh.faces] : null;
  const positions = (parts ?? [mesh.faces]).flatMap((faces) => faces.flatMap(triangle));
  const width = Math.max(0.01, maxX - minX);
  const depth = Math.max(0.01, maxZ - minZ);
  const height = Math.max(0.01, maxY - minY);

  return canonicalizeShape({
    ...shape,
    kind: "mesh",
    x: centerX,
    z: centerZ,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    mirrorX: undefined,
    mirrorY: undefined,
    mirrorZ: undefined,
    importedMesh: {
      positions,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: mesh.faces.length,
      partTriangleCounts: parts?.map((faces) => faces.length),
      sourceFormat: "json",
    },
    groupedShapes: undefined,
    edgeTreatments: undefined,
    edgeTreatmentHistory: undefined,
    cadDisplayEdges: undefined,
    cadBrep: undefined,
    cadBrepFrame: undefined,
    cadPrimitiveFrame: undefined,
  });
}

/** A picture of the 3D editor as a sketch on some workplane shows it: `width` x `depth` mm about 0,0, laid in place by an SVG transform. */
export type SketchReferencePicture = { transform: string; width: number; depth: number };

/** A picture turned less than this from the sketch plane is shown (cosine of 1 degree); it is drawn as seen from the plane, so it stays true. */
const PICTURE_FACES_SKETCH_COSINE = Math.cos(Math.PI / 180);

/**
 * How a reference image (#680) lies in a sketch on a workplane that is not simply the plate under it (Discussion #2993): a
 * photo of a house stood upright shows in a sketch on the wall. Its three corners go the way its body goes, through its
 * placement and onto the plane, so its turn and mirroring come along. Null when the sketch does not look at the picture: it
 * stands at an angle to the plane, edge-on, or with its back to the viewer. Then its outline is shown.
 *
 * The viewer's side comes from the plane's axes, not from its normal: the side view of a revolve has its normal pointing
 * away (REVOLVE_REFERENCE_WORKPLANE). It is told before `mirrorAbout`, which only flips the drawing.
 */
export function sketchReferencePictureOnWorkplane(shape: WorkplaneShape, workplane: PlacementWorkplane, mirrorAbout?: SketchMirrorAbout | null): SketchReferencePicture | null {
  if (!shape.imagePlate?.dataUrl || shape.kind !== "box" || shape.importedMesh) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (!(width > 0) || !(depth > 0)) return null;
  const { place } = shapePlacementOf(shape);
  const placed = (x: number, y: number, z: number) => {
    const [worldX, worldY, worldZ] = place([x, y, z]);
    return placementWorkplaneCoordinates(workplane, { x: worldX, y: worldY, z: worldZ });
  };
  const middle = placed(0, shape.height, 0);
  const under = placed(0, shape.height - 1, 0);
  const { xAxis, zAxis, normal } = workplane;
  const normalToViewer = (zAxis.y * xAxis.z - zAxis.z * xAxis.y) * normal.x
    + (zAxis.z * xAxis.x - zAxis.x * xAxis.z) * normal.y
    + (zAxis.x * xAxis.y - zAxis.y * xAxis.x) * normal.z;
  if ((middle.y - under.y) * Math.sign(normalToViewer) < PICTURE_FACES_SKETCH_COSINE) return null;
  const drawn = (local: { x: number; z: number }) => ({
    x: mirrorAbout?.x !== undefined ? 2 * mirrorAbout.x - local.x : local.x,
    z: mirrorAbout?.z !== undefined ? 2 * mirrorAbout.z - local.z : local.z,
  });
  const origin = drawn(middle);
  const across = drawn(placed(1, shape.height, 0));
  const down = drawn(placed(0, shape.height, 1));
  const matrix = [across.x - origin.x, across.z - origin.z, down.x - origin.x, down.z - origin.z, origin.x, origin.z];
  return { transform: `matrix(${matrix.map((value) => Number(value.toFixed(9)) || 0).join(" ")})`, width, depth };
}

export function defaultMcpSketchProfile(width: number, depth: number): SketchProfile {
  const halfWidth = Math.max(0.01, width) / 2;
  const halfDepth = Math.max(0.01, depth) / 2;
  const pointIds = ["mcp-sketch-a", "mcp-sketch-b", "mcp-sketch-c", "mcp-sketch-d"].map((prefix) => createLocalId(prefix));
  return {
    points: [
      { id: pointIds[0], x: -halfWidth, z: -halfDepth, mode: "corner" },
      { id: pointIds[1], x: halfWidth, z: -halfDepth, mode: "corner" },
      { id: pointIds[2], x: halfWidth, z: halfDepth, mode: "corner" },
      { id: pointIds[3], x: -halfWidth, z: halfDepth, mode: "corner" },
    ],
    segments: [
      { id: createLocalId("mcp-sketch-segment"), startId: pointIds[0], endId: pointIds[1], kind: "line" },
      { id: createLocalId("mcp-sketch-segment"), startId: pointIds[1], endId: pointIds[2], kind: "line" },
      { id: createLocalId("mcp-sketch-segment"), startId: pointIds[2], endId: pointIds[3], kind: "line" },
      { id: createLocalId("mcp-sketch-segment"), startId: pointIds[3], endId: pointIds[0], kind: "line" },
    ],
    images: [],
  };
}

/** The kind of body a sketch body was made as; bodies from before `sketchOperation` was kept tell it by their revolve settings. */
export function sketchBodyOperation(shape: WorkplaneShape): SketchOperation {
  return shape.sketchOperation ?? (shape.sketchRevolve ? "revolve" : "extrude");
}

/**
 * An outline moved left until its rightmost point lies on a revolve's axis, x = 0 (#655): an imported SVG
 * is centred on itself, so the half cross-section of a vase would reach across the axis. Pictures and a
 * key ring hole move with it; an outline already left of the axis stays where it is.
 */
export function sketchProfileLeftOfAxis(profile: SketchProfile): SketchProfile {
  if (!profile.points.length) return profile;
  // How far the outline reaches right: without construction lines, which stand anywhere (#229), and with its curves, which
  // may bulge past their ends (Antigravity, round 34). A construction line 10 mm to the right moved a solid profile 10 mm off
  // the axis and made a ring of it. sketchOutlineExtent loops, no Math.max(...list) (round 31).
  const shift = sketchOutlineExtent(solidSketchProfile(profile)).maxX;
  if (!(shift > 1e-6)) return profile;
  const move = (point: { x: number; z: number }) => ({ x: point.x - shift, z: point.z });
  return {
    ...profile,
    points: profile.points.map((point) => ({
      ...point,
      x: point.x - shift,
      ...(point.handleIn ? { handleIn: move(point.handleIn) } : {}),
      ...(point.handleOut ? { handleOut: move(point.handleOut) } : {}),
    })),
    images: (profile.images ?? []).map((image) => ({ ...image, x: image.x - shift })),
    ...(profile.keyring ? { keyring: { ...profile.keyring, x: profile.keyring.x - shift } } : {}),
  };
}

/**
 * Where a sketch body made again as another operation stands (sketchBodyAsOperation). An extrusion, a sweep and a
 * revolve all stand on the same frame: the body's own up axis is the extrusion's direction or the revolve's axis, its
 * own X the sketch's X, and the sketch's workplane is the body's foot (Edit sketch opens a revolve there too; a revolve
 * drawn on a tilted workplane is turned by that workplane as an extrusion is). Its front view is only how the sketch is
 * shown while it is drawn. So the body keeps its whole turn - a sketch on a side wall stays on that wall - and the middle
 * of its foot stays where it was at the new height (Antigravity round 27). An upright body stands as before: x, z and
 * the foot's height kept, turned about the vertical as it was.
 */
export function switchedSketchBodyPlace(existing: WorkplaneShape, _operation: SketchOperation, height: number) {
  return {
    ...placeKeepingBase(existing, height),
    rotation: existing.rotation,
    rotationX: existing.rotationX ?? 0,
    rotationZ: existing.rotationZ ?? 0,
  };
}

/**
 * A sketch body made again from its outline as another kind of body (#655): an imported SVG comes in
 * extruded, revolved it gives a vase. The new body takes the old one's place, name and colour and stands
 * where it stood, turned as it was, the middle of its foot where it was (switchedSketchBodyPlace). A revolve
 * takes the outline left of its axis; an extrusion made from another kind is 10 mm high, as a new sketch
 * is, unless `extrudeHeight` says otherwise. Edge treatments go, as when a sketch is edited.
 */
export async function sketchBodyAsOperation(
  existing: WorkplaneShape,
  profile: SketchProfile,
  operation: SketchOperation,
  revolveSettings: Partial<SketchRevolveSettings> = existing.sketchRevolve ?? {},
  extrudeHeight = 10,
  signal?: AbortSignal,
) {
  if (signal?.aborted) throw sketchAbortError();
  const built = operation === "revolve"
    ? await shapeFromRevolvedSketchProfile(sketchProfileLeftOfAxis(profile), revolveSettings, null, signal)
    : operation === "sweep"
      ? await cadShapeFromSketchSweep(profile, null, signal)
      : await cadShapeFromSketchProfile(profile, extrudeHeight, null, signal);
  if (!built) return null;
  // Under the same id the body keeps its folder, look and links too (carryPreservedShapeMetadata): without its
  // folder the object list took the switch for taking it out of the folder (Antigravity round 35).
  return canonicalizeShape(carryShapePivot(existing, carryPreservedShapeMetadata(existing, {
    ...built,
    id: existing.id,
    name: existing.name,
    color: existing.color,
    hole: existing.hole,
    ...switchedSketchBodyPlace(existing, operation, built.height),
    mirrorX: existing.mirrorX,
    mirrorY: existing.mirrorY,
    mirrorZ: existing.mirrorZ,
    locked: existing.locked,
    hidden: existing.hidden,
    pinnedSizes: existing.pinnedSizes,
    pinnedSelections: existing.pinnedSelections,
    ...(existing.formulas ? { formulas: existing.formulas } : {}),
  })));
}
