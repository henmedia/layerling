import { loadRepairing } from "@/lib/programFileRepair";

/**
 * On-demand loader for the vase's built-in picture pattern and leaf maps (`vase-pattern-maps.mjs`, ~436 KB raw /
 * ~324 KiB gzipped). Kept free of static vase imports so the start page and editor first load stay lean when no
 * patterned vase is used.
 */

const PICTURE_PATTERN_KEYS = new Set([
  "blueten",
  "geflecht",
  "waben",
  "wellen",
  "zellen",
  "rautenwelle",
  "blattfluss",
  "schuppen",
  "kiesel",
  "adern",
]);

const PICTURE_LEAF_KEYS = new Set([
  "ginkgo",
  "weide",
  "monstera",
  "efeu",
  "ahorn",
  "farn",
  "lotus",
  "eiche",
  "linde",
]);

let ready = false;
let loading: Promise<void> | null = null;
const errorListeners = new Set<(error: unknown) => void>();

/** Whether these vase settings read from `vase-pattern-maps.mjs` (a built-in picture pattern or picture leaf). */
export function vaseNeedsPatternMaps(vase: unknown): boolean {
  if (!vase || typeof vase !== "object") return false;
  const entry = vase as { effect?: unknown; leafShape?: unknown };
  if (typeof entry.effect === "string" && PICTURE_PATTERN_KEYS.has(entry.effect)) return true;
  if (entry.effect === "blaetter" && typeof entry.leafShape === "string" && PICTURE_LEAF_KEYS.has(entry.leafShape)) return true;
  return false;
}

/** Whether a shape (or any child in its `groupedShapes` or `edgeTreatmentHistory` tree) holds a vase that needs `vase-pattern-maps.mjs`. */
export function shapeNeedsVasePatternMaps(shape: unknown): boolean {
  if (!shape || typeof shape !== "object") return false;
  const item = shape as { kind?: unknown; vase?: unknown; groupedShapes?: unknown; edgeTreatmentHistory?: unknown };
  if (item.kind === "vase" && vaseNeedsPatternMaps(item.vase)) return true;
  if (Array.isArray(item.groupedShapes)) {
    for (const child of item.groupedShapes) if (shapeNeedsVasePatternMaps(child)) return true;
  }
  if (Array.isArray(item.edgeTreatmentHistory)) {
    for (const entry of item.edgeTreatmentHistory) {
      if (entry && typeof entry === "object" && shapeNeedsVasePatternMaps((entry as { before?: unknown }).before)) return true;
    }
  }
  return false;
}

/** Whether any shape in the list (recursively through groups) needs `vase-pattern-maps.mjs`. */
export function shapesNeedVasePatternMaps(shapes: readonly unknown[] | null | undefined): boolean {
  if (!shapes?.length) return false;
  for (const shape of shapes) if (shapeNeedsVasePatternMaps(shape)) return true;
  return false;
}

/** Whether any snapshot in an editor history list needs `vase-pattern-maps.mjs`. */
export function historyNeedsVasePatternMaps(history: readonly { shapes?: readonly unknown[] }[] | null | undefined): boolean {
  if (!history?.length) return false;
  for (const entry of history) if (shapesNeedVasePatternMaps(entry?.shapes)) return true;
  return false;
}

/** Walks an arbitrary worker request payload to see if any contained shape or vase settings need `vase-pattern-maps.mjs`. */
export function valueNeedsVasePatternMaps(value: unknown, seen = new Set<object>()): boolean {
  if (!value || typeof value !== "object") return false;
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return false;
  if (seen.has(value)) return false;
  seen.add(value);
  if (Array.isArray(value)) {
    // Long lists are the numbers and triangles of a mesh, a million of them in a large import: no vase lies in there.
    const start = value[0];
    if (typeof start === "number" || (Array.isArray(start) && typeof start[0] === "number")) return false;
    for (const item of value) if (valueNeedsVasePatternMaps(item, seen)) return true;
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (obj.kind === "vase" && vaseNeedsPatternMaps(obj.vase)) return true;
  if (vaseNeedsPatternMaps(obj)) return true;
  for (const key of Object.keys(obj)) {
    const child = obj[key];
    if (child && typeof child === "object" && valueNeedsVasePatternMaps(child, seen)) return true;
  }
  return false;
}

/** Whether the maps chunk has already been loaded in this JS realm. */
export function vasePatternMapsReady(): boolean {
  return ready;
}

/** Loads `vase-pattern-maps.mjs` once (with `loadRepairing` for damaged cache files); clears the promise on failure so retry works. */
export function ensureVasePatternMaps(): Promise<void> {
  if (ready) return Promise.resolve();
  loading ??= loadRepairing(() => import("@/lib/vase/vase-patterns.mjs"))
    .then((patterns) => {
      if (patterns.patternMapsLoaded()) return;
      return patterns.loadPatternMaps(() => loadRepairing(() => import("@/lib/vase/vase-pattern-maps.mjs")));
    })
    .then(() => {
      ready = true;
    })
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

export async function ensureVasePatternMapsForShapes(shapes: readonly unknown[] | null | undefined): Promise<void> {
  if (!ready && shapesNeedVasePatternMaps(shapes)) await ensureVasePatternMaps();
}

export async function ensureVasePatternMapsForValue(value: unknown): Promise<void> {
  if (!ready && valueNeedsVasePatternMaps(value)) await ensureVasePatternMaps();
}

/** Subscribe to vase pattern chunk load failures triggered by background UI controls (inspector tiles / pattern picks). */
export function onVasePatternLoadError(listener: (error: unknown) => void): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

export function reportVasePatternLoadError(error: unknown): void {
  errorListeners.forEach((listener) => listener(error));
}

/** Test helper: resets the cached ready flag so tests can exercise unloaded state and retry. */
export function resetVasePatternMapsStateForTests(): void {
  ready = false;
  loading = null;
}
