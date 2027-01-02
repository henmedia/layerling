import { asPageTask, kernelBroke, manifoldFaults, measuredForView, standInsMade } from "@/lib/manifoldHandle";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import type { StretchOptions } from "@/lib/stretchPattern";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";
import { splitBoltForShape, type BoltSplitOptions, type BoltSplitShapeResult } from "@/lib/boltSplit";
import { buildsDiffer, BUILD_ID, isBuildMessage, reportWorkerBuild } from "@/lib/buildStamp";
import { checkClearance, type ClearanceOptions, type ClearanceResult } from "@/lib/clearanceCheck";
import { buildBlendShapeFromSelection, buildGroupedShapeFromSelection, type BlendBuildOptions, type HullBuildResult, exportSolidVolume, faceReadJoins, faceReadPositions, previewSplitConnectors, splitShapeIfCrossed, splitShapesByPlane, type ExportSolidVolume, type RebuildStretchedGroup, type GroupBuildResult, type SplitConnectorPreview, type SplitShapesOutcome } from "@/lib/editorBooleans";
import { analyzeCutGroupLoosePieces, buildLoosePieceHoleShapes, punchPlanWithFilledLooseForGroup, verifyCutLooseCandidate, type BuiltLoosePieceHoles, type CutLooseSummary, type VerifyCutLooseCandidateInput } from "@/lib/cutLoosePieces";
import type { PunchPlan } from "@/lib/punchTool";
import type { SectionPlaneAxis } from "@/lib/sectionView";
import { packValue, packedTransfer, unpackValue } from "@/lib/geometryTransfer";
import { fitPiece, type FitPair, type FitPieceResult } from "@/lib/fitPiece";
import type { AdapterResult } from "@/lib/adapterBody";
import type { AdapterOptions } from "@/lib/adapterOptions";
import { jigsawOutline, jigsawShapes, type JigsawOptions, type JigsawOutline, type JigsawOutlineResult, type JigsawShapesResult } from "@/lib/jigsawPuzzle";
import { articulateShapes, type FlexiLengthWorkspace, type FlexiOptions, type FlexiShapesResult } from "@/lib/flexiJoints";
import { lidForShapes, lidRoomsForShapes, lidTopForShapes, type LidOptions, type LidShapeResult } from "@/lib/lidTool";
import { normalizeLightLettersSettings, type LightLettersSettings, type LightOutline } from "@/lib/lightLetters";
import { extractLightTextLines, lightLettersPlan, type LightLayer, type LightLettersPlan } from "@/lib/lightLettersPlan";
import { lightStackMesh, type LightStack } from "@/lib/lightLettersStack";
import { analyseMoldForShapes, moldForShapes, type MoldAnalysisResult, type MoldOptions, type MoldShapeResult } from "@/lib/moldTool";
import { checkPrint, type PrintCheckOptions, type PrintCheckResult } from "@/lib/printCheck";
import { overhangFigures, type OverhangFigures } from "@/lib/overhangFigures";
import { checkLayers, type LayerCheckOptions, type LayerCheckResult } from "@/lib/layerCheck";
import { partColorFaces, type PartColorFaces, type PartColorInput } from "@/lib/partColorFaces";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { resultMeshes, type GeometryTask, type GeometryWorkerRequest, type GeometryWorkerResponse } from "@/lib/geometryWorkerTypes";
import { gridfinityHasLabelText } from "@/lib/gridfinityGeometry";
import { wheelSettings } from "@/lib/modelWheel";
import { rememberPreparedDisplay } from "@/lib/importedMeshDisplay";
import { getLanguage, t } from "@/lib/i18n";
import { loadRepairing, reportIfProgramLoadError, reportProgramFileMissing } from "@/lib/programFileRepair";
import type { HeightColourPlan } from "@/lib/threemfImport";
import type { ColorSplitShapesResult } from "@/lib/colorSplitShapes";
import type { MeshExportFile, MeshExportFormat, MeshExportOptions } from "@/lib/meshExportFile";
import type { ModelSplitPlane } from "@/lib/modelSplit";
import type { SplitConnectorOptions } from "@/lib/splitConnectors";
import { meshHollowPositions, type MeshHollowHow, type MeshHollowResult } from "@/lib/meshHollow";
import { meshOffsetPositions, type MeshOffsetResult } from "@/lib/meshOffset";
import { buildSectionMeshes, packSectionMeshes, unpackSectionMeshes, type PackedSectionMeshes, type SectionMeshesResult } from "@/lib/sectionMeshes";
import type { SectionShellResult } from "@/lib/sectionShell";
import { openWallPositions, packOpenWallMesh, type OpenWallResult, type ShellOpenWall } from "@/lib/shellOpenWall";
import type { SimplifiedMesh, SimplifyOptions } from "@/lib/meshSimplify";
import type { ObjImportResult } from "@/lib/objImport";
import type { MeshPlacement, StlReadOptions } from "@/lib/stlImport";
import type { StepFileImport } from "@/lib/stepFileImport";
import type { StepExportResult } from "@/lib/stepExport";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import type { SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { looseBricks, type LooseBricks } from "@/lib/surfaceTextureLooseBricks";
import { ruinedBricks, type RuinBrick, type RuinResult, type RuinSettings } from "@/lib/brickRuin";
import { ensureVasePatternMaps, valueNeedsVasePatternMaps, vasePatternMapsReady } from "@/lib/vasePatternMaps";
import type { ShellEdges, ShellSide, WorkplaneShape } from "@/types/layerling";

/**
 * Grouping, cutting and splitting in workers/geometry.worker.ts, so the editor does not freeze
 * for the seconds a big cut takes (measured in docs/PERFORMANCE_MAIN_THREAD.md). The answer is the
 * one the page would have worked out itself: the same functions run there, and the shapes cross
 * as Float64Arrays (lib/geometryTransfer.ts).
 *
 * Whenever the worker cannot help, the work runs on the page as before: no Worker in this
 * browser, a worker file that will not load (an old offline copy), one from another build, or a
 * worker that dies on the way. Text stays on the page as well, its fonts live there.
 */

/** A worker that has not said hello by then is not coming. */
const GEOMETRY_WORKER_START_TIMEOUT_MS = 15_000;
/** Far longer than any cut the measurement took (4 s for a 300,000-triangle split); past it the worker is stuck. */
export const GEOMETRY_WORKER_TIMEOUT_MS = 180_000;
/** After this many crashes in one visit the page stops trying. */
const GEOMETRY_WORKER_MAX_CRASHES = 2;

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  fallback: () => Promise<unknown>;
  timer: ReturnType<typeof setTimeout>;
  sharedLists: unknown[][];
  /** Not shown as "calculating": the warm-up. */
  quiet: boolean;
  task: GeometryTask;
  /** Told how far the task got, when it says so. */
  progress?: (fraction: number) => void;
  /**
   * Stops listening to the caller's signal. The editor hands one signal to every task of a visit, so a listener
   * left on it kept each finished task's arguments - the meshes it worked on - until the editor closed.
   */
  stopListening?: () => void;
  signal?: AbortSignal;
  /** Hands the task to the worker started anew, after the one it was given to was stopped for a task called off. */
  handOverAgain: () => void;
};

let worker: Worker | null = null;
let workerReady: Promise<Worker | null> | null = null;
/** Ends a worker that has not said hello yet, without giving workers up. */
let cancelStart: (() => void) | null = null;
let disabled = false;
let crashes = 0;
let requestCounter = 0;
const pending = new Map<number, Pending>();
/** Tasks awaiting a worker that has not said hello yet, so idle release does not stop it under them. */
const startingTasks = new Set<{ signal?: AbortSignal }>();
/**
 * What the worker was given and has not answered yet, in its order: it works on the first. A task called off stays in
 * the list until the worker answers it all the same. `stopAtWork`: called off, it is not let finish while others wait.
 */
let givenToWorker: { requestId: number; stopAtWork: boolean }[] = [];
const busyListeners = new Set<(busy: boolean) => void>();
/** Clicks waiting for a read begun without "Calculating"; while one waits, it is shown. */
let busyWaits = 0;

function notifyBusy() {
  const busy = busyWaits > 0 || Array.from(pending.values()).some((entry) => !entry.quiet);
  busyListeners.forEach((listener) => listener(busy));
}

/** Told true while the worker is working on something, false when it is done. */
export function subscribeGeometryBusy(listener: (busy: boolean) => void) {
  busyListeners.add(listener);
  return () => {
    busyListeners.delete(listener);
  };
}

function settle(requestId: number) {
  const entry = pending.get(requestId);
  if (!entry) return null;
  clearTimeout(entry.timer);
  entry.stopListening?.();
  pending.delete(requestId);
  notifyBusy();
  return entry;
}

/** Once a kernel broke, the page's tasks run one after the other: a stand-in counted while one runs is its own. */
let pageQueue: Promise<unknown> = Promise.resolve();

function alone<T>(run: () => Promise<T>): Promise<T> {
  const turn = pageQueue.then(run);
  pageQueue = turn.catch(() => undefined);
  return turn;
}

/** The task's answer, or null when the kernel broke and a body went in as its stand-in meanwhile. */
async function withoutStandIns<T>(fallback: () => Promise<T>): Promise<{ value: T } | null> {
  const before = standInsMade();
  const value = await fallback();
  return standInsMade() === before ? { value } : null;
}

async function onThePage<T>(fallback: () => Promise<T>, signal?: AbortSignal, args?: unknown): Promise<T> {
  await Promise.resolve();
  // Called off while it waited its turn: runFallback never answers then, whatever comes.
  const calledOff = () => Boolean(signal?.aborted);
  if (calledOff()) return undefined as T;
  if (args !== undefined && !vasePatternMapsReady() && valueNeedsVasePatternMaps(args)) {
    await ensureVasePatternMaps();
    if (calledOff()) return undefined as T;
  }
  let tries = 2;
  if (manifoldFaults() === 0) {
    tries -= 1;
    const first = await withoutStandIns(fallback);
    if (first) return first.value;
  }
  // The stand-in may be another task's, or this one's that a fresh kernel makes whole: once more, alone and with the kernel.
  return alone(async () => {
    for (; tries > 0 && !calledOff(); tries -= 1) {
      await getManifoldRuntime().catch(() => undefined);
      if (calledOff()) break;
      const whole = await withoutStandIns(fallback);
      if (whole) return whole.value;
    }
    if (calledOff()) return undefined as T;
    // Told, as the worker tells it, instead of handed on.
    throw kernelBroke();
  });
}

/** Runs a page fallback while honouring `signal`: a request called off before or during fallback never settles. */
function runFallback<T>(fallback: () => Promise<T>, signal?: AbortSignal, args?: unknown, quiet = false): Promise<T> {
  if (signal?.aborted) return new Promise<T>(() => {});
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    if (!quiet) {
      busyWaits = Math.max(0, busyWaits - 1);
      notifyBusy();
    }
  };
  if (!quiet) {
    busyWaits += 1;
    notifyBusy();
    signal?.addEventListener("abort", release, { once: true });
  }
  return new Promise<T>((resolve, reject) => {
    asPageTask(() => onThePage(fallback, signal, args)).then(
      (value) => {
        release();
        signal?.removeEventListener("abort", release);
        if (!signal?.aborted) resolve(value);
      },
      (error) => {
        release();
        signal?.removeEventListener("abort", release);
        reportIfProgramLoadError(error);
        if (!signal?.aborted) reject(error);
      },
    );
  });
}

/**
 * For a tool that builds on the page, waiting in between, what it stores or writes: whole, or the kernel's error. Nothing
 * in `make` may call this or a task of the worker: once a kernel broke, those wait until this one is done.
 */
export function wholeOnThePage<T>(make: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  return runFallback(make, signal);
}

/** Stops the worker, and forgets what it kept. */
function stopWorker() {
  // One still starting too: it would take the work a second time beside the one started after it (Antigravity).
  cancelStart?.();
  cancelStart = null;
  worker?.terminate();
  worker = null;
  simplifySourceInWorker = null;
  moldMasterInWorker = null;
  workerReady = null;
  givenToWorker = [];
}

/**
 * A long task that was called off is what the worker is at: nobody wants its answer, and all behind it would wait for it,
 * up to GEOMETRY_WORKER_TIMEOUT_MS. The worker is stopped and what waited goes to a new one, in its order.
 */
function passOverCalledOff() {
  const atWork = givenToWorker[0];
  if (!atWork?.stopAtWork || pending.has(atWork.requestId)) return;
  replaceWorker();
}

/**
 * Stops a worker that is stuck or whose kernel is lost; what waited in it goes to a new one, in its order. It ran on
 * the page before: a second Group pressed while a large mesh was cut froze the editor for minutes once the first ran
 * out of time (Discussion #3090).
 */
function replaceWorker() {
  stopWorker();
  Array.from(pending.values()).forEach((entry) => entry.handOverAgain());
}

/** The worker is gone: what it still had to do runs on the page. */
function dropWorker(crashed: boolean) {
  stopWorker();
  if (crashed) {
    crashes += 1;
    if (crashes >= GEOMETRY_WORKER_MAX_CRASHES) disabled = true;
  }
  const orphans = Array.from(pending.keys());
  orphans.forEach((requestId) => {
    const entry = settle(requestId);
    if (entry) runFallback(entry.fallback, entry.signal, undefined, entry.quiet).then(entry.resolve, entry.reject);
  });
}

function startWorker(): Promise<Worker | null> {
  if (disabled) return Promise.resolve(null);
  if (workerReady) return workerReady;
  let created: Worker;
  try {
    created = new Worker(new URL("../workers/geometry.worker.ts", import.meta.url), { type: "module" });
  } catch {
    disabled = true;
    reportProgramFileMissing("geometry worker failed to start");
    return Promise.resolve(null);
  }
  workerReady = new Promise<Worker | null>((resolve) => {
    let started = false;
    const giveUp = () => {
      if (started) return;
      started = true;
      if (cancelStart === stopStarting) cancelStart = null;
      created.terminate();
      disabled = true;
      workerReady = null;
      resolve(null);
    };
    const startTimer = setTimeout(giveUp, GEOMETRY_WORKER_START_TIMEOUT_MS);
    const stopStarting = () => {
      if (started) return;
      started = true;
      clearTimeout(startTimer);
      created.terminate();
      // Not the worker in use: whoever waits for it asks for the next one.
      resolve(created);
    };
    cancelStart = stopStarting;
    created.onmessage = (event: MessageEvent<GeometryWorkerResponse>) => {
      if (isBuildMessage(event.data)) {
        if (started) return;
        clearTimeout(startTimer);
        reportWorkerBuild(event.data);
        // A worker from another build may not understand this page; the page does the work itself.
        if (buildsDiffer(BUILD_ID, event.data.build)) {
          giveUp();
          return;
        }
        started = true;
        if (cancelStart === stopStarting) cancelStart = null;
        worker = created;
        resolve(created);
        return;
      }
      if (worker !== created) return;
      const response = event.data;
      if ("progress" in response) {
        pending.get(response.requestId)?.progress?.(response.progress);
        return;
      }
      givenToWorker = givenToWorker.filter((given) => given.requestId !== response.requestId);
      const entry = settle(response.requestId);
      passOverCalledOff();
      const kernelFault = Boolean(response.kernelLost)
        || (!response.ok && /^(?:WebAssembly\.)?RuntimeError$|^OcctError$/.test(response.name) && isKernelMemoryFault({ name: response.name, message: response.message }));
      if (!entry) {
        // Even a task called off can break the worker's kernel: replace it so waiting and later tasks get a fresh one.
        if (kernelFault && worker === created) replaceWorker();
        return;
      }
      if (response.ok) {
        try {
          const result = unpackValue(response.payload, response.buffers, entry.sharedLists);
          // The view takes the geometry the worker prepared for the meshes it made.
          resultMeshes(entry.task, result).forEach((mesh, index) => {
            const display = response.displays?.[index];
            if (mesh && display) rememberPreparedDisplay(mesh, display);
          });
          entry.resolve(result);
        } catch (error) {
          entry.reject(error instanceof Error ? error : new Error(String(error)));
        }
        // Not when passOverCalledOff has just done so.
        if (kernelFault && worker === created) replaceWorker();
        return;
      }
      const error = new Error(response.message);
      error.name = response.name;
      // Out of memory in the kernel: what it holds is not to be trusted any more, so the next task gets a fresh worker.
      // By name too: a loading that was "aborted" leaves the kernels sound.
      if (kernelFault && worker === created) replaceWorker();
      reportIfProgramLoadError(error);
      entry.reject(error);
    };
    const crash = () => {
      if (!started) {
        clearTimeout(startTimer);
        reportProgramFileMissing("geometry worker failed to start");
        giveUp();
        return;
      }
      if (worker === created) dropWorker(true);
    };
    created.onerror = (event) => {
      event.preventDefault();
      crash();
    };
    created.onmessageerror = crash;
  });
  return workerReady;
}

/**
 * Runs a task in the worker, or `fallback` on the page when the worker cannot. A request the
 * signal calls off never answers: whoever called it off has moved on. A worker that takes longer
 * than GEOMETRY_WORKER_TIMEOUT_MS is stopped and the request answers `timedOut()`. With `stopAtWork` a task called off
 * is stopped even while others wait behind it (passOverCalledOff).
 */
async function runGeometryTask<T>(task: GeometryTask, args: unknown, fallback: () => Promise<T>, timedOut: () => T, signal?: AbortSignal, quiet = false, progress?: (fraction: number) => void, finishCalledOff = false, stopAtWork = false): Promise<T> {
  if (signal?.aborted) return new Promise<T>(() => {});
  const safeFallback = async () => {
    if (!vasePatternMapsReady() && valueNeedsVasePatternMaps(args)) await ensureVasePatternMaps();
    return fallback();
  };
  if (disabled || typeof Worker === "undefined" || typeof window === "undefined") return runFallback(safeFallback, signal, undefined, quiet);
  const waiter = { signal };
  startingTasks.add(waiter);
  let ready: Worker | null;
  try {
    ready = await startWorker();
    if (signal?.aborted) return new Promise<T>(() => {});
    // If another task dropped the worker while we awaited startWorker(), `ready` is already terminated:
    // posting to it would hang until GEOMETRY_WORKER_TIMEOUT_MS and later drop the replacement worker.
    while (ready && ready !== worker) {
      if (disabled) return runFallback(safeFallback, signal, undefined, quiet);
      ready = await startWorker();
      if (signal?.aborted) return new Promise<T>(() => {});
    }
  } finally {
    startingTasks.delete(waiter);
  }
  if (!ready) return runFallback(safeFallback, signal, undefined, quiet);
  const requestId = ++requestCounter;
  const packed = packValue(args);
  const requestOf = ({ value, buffers }: typeof packed): GeometryWorkerRequest => ({
    requestId,
    task,
    language: getLanguage(),
    assetBase: new URL(".", window.location.href).href,
    payload: value,
    buffers,
  });
  return new Promise<T>((resolve, reject) => {
    const startTimer = () => setTimeout(() => {
      const entry = settle(requestId);
      if (!entry) return;
      // A stuck worker cannot be talked to; it goes, and what waits or comes next gets a fresh one.
      replaceWorker();
      try {
        resolve(timedOut());
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    }, GEOMETRY_WORKER_TIMEOUT_MS);
    const onAbort = () => {
      if (!settle(requestId)) return;
      // Nothing else waits on it: stop the work instead of letting it run on. A task that keeps something in the
      // worker for the next one (`finishCalledOff`: the mesh the simplify panel reads once) runs to its end instead.
      // On its way to a worker started anew it is not at work yet, and is not handed over any more.
      if (!givenToWorker.some((given) => given.requestId === requestId)) return;
      if (pending.size === 0 && !finishCalledOff) dropWorker(false);
      else passOverCalledOff();
    };
    const toPage = () => {
      const entry = settle(requestId);
      if (entry) runFallback(entry.fallback, entry.signal, undefined, entry.quiet).then(entry.resolve, entry.reject);
    };
    const handOverAgain = () => {
      // The time it waited behind the task that was stopped does not count, nor does the start of the new worker.
      clearTimeout(pending.get(requestId)?.timer);
      void startWorker().then((again) => {
        const entry = pending.get(requestId);
        // Answered, called off, or that worker was stopped as well: whoever stopped it hands over what waits.
        if (!entry || (again && again !== worker)) return;
        if (!again) {
          toPage();
          return;
        }
        entry.timer = startTimer();
        try {
          const packedAgain = packValue(args);
          entry.sharedLists = packedAgain.lists;
          again.postMessage(requestOf(packedAgain), packedTransfer(packedAgain));
          givenToWorker.push({ requestId, stopAtWork });
        } catch {
          toPage();
        }
      });
    };
    pending.set(requestId, { resolve: resolve as (value: unknown) => void, reject, fallback: safeFallback, timer: startTimer(), sharedLists: packed.lists, quiet, task, handOverAgain, ...(progress ? { progress } : {}), ...(signal ? { signal, stopListening: () => signal.removeEventListener("abort", onAbort) } : {}) });
    notifyBusy();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      ready.postMessage(requestOf(packed), packedTransfer(packed));
      givenToWorker.push({ requestId, stopAtWork });
    } catch {
      // The arguments cannot cross (should not happen with editor shapes): the page does it.
      toPage();
    }
  });
}

/** Terminates the geometry worker when no request is pending so its WASM heap and mesh caches are freed. */
export function releaseIdleGeometryWorker() {
  const awaited = Array.from(startingTasks).some((waiter) => !waiter.signal?.aborted);
  if (pending.size > 0 || awaited || (!worker && !workerReady)) return false;
  stopWorker();
  return true;
}

/**
 * Starts the worker and loads Manifold in it while the editor is idle, as the page does for
 * itself, so the first cut does not wait for both.
 */
export function warmGeometryWorker() {
  void runGeometryTask("warm", null, async () => undefined, () => undefined, undefined, true).catch(() => undefined);
}

function containsText(shapes: readonly WorkplaneShape[]): boolean {
  // A Gridfinity bin's letters (#1308), a panel scale's numbers and the writing on a tyre's sidewall are drawn with the fonts too, which the worker has not.
  return shapes.some((shape) => shape.kind === "text" || (shape.kind === "panelScale" && shape.panelScaleNumbers !== "none") || (shape.kind === "tyre" && wheelSettings(shape).tyreText.trim() !== "") || (shape.kind === "gridfinity" && gridfinityHasLabelText(shape)) || (shape.groupedShapes ? containsText(shape.groupedShapes) : false));
}

function containsKernelWork(shapes: readonly WorkplaneShape[]): boolean {
  return shapes.some((shape) => shape.hole || Boolean(shape.importedMesh) || (shape.groupedShapes ? containsKernelWork(shape.groupedShapes) : false));
}

export type CutGroupBuildResult = GroupBuildResult & { looseSummary?: CutLooseSummary };

/**
 * buildGroupedShapeFromSelection off the page. A selection without a hole or an imported mesh
 * is only put together, which is quicker done here than sent away.
 * With `checkLoose`, also analyses whether the cut left loose pieces inside a cutter's hollow inside the same
 * worker pass, avoiding an extra transfer of large meshes.
 */
export function buildGroupedShapeOffThread(
  selected: WorkplaneShape[],
  triangleLimit: number,
  signal?: AbortSignal,
  options?: { checkLoose?: "summary" | "verify" },
): Promise<CutGroupBuildResult> {
  const checkLoose = options?.checkLoose;
  const onPage = async (): Promise<CutGroupBuildResult> => {
    const built = await buildGroupedShapeFromSelection(selected, triangleLimit);
    if (checkLoose && built.group && selected.length >= 2) {
      try {
        return { ...built, looseSummary: await analyzeCutGroupLoosePieces(selected[0], built.group, selected.slice(1), checkLoose === "verify") };
      } catch {
        // Loose-piece detection must never break the cut itself.
        return built;
      }
    }
    return built;
  };
  if (containsText(selected) || !containsKernelWork(selected)) return runFallback(onPage, signal, selected);
  return runGeometryTask<CutGroupBuildResult>("group", { selected, triangleLimit, ...(checkLoose ? { checkLoose } : {}) }, onPage, () => ({
    group: null,
    booleanSelection: [],
    hasSolid: false,
    hasHole: false,
    hasImportedMesh: false,
    consumed: false,
    failureNotice: t("status.computeTimedOut"),
  }), signal);
}

/** Builds grown fallback hole shapes for loose pieces left by a cut, off the page thread. */
export function buildLoosePieceHoleShapesOffThread(
  host: WorkplaneShape,
  group: WorkplaneShape,
  cutters: readonly WorkplaneShape[],
  singleName: string,
  indexedNameTemplate: string,
  signal?: AbortSignal,
): Promise<BuiltLoosePieceHoles> {
  const names = { single: singleName, indexed: (index: number) => indexedNameTemplate.replace("{index}", String(index)) };
  const onPage = () => buildLoosePieceHoleShapes(host, group, cutters, names);
  const empty: BuiltLoosePieceHoles = { holes: [], looseCount: 0, builtLooseIndices: [], expectedVolume: 0, expectedPartCount: 0, expectedLooseCount: 0 };
  if (containsText([host, group, ...cutters])) return runFallback(onPage, signal, [host, group, ...cutters]);
  return runGeometryTask("looseHoles", { host, group, cutters: [...cutters], singleName, indexedNameTemplate }, onPage, () => empty, signal);
}

/** Rebuilds a straight-through punch plan with inner rings filled for loose pieces, off the page thread. */
export function punchPlanWithFilledLooseOffThread(
  punch: WorkplaneShape,
  target: WorkplaneShape,
  group: WorkplaneShape,
  hole: WorkplaneShape,
  axis: SectionPlaneAxis,
  clearance: number,
  signal?: AbortSignal,
): Promise<PunchPlan | null> {
  const onPage = () => punchPlanWithFilledLooseForGroup(punch, target, group, hole, axis, clearance);
  if (containsText([punch, target, group, hole])) return runFallback(onPage, signal, [punch, target, group, hole]);
  return runGeometryTask("punchFillLoose", { punch, target, group, hole, axis, clearance }, onPage, () => null, signal);
}

/** Geometrically verifies that a loose-removal candidate differs from the expected solid by at most a thin facet skin. */
export function verifyCutLooseCandidateOffThread(
  input: VerifyCutLooseCandidateInput,
  signal?: AbortSignal,
): Promise<boolean> {
  const onPage = () => verifyCutLooseCandidate(input).catch(() => false);
  const all = [input.host, input.baseGroup, input.candidateGroup, ...input.baseHoles];
  if (containsText(all)) return runFallback(onPage, signal, all);
  return runGeometryTask(
    "verifyLoose",
    {
      host: input.host,
      baseGroup: input.baseGroup,
      baseHoles: [...input.baseHoles],
      candidateGroup: input.candidateGroup,
      ...(input.removedCutterIndices ? { removedCutterIndices: [...input.removedCutterIndices] } : {}),
      ...(input.removedLooseIndices ? { removedLooseIndices: [...input.removedLooseIndices] } : {}),
    },
    onPage,
    () => false,
    signal,
  );
}

/** buildBlendShapeFromSelection (lib/editorBooleans.ts) off the page: one to five seconds. */
export function buildBlendShapeOffThread(selected: WorkplaneShape[], triangleLimit: number, options: BlendBuildOptions = {}, signal?: AbortSignal): Promise<HullBuildResult> {
  const onPage = () => buildBlendShapeFromSelection(selected, triangleLimit, options);
  if (containsText(selected)) return runFallback(onPage, signal, selected);
  return runGeometryTask<HullBuildResult>("blend", { selected, triangleLimit, options }, onPage, () => ({ group: null, failureNotice: t("status.computeTimedOut") }), signal);
}

type SplitPlane = Pick<ModelSplitPlane, "axis" | "normal" | "position">;

function splitShapeOffThread(shape: WorkplaneShape, plane: SplitPlane, connectors: SplitConnectorOptions | undefined, stretch: number | undefined, signal?: AbortSignal, quiet = false, stretchOptions?: StretchOptions) {
  const onPage = () => splitShapeIfCrossed(shape, plane, connectors, stretch, stretchOptions);
  if (containsText([shape])) return runFallback(onPage, signal, shape);
  return runGeometryTask<Awaited<ReturnType<typeof splitShapeIfCrossed>>>("split", { shape, plane, ...(connectors ? { connectors } : {}), ...(stretch !== undefined ? { stretch } : {}), ...(stretchOptions ? { stretchOptions } : {}) }, onPage, () => ({ parts: null, error: t("status.computeTimedOut") }), signal, quiet);
}

/**
 * splitShapesByPlane (lib/editorBooleans.ts) with each cut made off the page, with connectors when they are asked for - or,
 * with `stretch`, each body made that much longer at the plane (Discussions #506, #1569); a group with `rebuildGroup` part by part, so it stays a group (Discussion #1707).
 * `asOneBody` is what a shape that is cut whole goes in as, `asHalf` what each of its two halves comes out as
 * (groupColorsAsPaint.ts): only the cut itself knows whether a group, or one inside it, went whole or part by part.
 */
export function splitShapesByPlaneOffThread(targets: readonly WorkplaneShape[], plane: SplitPlane, stillCurrent: () => boolean, signal?: AbortSignal, connectors?: SplitConnectorOptions, stretch?: number, rebuildGroup?: RebuildStretchedGroup, stretchOptions?: StretchOptions, asOneBody: (shape: WorkplaneShape) => WorkplaneShape = (shape) => shape, asHalf?: (shape: WorkplaneShape, half: WorkplaneShape) => WorkplaneShape): Promise<SplitShapesOutcome> {
  return splitShapesByPlane(targets, plane, stillCurrent, async (shape, shapePlane, asked, length, options) => {
    const cut = await splitShapeOffThread(asOneBody(shape), shapePlane, asked, length, signal, false, options);
    // The dowels come after the two halves.
    return asHalf && !("missed" in cut) && cut.parts ? { ...cut, parts: cut.parts.map((part, index) => (index < 2 ? asHalf(shape, part) : part)) } : cut;
  }, connectors, stretch, rebuildGroup, stretchOptions);
}

/**
 * What Stretch would make, off the page and quietly, for its see-through preview while the length or the plane changes
 * (Discussion #2235): the stretched parts, or null when it cannot be shown (text, which is built on the page and would
 * hold it up on every keystroke; a part the plane misses; a failure). Groups are stretched as one body here, which looks
 * the same as part by part. A preview the signal calls off never answers.
 */
export async function previewStretchOffThread(targets: readonly WorkplaneShape[], plane: SplitPlane, length: number, signal: AbortSignal, stretchOptions?: StretchOptions): Promise<WorkplaneShape[] | null> {
  if (signal.aborted) return new Promise<WorkplaneShape[] | null>(() => {});
  if (containsText([...targets])) return null;
  const outcome = await splitShapesByPlane(targets, plane, () => !signal.aborted, (shape, shapePlane, asked, stretch, options) => splitShapeOffThread(shape, shapePlane, asked, stretch, signal, true, options), undefined, length, undefined, stretchOptions);
  if (signal.aborted || outcome.status === "stale") return new Promise<WorkplaneShape[] | null>(() => {});
  if (outcome.status !== "done" || outcome.splitCount === 0) return null;
  return [...outcome.replacements.values()].flat();
}

/**
 * previewSplitConnectors (lib/editorBooleans.ts) off the page, quietly: where the Split panel's connectors would go, while
 * the plane is moved. A preview the signal calls off (the plane moved on) never answers.
 */
export function previewSplitConnectorsOffThread(targets: readonly WorkplaneShape[], plane: SplitPlane, connectors: SplitConnectorOptions, signal?: AbortSignal): Promise<SplitConnectorPreview> {
  const onPage = () => previewSplitConnectors([...targets], plane, connectors);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<SplitConnectorPreview>("splitConnectors", { targets: [...targets], plane, connectors }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, true);
}

/** adapterForShapes (lib/adapterBody.ts) off the page: the body between two bodies' ends. Quiet for the panel's preview. */
export function adapterForShapesOffThread(targets: readonly WorkplaneShape[], options: AdapterOptions, signal?: AbortSignal, quiet?: boolean): Promise<AdapterResult> {
  const onPage = async () => (await loadRepairing(() => import("@/lib/adapterBody"))).adapterForShapes([...targets], options);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<AdapterResult>("adapter", { targets: [...targets], options }, onPage, () => ({ adapter: null, error: t("status.computeTimedOut"), code: "kernel" }), signal, quiet);
}

/** articulateShapes (lib/flexiJoints.ts) off the page: the links of a flexi body. */
export function articulateShapesOffThread(targets: readonly WorkplaneShape[], options: FlexiOptions, signal?: AbortSignal, workspace?: FlexiLengthWorkspace): Promise<FlexiShapesResult> {
  const onPage = () => articulateShapes([...targets], options, workspace);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<FlexiShapesResult>("flexi", { targets: [...targets], options, workspace }, onPage, () => ({ links: null, error: t("status.computeTimedOut") }), signal);
}

/** jigsawOutline (lib/jigsawPuzzle.ts) off the page: what the bodies look like from above, for the preview of the cuts. */
export function jigsawOutlineOffThread(targets: readonly WorkplaneShape[], signal?: AbortSignal): Promise<JigsawOutlineResult> {
  const onPage = () => jigsawOutline([...targets]);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<JigsawOutlineResult>("jigsawOutline", { targets: [...targets] }, onPage, () => ({ outline: null, error: t("status.computeTimedOut") }), signal, true);
}

/** jigsawShapes (lib/jigsawPuzzle.ts) off the page: the pieces of a puzzle, cut by Manifold and by the CAD kernel. */
export function jigsawShapesOffThread(targets: readonly WorkplaneShape[], options: JigsawOptions, outline?: JigsawOutline | null, signal?: AbortSignal, workspace?: FlexiLengthWorkspace, exactTargets?: readonly WorkplaneShape[]): Promise<JigsawShapesResult> {
  const onPage = () => jigsawShapes([...targets], options, outline, workspace, exactTargets);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<JigsawShapesResult>("jigsaw", { targets: [...targets], options, outline, workspace, exactTargets }, onPage, () => ({ pieces: null, error: t("status.computeTimedOut") }), signal);
}

/**
 * looseBricks (lib/surfaceTextureLooseBricks.ts) off the page: with plaster it takes seconds. Without the message about
 * calculating, as whoever lays them says so itself.
 */
export function looseBricksOffThread(positions: Float64Array, settings: SurfaceTextureSettings): Promise<LooseBricks> {
  const onPage = async () => looseBricks(await getManifoldRuntime(), positions, settings);
  return runGeometryTask<LooseBricks>("looseBricks", { positions, settings }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, undefined, true);
}

/** ruinedBricks (lib/brickRuin.ts) off the page, without the message about calculating: the panel says so itself. */
export function ruinedBricksOffThread(body: Float64Array, bricks: RuinBrick[], shape: Float64Array, settings: RuinSettings, signal?: AbortSignal): Promise<RuinResult> {
  const onPage = async () => ruinedBricks(await getManifoldRuntime(), body, bricks, shape, settings);
  return runGeometryTask<RuinResult>("brickRuin", { body, bricks, shape, settings }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, true, undefined, false, true);
}

/**
 * checkClearance (lib/clearanceCheck.ts) off the page: overlaps, touching parts and the narrowest gaps. A check the
 * signal calls off (a new one started) never answers.
 */
export function checkClearanceOffThread(source: readonly WorkplaneShape[], options: Partial<ClearanceOptions>, signal?: AbortSignal): Promise<ClearanceResult> {
  const onPage = () => checkClearance([...source], options);
  // The box of a lid checked alone and loose holes come in the options, and may carry a text as well.
  const all = [...source, ...(options.lidMates ?? []), ...(options.looseHoles ?? [])];
  if (containsText(all)) return runFallback(onPage, signal, all);
  return runGeometryTask<ClearanceResult>("clearance", { source: [...source], options }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal);
}

/** fitPiece (lib/fitPiece.ts) off the page: the size of a fit piece, or its two bodies. One the signal calls off never answers. */
export function fitPieceOffThread(source: readonly WorkplaneShape[], pair: FitPair, options: { size?: number; make?: boolean }, signal?: AbortSignal): Promise<FitPieceResult> {
  const onPage = () => fitPiece(source, pair, options);
  if (containsText([...source])) return runFallback(onPage, signal, source);
  return runGeometryTask<FitPieceResult>("fitPiece", { source: [...source], pair, options }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal);
}

/**
 * checkPrint (lib/printCheck.ts) off the page: the walls of a 200,000-triangle body take a ray each, about a second in
 * the worker. A check the signal calls off (a new one started) never answers; text is checked on the page.
 */
export function checkPrintOffThread(source: readonly WorkplaneShape[], options: Partial<PrintCheckOptions>, signal?: AbortSignal): Promise<PrintCheckResult> {
  const onPage = () => checkPrint([...source], options);
  if (containsText([...source])) return runFallback(onPage, signal, source);
  return runGeometryTask<PrintCheckResult>("printCheck", { source: [...source], options }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal);
}

/**
 * checkLayers (lib/layerCheck.ts) off the page, telling `progress` how far it got. Calling it off through the signal stops
 * the worker at once (the next check starts a fresh one); the check never answers then. On the page (no worker, or text in
 * the design) it stops at the next layers it asks the signal about.
 */
export function checkLayersOffThread(source: readonly WorkplaneShape[], options: Partial<LayerCheckOptions>, signal?: AbortSignal, progress?: (fraction: number) => void): Promise<LayerCheckResult> {
  const onPage = () => checkLayers([...source], options, { progress, stopped: () => Boolean(signal?.aborted) });
  if (containsText([...source])) return runFallback(onPage, signal, source);
  return runGeometryTask<LayerCheckResult>("layerCheck", { source: [...source], options }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, false, progress);
}

/** splitBoltForShape (lib/boltSplit.ts) off the page: a screw or rod cut lengthwise and laid flat for printing. */
export function splitBoltOffThread(shape: WorkplaneShape, options: Partial<BoltSplitOptions>, signal?: AbortSignal): Promise<BoltSplitShapeResult> {
  const onPage = () => splitBoltForShape(shape, options);
  return runGeometryTask<BoltSplitShapeResult>("boltSplit", { shape, options }, onPage, () => ({ parts: null, error: t("status.computeTimedOut") }), signal);
}

/**
 * splitShapesByColors (lib/colorSplitShapes.ts) off the page: a body cut into a piece per colour, a level set for every
 * patch of paint, which holds the page for seconds on a large body. Called off, it never answers.
 */
export function splitShapesByColorsOffThread(targets: readonly WorkplaneShape[], depth: number, signal?: AbortSignal): Promise<ColorSplitShapesResult> {
  const onPage = async () => (await loadRepairing(() => import("@/lib/colorSplitShapes"))).splitShapesByColors([...targets], depth);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<ColorSplitShapesResult>("colorSplit", { targets: [...targets], depth }, onPage, () => ({ parts: null, error: t("status.computeTimedOut") }), signal);
}

/**
 * splitShapeIntoHeightBands (lib/editorBooleans.ts) off the page: a 3MF cut into a band per colour where its slicer
 * project changes filament. A large mesh with several changes held the page for seconds while it was imported.
 */
export async function splitShapeIntoHeightBandsOffThread(shape: WorkplaneShape, plan: HeightColourPlan): Promise<WorkplaneShape[] | null> {
  const onPage = async () => ({ parts: await (await import("@/lib/editorBooleans")).splitShapeIntoHeightBands(shape, plan) });
  return (await runGeometryTask<{ parts: WorkplaneShape[] | null }>("heightBands", { shape, plan }, onPage, () => ({ parts: null }))).parts;
}

/**
 * overhangFigures (lib/overhangFigures.ts) off the page, quietly: the line under the view while "Show overhangs" is on,
 * worked out again after every change. On a million triangles it held the page for seconds each time. Called off (a
 * newer change), it never answers; one that times out has no figures.
 */
export function overhangFiguresOffThread(shapes: readonly WorkplaneShape[], angle: number, signal?: AbortSignal): Promise<OverhangFigures | null> {
  const onPage = async () => overhangFigures([...shapes], angle);
  if (containsText([...shapes])) return runFallback(onPage, signal, shapes);
  return runGeometryTask<OverhangFigures | null>("overhangFigures", { shapes: [...shapes], angle }, onPage, () => null, signal, true);
}

/** The master the worker keeps for the mold panel: the shapes it was built from, and the key it is kept under. */
let moldMasterInWorker: { targets: readonly WorkplaneShape[]; key: number } | null = null;
let moldMasterCounter = 0;

/**
 * analyseMoldForShapes (lib/moldTool.ts) off the page, quietly: the mold panel's live check. The worker builds the
 * master once and keeps it with the ratings of its directions (analyseKeptMoldMaster), so a check after a change of a
 * setting goes over without the shapes and rates no direction twice (Discussion #2232). The shapes are the same while
 * each of them is the same object. A check called off never answers; it runs to its end, or the worker and what it
 * keeps would go with it. forgetMoldMasterOffThread lets the master go when the panel closes.
 */
export async function analyseMoldOffThread(targets: readonly WorkplaneShape[], options: MoldOptions, signal?: AbortSignal): Promise<MoldAnalysisResult> {
  const onPage = () => analyseMoldForShapes([...targets], options);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  const timedOut = (): MoldAnalysisResult | { missing: true } => ({ analysis: null, error: t("status.computeTimedOut") });
  const ask = (withTargets: boolean) => {
    if (withTargets) moldMasterInWorker = { targets: [...targets], key: ++moldMasterCounter };
    const masterKey = moldMasterInWorker!.key;
    return runGeometryTask<MoldAnalysisResult | { missing: true }>("moldCheck", withTargets ? { targets: [...targets], masterKey, options } : { masterKey, options }, onPage, timedOut, signal, true, undefined, true);
  };
  const kept = moldMasterInWorker?.targets;
  const first = await ask(!kept || kept.length !== targets.length || kept.some((shape, index) => shape !== targets[index]));
  if (!("missing" in first)) return first;
  // The worker started anew in between and keeps nothing: once more, with the shapes.
  const second = await ask(true);
  return "missing" in second ? runFallback(onPage, signal, targets) : second;
}

/** The master kept for the mold panel is let go, here and in the worker. */
export function forgetMoldMasterOffThread() {
  if (!moldMasterInWorker) return;
  moldMasterInWorker = null;
  if (worker) void runGeometryTask<null>("moldCheckForget", {}, async () => null, () => null, undefined, true);
}

/** lidForShapes (lib/lidTool.ts) off the page: the lid for a body open at the top (#1009). */
export function lidForShapesOffThread(targets: readonly WorkplaneShape[], options: LidOptions, signal?: AbortSignal, workspace?: WorkplaneWorkspaceSettings): Promise<LidShapeResult> {
  const onPage = () => lidForShapes([...targets], options, workspace);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<LidShapeResult>("lid", { targets: [...targets], options, workspace }, onPage, () => ({ lid: null, error: t("status.computeTimedOut") }), signal);
}

/**
 * lidForShapes off the page, quietly: the lid panel's live preview (Discussion #2130), which the panel says it is working
 * on. A body with text in it would be worked out on the page, which a preview redone on every change must not hold up:
 * it says so instead. Called off, it never answers.
 */
export function lidPreviewOffThread(targets: readonly WorkplaneShape[], options: LidOptions, signal?: AbortSignal, workspace?: WorkplaneWorkspaceSettings): Promise<LidShapeResult | { lid: null; text: true }> {
  if (containsText([...targets])) return signal?.aborted ? new Promise(() => {}) : Promise.resolve({ lid: null, text: true });
  return runGeometryTask<LidShapeResult>("lid", { targets: [...targets], options, workspace }, () => lidForShapes([...targets], options, workspace), () => ({ lid: null, error: t("status.computeTimedOut") }), signal, true);
}

/** moldForShapes (lib/moldTool.ts) off the page: the mold or die for a master. */
export function moldForShapesOffThread(targets: readonly WorkplaneShape[], options: MoldOptions, signal?: AbortSignal, workspace?: WorkplaneWorkspaceSettings): Promise<MoldShapeResult> {
  const onPage = () => moldForShapes([...targets], options, workspace);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask<MoldShapeResult>("mold", { targets: [...targets], options, workspace }, onPage, () => ({ parts: null, error: t("status.computeTimedOut") }), signal);
}

/**
 * lidTopForShapes (lib/lidTool.ts) off the page: the body's top as a standard's screw lid measures it, which the lid
 * panel shows while it is open (issue #1482). Quiet, as the warm-up is: the panel says it is measuring. A measurement the
 * signal calls off (the body changed) never answers; one that times out is no measurement.
 */
export function lidTopOffThread(targets: readonly WorkplaneShape[], signal?: AbortSignal): ReturnType<typeof lidTopForShapes> {
  const onPage = () => lidTopForShapes([...targets]);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask("lidTop", { targets: [...targets] }, onPage, () => null, signal, true);
}

/**
 * lidRoomsForShapes (lib/lidTool.ts) off the page: the body's compartments as Make lid numbers them, for the plan the lid
 * panel shows beside the labels. Quiet, as lidTopOffThread is; one that times out is no measurement.
 */
export function lidRoomsOffThread(targets: readonly WorkplaneShape[], signal?: AbortSignal): ReturnType<typeof lidRoomsForShapes> {
  const onPage = () => lidRoomsForShapes([...targets]);
  if (containsText([...targets])) return runFallback(onPage, signal, targets);
  return runGeometryTask("lidRooms", { targets: [...targets] }, onPage, () => null, signal, true);
}

/**
 * An STL file read off the page (importedShapeFromStl in lib/stlImport.ts): reading a 300,000-triangle
 * file held the page for over a second. The import window shows its own progress, so this says
 * nothing of its own.
 */
export function importedShapeFromStlOffThread(fileName: string, buffer: ArrayBuffer, options: StlReadOptions = {}): Promise<WorkplaneShape> {
  return runGeometryTask("stl", { fileName, buffer, options }, async () => (await loadRepairing(() => import("@/lib/stlImport"))).importedShapeFromStl(fileName, buffer, options), () => {
    throw new Error(t("status.computeTimedOut"));
  }, undefined, true);
}

/**
 * A STEP file read off the page (importedShapesFromStepFile in lib/stepFileImport.ts): the kernel reads, meshes and writes
 * every part in one go, and a file of 390 parts held the page for over 4 seconds. The import window shows its progress.
 */
export function importedShapesFromStepOffThread(fileName: string, buffer: ArrayBuffer): Promise<StepFileImport> {
  return runGeometryTask("step", { fileName, buffer }, async () => (await loadRepairing(() => import("@/lib/stepFileImport"))).importedShapesFromStepFile(fileName, buffer), () => {
    // A file the kernel gets stuck on (a damaged one, #286) says so, not "fewer or simpler objects".
    throw new Error(t("status.importStepTimedOut", { minutes: Math.round(GEOMETRY_WORKER_TIMEOUT_MS / 60_000) }));
  }, undefined, true);
}

/**
 * A STEP file written off the page (exportShapesToStep in lib/stepExport.ts): reading every part back into the kernel
 * and writing the file held the page for about 3 s at 390 parts. A design with nothing STEP can carry still rejects
 * with a StepExportEmptyError by name. A design with text in it is written on the page, as every other task with text:
 * the fonts are loaded there, and the worker stopped such an export with "fonts are not loaded" (#1337).
 */
export async function exportShapesToStepOffThread(shapes: readonly WorkplaneShape[], signal?: AbortSignal): Promise<StepExportResult> {
  if (containsText(shapes)) {
    if (signal?.aborted) return new Promise<StepExportResult>(() => {});
    const { exportShapesToStep } = await loadRepairing(() => import("@/lib/stepExport")).catch((error: unknown) => {
      reportIfProgramLoadError(error);
      throw error;
    });
    return runFallback(() => exportShapesToStep([...shapes]), signal, shapes);
  }
  const result = await runGeometryTask<{ text: string; exportedCount: number; skipped: StepExportResult["skipped"] }>("stepExport", { shapes: [...shapes] }, async () => {
    const { exportShapesToStep } = await loadRepairing(() => import("@/lib/stepExport"));
    const { blob, exportedCount, skipped } = await exportShapesToStep([...shapes]);
    return { text: await blob.text(), exportedCount, skipped };
  }, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, true);
  if (result.exportedCount === 0) {
    const { StepExportEmptyError } = await loadRepairing(() => import("@/lib/stepExport")).catch((error: unknown) => {
      reportIfProgramLoadError(error);
      throw error;
    });
    throw new StepExportEmptyError(result.skipped);
  }
  return { blob: new Blob([result.text], { type: "application/STEP" }), exportedCount: result.exportedCount, skipped: result.skipped };
}

/**
 * An STL, 3MF or OBJ file made off the page (meshExportFile in lib/meshExportFile.ts): cutting the loose holes,
 * joining the bodies, welding the corners and writing the file held the page for seconds on a large design, after
 * the file had been picked. A design with text in it is written on the page, where the fonts are; so is one the
 * worker fails on, so an export never goes wrong only because it was moved.
 */
export async function meshExportFileOffThread(shapes: readonly WorkplaneShape[], format: MeshExportFormat, title: string, thumbnail?: Uint8Array, options: MeshExportOptions = {}, signal?: AbortSignal): Promise<MeshExportFile> {
  if (signal?.aborted) return new Promise<MeshExportFile>(() => {});
  let ranOnPage = false;
  const onPage = async () => {
    ranOnPage = true;
    return (await loadRepairing(() => import("@/lib/meshExportFile"))).meshExportFile([...shapes], format, title, thumbnail, options);
  };
  if (containsText(shapes)) return runFallback(onPage, signal, shapes);
  const timedOut = new Error(t("status.computeTimedOut"));
  try {
    return await runGeometryTask<MeshExportFile>("meshExport", { shapes: [...shapes], format, title, thumbnail, options }, onPage, () => {
      throw timedOut;
    }, signal, false, undefined, false, true);
  } catch (error) {
    if (signal?.aborted) return new Promise<MeshExportFile>(() => {});
    if (error === timedOut || ranOnPage) throw error;
    return runFallback(onPage, signal, shapes);
  }
}

/** An OBJ file read off the page (importedShapesFromObj in lib/objImport.ts). */
export function importedShapesFromObjOffThread(fileName: string, text: string, mtlSources: readonly string[], placement: MeshPlacement = {}): Promise<ObjImportResult> {
  return runGeometryTask("obj", { fileName, text, mtlSources: [...mtlSources], placement }, async () => (await loadRepairing(() => import("@/lib/objImport"))).importedShapesFromObj(fileName, text, mtlSources, placement), () => {
    throw new Error(t("status.computeTimedOut"));
  }, undefined, true);
}

function rejectOnAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  let onAbort: (() => void) | null = null;
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
  });
  return Promise.race([promise, aborted]).finally(() => {
    if (onAbort) signal.removeEventListener("abort", onAbort);
  });
}

/**
 * The section view's cut and colour-separated bodies (buildSectionMeshes in lib/sectionMeshes.ts) off the page: on a
 * design with many overlapping bodies the first switch to section view held the page for seconds. Called off via
 * `signal`, the worker is stopped and the returned promise rejects with AbortError so callers never hang.
 */
export function sectionMeshesOffThread(shapes: readonly WorkplaneShape[], signal?: AbortSignal): Promise<SectionMeshesResult> {
  const onPage = () => buildSectionMeshes(shapes);
  if (containsText(shapes)) return rejectOnAbort(runFallback(onPage, signal, shapes), signal);
  return rejectOnAbort(
    runGeometryTask<PackedSectionMeshes>(
      "sectionMeshes",
      { shapes: [...shapes] },
      async () => packSectionMeshes(await buildSectionMeshes(shapes)),
      () => {
        throw new Error(t("status.computeTimedOut"));
      },
      signal,
      true,
      undefined,
      false,
      true,
    ).then(unpackSectionMeshes),
    signal,
  );
}

/**
 * The print estimate (exportSolidVolume in lib/editorBooleans.ts) worked out off the page: for a
 * 300,000-triangle import it held the page for close to a second. The export window shows its
 * own progress, so this says nothing of its own; text stays on the page.
 */
export function exportSolidVolumeOffThread(source: readonly WorkplaneShape[]): Promise<ExportSolidVolume> {
  const onPage = () => exportSolidVolume(source);
  if (containsText(source)) return runFallback(onPage, undefined, source);
  return runGeometryTask("estimate", { source: [...source] }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, undefined, true);
}

/**
 * A mesh simplified off the page (simplifyTrianglePositions in lib/meshSimplify.ts): 0.3 s of the
 * page for a 300,000-triangle import, at every rest of the slider. A new value calls off the one
 * before through `signal`. The panel shows its own progress.
 */
export function simplifyTrianglePositionsOffThread(positions: ArrayLike<number>, target: number, signal?: AbortSignal, options: SimplifyOptions = {}): Promise<SimplifiedMesh> {
  return runGeometryTask("simplify", { positions: Array.isArray(positions) ? positions : Array.from(positions), target, options }, async () => (await loadRepairing(() => import("@/lib/meshSimplify"))).simplifyTrianglePositions(positions, target, options), () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, true);
}

/**
 * A mesh body grown or shrunk by rolling a ball over it (meshOffsetPositions in lib/meshOffset.ts, Issue #1562), off the
 * page: up to a few seconds for a few thousand triangles. Called off, it is stopped at once and never answers.
 */
export function meshOffsetPositionsOffThread(shape: WorkplaneShape, distance: number, shrink: boolean, signal?: AbortSignal): Promise<MeshOffsetResult> {
  return runGeometryTask<MeshOffsetResult>("meshOffset", { shape, distance, shrink }, () => meshOffsetPositions(shape, distance, shrink), () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, false, undefined, false, true);
}

/** sectionShellPositions (lib/sectionShell.ts) off the page: a mesh body hollowed level by level, about a second. */
export function sectionShellPositionsOffThread(shape: WorkplaneShape, thickness: number, open: ShellSide[], edges: ShellEdges, floor: number | null, signal?: AbortSignal): Promise<SectionShellResult> {
  const onPage = async () => (await loadRepairing(() => import("@/lib/sectionShell"))).sectionShellPositions(shape, thickness, open, edges, floor);
  return runGeometryTask<SectionShellResult>("sectionShell", { shape, thickness, open, edges, floor }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, false, undefined, false, true);
}

/** Whether mesh hollowing of `shape` runs in the geometry worker (text and disabled workers run on the page). */
export function meshHollowRunsInWorker(shape: WorkplaneShape) {
  return geometryWorkerUsable() && !containsText([shape]);
}

/**
 * A body hollowed on its mesh (meshHollowPositions in lib/meshHollow.ts), off the page: one to four seconds, a large body
 * over a minute. A text stays on the page, where the fonts are. Called off, it is stopped at once and never answers.
 */
export function meshHollowPositionsOffThread(shape: WorkplaneShape, wall: number, openSides: ShellSide[], how: MeshHollowHow = {}, signal?: AbortSignal): Promise<MeshHollowResult> {
  const onPage = () => meshHollowPositions(shape, wall, openSides, how);
  if (containsText([shape])) return runFallback(onPage, signal, shape);
  return runGeometryTask<MeshHollowResult>("meshHollow", { shape, wall, openSides, how }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, false, undefined, false, true);
}

/** Whether open-wall Voronoi cutting on `hollowed` runs in the geometry worker (text and disabled workers run on the page). */
export function openWallRunsInWorker(hollowed: WorkplaneShape) {
  return geometryWorkerUsable() && !containsText([hollowed]);
}

/**
 * A hollowed body with Voronoi cells cut through its wall (openWallPositions in lib/shellOpenWall.ts, Discussion #1880),
 * off the page: a second or two for a few hundred cells. Called off, it is stopped at once and never answers.
 */
export async function openWallPositionsOffThread(outer: WorkplaneShape, hollowed: WorkplaneShape, settings: ShellOpenWall, wall: number, openSides: ShellSide[], signal?: AbortSignal): Promise<OpenWallResult> {
  if (signal?.aborted) return new Promise<OpenWallResult>(() => {});
  if (containsText([hollowed])) return runFallback(() => openWallPositions(outer, hollowed, settings, wall, openSides), signal, [outer, hollowed]);
  // Only the outside of a hollowed text needs the page's fonts: mesh it on the page, then run the Voronoi boolean in the worker.
  if (containsText([outer])) {
    const outerMesh = await runFallback(async () => meshForShape(outer), signal, outer);
    if (signal?.aborted) return new Promise<OpenWallResult>(() => {});
    const onPage = () => openWallPositions(null, hollowed, settings, wall, openSides, undefined, outerMesh);
    return runGeometryTask<OpenWallResult>("openWall", { outer: null, outerMesh: packOpenWallMesh(outerMesh), hollowed, settings, wall, openSides }, onPage, () => {
      throw new Error(t("status.computeTimedOut"));
    }, signal, false, undefined, false, true);
  }
  const onPage = () => openWallPositions(outer, hollowed, settings, wall, openSides);
  return runGeometryTask<OpenWallResult>("openWall", { outer, hollowed, settings, wall, openSides }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, false, undefined, false, true);
}

/** The mesh the worker keeps for the simplify panel: the list it was read from, and the key it is kept under. */
let simplifySourceInWorker: { positions: ArrayLike<number>; key: number } | null = null;
let simplifySourceCounter = 0;

/**
 * simplifyTrianglePositionsOffThread for the panel, where the same mesh is asked about at every rest of the slider:
 * the worker reads it once and keeps what it made of it (welded corners, sharp edges split), and the next count goes
 * over without the positions. Before, a million triangles were packed, sent, unpacked and read again each time. A
 * count called off runs to its end, or the worker and what it keeps would go with it. forgetSimplifySourceOffThread
 * lets the mesh go when the panel closes.
 */
export async function simplifyKeptSourceOffThread(positions: ArrayLike<number>, target: number, signal?: AbortSignal, options: SimplifyOptions = {}): Promise<SimplifiedMesh> {
  const onPage = async () => (await loadRepairing(() => import("@/lib/meshSimplify"))).simplifyTrianglePositions(positions, target, options);
  const timedOut = (): SimplifiedMesh | { missing: true } => {
    throw new Error(t("status.computeTimedOut"));
  };
  const ask = (withPositions: boolean) => {
    if (withPositions) simplifySourceInWorker = { positions, key: ++simplifySourceCounter };
    const key = simplifySourceInWorker!.key;
    const args = withPositions ? { positions: Array.isArray(positions) ? positions : Array.from(positions), sourceKey: key, target, options } : { sourceKey: key, target, options };
    return runGeometryTask<SimplifiedMesh | { missing: true }>("simplify", args, onPage, timedOut, signal, true, undefined, true);
  };
  const first = await ask(simplifySourceInWorker?.positions !== positions);
  if (!("missing" in first)) return first;
  // The worker started anew in between and keeps nothing: once more, with the mesh.
  const second = await ask(true);
  return "missing" in second ? runFallback(onPage, signal) : second;
}

/**
 * simplifiedMeshShape off the page for a body with paint read from a file: finding the simplified faces' colours took the
 * page up to 7 s. Called off, it is stopped at once and never answers.
 */
export function simplifiedMeshShapeOffThread(shape: WorkplaneShape, positions: number[], signal?: AbortSignal): Promise<WorkplaneShape | null> {
  const onPage = async () => simplifiedMeshShape(shape, positions);
  if (!shape.paint?.some((stroke) => stroke.mode === "faces")) return runFallback(onPage, signal, shape);
  return runGeometryTask<WorkplaneShape | null>("simplifyPainted", { shape, positions }, onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, false, undefined, false, true);
}

/** Whether work can go to the worker now: without one it runs on the page. */
export function geometryWorkerUsable() {
  return !disabled && typeof Worker !== "undefined" && typeof window !== "undefined";
}

/** partColorFaces off the page, quietly: seconds for a large cut group with a painted part. Null when it takes too long. */
export function partColorFacesOffThread(input: PartColorInput, signal: AbortSignal): Promise<PartColorFaces | null> {
  return runGeometryTask<PartColorFaces | null>("partColors", input, async () => partColorFaces(input), () => null, signal, true, undefined, false, true);
}

/** The mesh kept for the simplify panel is let go, here and in the worker. */
export function forgetSimplifySourceOffThread() {
  if (!simplifySourceInWorker) return;
  simplifySourceInWorker = null;
  if (worker) void runGeometryTask<null>("simplifyForget", {}, async () => null, () => null, undefined, true);
}

/** Whether a face read of `shape` runs in the worker: its parts are joined, and none of them is text. */
export function faceReadInWorker(shape: WorkplaneShape) {
  // Only which way it goes: a stand-in tells that as well.
  return !containsText([shape]) && measuredForView(() => faceReadJoins(shape));
}

/**
 * The face tools' read of a body (faceReadPositions in lib/editorBooleans.ts) off the page when its
 * parts are joined: for four overlapping 512-sided cylinders the join held the page for half a
 * second. A body that is not joined is read on the page, quicker than sending it away; text stays
 * on the page. `quiet`: read ahead, as the Face tool and the hole pattern open, without "Calculating";
 * without the worker it fails rather than hold the page, and the click reads.
 */
export function faceReadPositionsOffThread(shape: WorkplaneShape, signal?: AbortSignal, quiet = false): Promise<Float64Array> {
  const onPage = () => faceReadPositions(shape);
  if (!faceReadInWorker(shape)) return runFallback(onPage, signal, shape, quiet);
  return runGeometryTask("face", { shape }, quiet ? () => Promise.reject(new Error("no geometry worker")) : onPage, () => {
    throw new Error(t("status.computeTimedOut"));
  }, signal, quiet);
}

/**
 * A light letter part's layers put together off the page (lightLettersStack.ts): the plate behind a long sign takes well
 * over a hundred of them, and the page stood still for as long as they were cut into one another.
 */
export async function lightStackOffThread(layers: LightLayer[], signal?: AbortSignal): Promise<LightStack | null> {
  if (signal?.aborted) return new Promise<LightStack | null>(() => {});
  return runGeometryTask<LightStack | null>(
    "lightStack",
    { layers },
    async () => lightStackMesh(await getManifoldRuntime(), layers),
    () => {
      throw new Error(t("status.computeTimedOut"));
    },
    signal,
    false,
    undefined,
    false,
    true,
  );
}

/**
 * Works out a light letters 2D plan off the page in the geometry worker. For text signs, only the glyph outlines are
 * extracted on the page from the already loaded fonts (built-in, Arabic/CJK/Hebrew and custom fonts alike), keeping the
 * heavy Manifold 2D work off the main thread. Falls back to the main thread when no worker is available or it fails.
 */
export async function lightLettersPlanOffThread(
  input: LightLettersSettings,
  outline?: LightOutline | null,
  signal?: AbortSignal,
  quiet = false,
): Promise<LightLettersPlan> {
  if (signal?.aborted) return new Promise<LightLettersPlan>(() => {});
  const settings = normalizeLightLettersSettings(input);
  const resolvedOutline = outline ?? null;
  const textLines = settings.source === "text" ? extractLightTextLines(settings) : null;
  const onPage = async () => lightLettersPlan(await getManifoldRuntime(), settings, resolvedOutline, textLines);
  return runGeometryTask<LightLettersPlan>(
    "lightLettersPlan",
    { settings, outline: resolvedOutline, textLines },
    onPage,
    () => {
      throw new Error(t("status.computeTimedOut"));
    },
    signal,
    quiet,
    undefined,
    false,
    true,
  );
}

/**
 * Calls a task off. When it was all the worker had to do, that stops the warm worker, so it is
 * warmed again and the next cut does not wait for a new one; not as the editor closes.
 */
export function callOffGeometryTask(abort: AbortController | null | undefined, closing = false) {
  if (!abort || abort.signal.aborted) return;
  const running = workerReady;
  abort.abort();
  if (running && !workerReady && !closing) warmGeometryWorker();
}

/** Calls a face read off, as any task. */
export const callOffFaceRead = callOffGeometryTask;

/** Shows "Calculating" while a click waits for `read`, a read begun quietly; `read` must settle. */
export function showBusyWhile<T>(read: Promise<T>): Promise<T> {
  busyWaits += 1;
  notifyBusy();
  return read.finally(() => {
    busyWaits -= 1;
    notifyBusy();
  });
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T | null> {
  if (signal.aborted) return Promise.resolve(null);
  let onAbort: (() => void) | null = null;
  const aborted = new Promise<null>((resolve) => {
    onAbort = () => resolve(null);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  return Promise.race([promise, aborted]).finally(() => {
    if (onAbort) signal.removeEventListener("abort", onAbort);
  });
}

/**
 * A face read as the Face tool and the hole pattern keep it: null when it fails or is called off
 * (a read called off never answers), so a click waiting on it can read for itself.
 */
function keptFaceRead(read: Promise<Float64Array>, signal: AbortSignal): Promise<Float64Array | null> {
  return raceAbort(read.catch(() => null), signal);
}

export type FaceReadKeeper = {
  /** Reads the body quietly, unless a read of it is kept. */
  readAhead: (shape: WorkplaneShape, fingerprint: string) => void;
  /**
   * A click's read: the one kept, when it is of the same body, or its own, kept in turn when it runs
   * in the worker. Called off, or left with a read dropped for a body that has changed (`unchanged`
   * false), it never answers, as a read called off never does: the click would not count.
   */
  forClick: (shape: WorkplaneShape, fingerprint: string, signal: AbortSignal, unchanged: () => boolean) => Promise<Float64Array>;
  /** Calls the kept read off: the pick step ended or the body changed. */
  drop: (closing?: boolean) => void;
};

/**
 * The read of one body that the Face tool and the hole pattern keep while they wait for a click:
 * read ahead quietly, or by the first click, and taken by the clicks after it. The read has a
 * controller of its own, called off by `drop` or when a read of another body takes its place; a
 * click called off stops waiting, and the read goes on for the next one. `onRead` hears each kept
 * read that answers.
 */
export function createFaceReadKeeper(onRead: (fingerprint: string, positions: Float64Array) => void): FaceReadKeeper {
  type Kept = { fingerprint: string; abort: AbortController; read: Promise<Float64Array | null>; failure?: unknown };
  let kept: Kept | null = null;
  const keep = (shape: WorkplaneShape, fingerprint: string, quiet: boolean) => {
    callOffFaceRead(kept?.abort);
    const abort = new AbortController();
    const read = faceReadPositionsOffThread(shape, abort.signal, quiet);
    const entry: Kept = { fingerprint, abort, read: keptFaceRead(read, abort.signal) };
    read.catch((error: unknown) => { entry.failure = error; });
    kept = entry;
    void entry.read.then((positions) => {
      if (kept !== entry) return;
      if (positions) onRead(fingerprint, positions);
      else kept = null;
    });
    return entry;
  };
  return {
    readAhead(shape: WorkplaneShape, fingerprint: string) {
      if (kept?.fingerprint !== fingerprint) keep(shape, fingerprint, true);
    },
    async forClick(shape: WorkplaneShape, fingerprint: string, signal: AbortSignal, unchanged: () => boolean): Promise<Float64Array> {
      if (!faceReadInWorker(shape)) return faceReadPositionsOffThread(shape, signal);
      const never = () => new Promise<never>(() => undefined);
      if (signal.aborted) return never();
      const ahead = kept?.fingerprint === fingerprint ? kept : null;
      if (ahead) {
        const positions = await showBusyWhile(raceAbort(ahead.read, signal));
        if (signal.aborted) return never();
        if (positions) return positions;
        if (ahead.abort.signal.aborted && !unchanged()) return never();
        // A quiet read that failed, or one dropped while the body stayed as it is: the click reads for itself.
      }
      const own = keep(shape, fingerprint, false);
      const positions = await raceAbort(own.read, signal);
      if (signal.aborted) return never();
      if (positions) return positions;
      if (own.failure !== undefined) throw own.failure;
      return never();
    },
    drop(closing = false) {
      const entry = kept;
      kept = null;
      callOffFaceRead(entry?.abort, closing);
    },
  };
}
