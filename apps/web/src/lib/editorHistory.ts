import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { plainHistoryShapes, relievedHistoryEntries, type HistoryReliefAdoption } from "@/lib/historyMeshRelief";
import { normalizeNotes, notesSignature } from "@/lib/workplaneNotes";
import {
  horizontalPlacementWorkplane,
  normalizePlacementWorkplane,
  placementWorkplaneFingerprint,
  placementWorkplaneIsBase,
  type PlacementWorkplane,
} from "@/lib/placementWorkplane";
import { MAX_BUILD_PLATES, normalizePlateNames, normalizePlatesPerRow } from "@/lib/buildPlateNames";
import {
  COMPACT_RESOURCE_KEYS,
  COMPACT_STRING_KEYS,
  objectResourceSignature,
  resourceSignatureCache,
  signatureFromSerialized,
  stringResourceSignature,
  stringSignatureEpoch,
} from "@/lib/resourceSignature";

export { forgetStringSignatures, immutableResourceFingerprint } from "@/lib/resourceSignature";
export { notesForHistoryIndex } from "@/lib/workplaneNotes";

export const MAX_EDITOR_HISTORY_ENTRIES = 5000;
export type EditorHistoryExportLimit = "unlimited" | number;

export type EditorHistoryEntry = {
  shapes: WorkplaneShape[];
  selectedIds: string[];
  /**
   * Die Notizen dieses Standes. Sie liegen im selben Eintrag wie die Koerper,
   * damit Rueckgaengig sie mitnimmt und jeder Weg, der schon einen Verlauf
   * traegt - Projektspeicher, Paketformat -, sie ohne Zutun mittraegt.
   */
  notes?: WorkplaneNote[];
  /**
   * Die Arbeitsebene dieses Standes, damit auch das Setzen oder Zuruecksetzen
   * einer Arbeitsebene rueckgaengig gemacht werden kann.
   */
  placementWorkplane?: PlacementWorkplane;
  /**
   * What this step did to the build plates (their names, which also give their count), for the steps that change
   * them together with the bodies: moving or removing a plate, moving bodies onto a new one, arranging on plates.
   * Undo puts `before` back, Redo `after`. A step without it leaves the plates as they are, as every step did before
   * (Antigravity round 24): plates added or renamed on their own are no steps.
   */
  plateChange?: HistoryPlateChange;
  /**
   * Wann dieser Stand entstanden ist, in Millisekunden seit 1970. Neue Staende
   * bekommen die Zeit beim Anlegen; aeltere Projekte tragen sie nicht, und der
   * Verlaufsblick zeigt dann nur die Nummer des Standes.
   */
  at?: number;
  fingerprint: string;
  estimatedBytes: number;
};

export type EditorHistoryState = {
  entries: EditorHistoryEntry[];
  index: number;
};

/**
 * How the plates lie: their size and how many stand in a row (undefined for all in one row). A step that changes it
 * moves the bodies on the later plates with their plates, so Undo puts it back with them (Antigravity round 37).
 */
export type HistoryPlateLayout = { width: number; depth: number; perRow?: number };

/**
 * The plate names before and after a step; an empty list is the one plate without a name. `layoutBefore` and
 * `layoutAfter` are there when the step also changed how the plates lie.
 */
export type HistoryPlateChange = { before: string[]; after: string[]; layoutBefore?: HistoryPlateLayout; layoutAfter?: HistoryPlateLayout };

function plateNameList(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  const names = normalizePlateNames(value);
  return names ? [...names] : [];
}

function plateLayout(value: unknown): HistoryPlateLayout | null {
  if (!value || typeof value !== "object") return null;
  const { width, depth, perRow } = value as { width?: unknown; depth?: unknown; perRow?: unknown };
  if (typeof width !== "number" || typeof depth !== "number" || !(width > 0) || !(depth > 0) || !Number.isFinite(width) || !Number.isFinite(depth)) return null;
  const row = normalizePlatesPerRow(perRow);
  return row ? { width, depth, perRow: row } : { width, depth };
}

function sameLayout(a: HistoryPlateLayout, b: HistoryPlateLayout): boolean {
  return a.width === b.width && a.depth === b.depth && a.perRow === b.perRow;
}

/** A step's plate change as stored, or undefined when it is none or cannot be read. */
export function normalizeHistoryPlateChange(value: unknown): HistoryPlateChange | undefined {
  if (!value || typeof value !== "object") return undefined;
  const before = plateNameList((value as { before?: unknown }).before);
  const after = plateNameList((value as { after?: unknown }).after);
  if (!before || !after) return undefined;
  const layoutBefore = plateLayout((value as { layoutBefore?: unknown }).layoutBefore);
  const layoutAfter = plateLayout((value as { layoutAfter?: unknown }).layoutAfter);
  const layoutChanged = Boolean(layoutBefore && layoutAfter && !sameLayout(layoutBefore, layoutAfter));
  const namesChanged = before.join("\0") !== after.join("\0") || before.length !== after.length;
  if (!namesChanged && !layoutChanged) return undefined;
  return layoutChanged ? { before, after, layoutBefore: layoutBefore!, layoutAfter: layoutAfter! } : { before, after };
}

/** The plate change of a step from the names before and after it; undefined when the plates stayed as they were. */
export function historyPlateChange(before: readonly string[] | undefined, after: readonly string[] | undefined): HistoryPlateChange | undefined {
  return normalizeHistoryPlateChange({ before: before ? [...before] : [], after: after ? [...after] : [] });
}

type PlateLayoutWorkspace = { width: number; depth: number; plates?: readonly string[]; platesPerRow?: number };

/** How the plates of this workspace lie. */
export function historyPlateLayout(workspace: PlateLayoutWorkspace): HistoryPlateLayout {
  return workspace.platesPerRow ? { width: workspace.width, depth: workspace.depth, perRow: workspace.platesPerRow } : { width: workspace.width, depth: workspace.depth };
}

/** The plate change of a step that changed how the plates lie (another plate size, other rows), names included. */
export function historyPlateLayoutChange(before: PlateLayoutWorkspace, after: PlateLayoutWorkspace): HistoryPlateChange | undefined {
  return normalizeHistoryPlateChange({
    before: before.plates ? [...before.plates] : [],
    after: after.plates ? [...after.plates] : [],
    layoutBefore: historyPlateLayout(before),
    layoutAfter: historyPlateLayout(after),
  });
}

/** The entry with this plate change, or the entry itself without one. */
export function withHistoryPlateChange(entry: EditorHistoryEntry, change: HistoryPlateChange | undefined): EditorHistoryEntry {
  const normalized = normalizeHistoryPlateChange(change);
  return normalized ? { ...entry, plateChange: normalized } : entry;
}

/**
 * The plate names after going from state `from` to state `to` of the history, starting from `current` (the names now):
 * back, the `before` of the earliest step taken back that changed the plates; forward, the `after` of the latest step
 * done again that did. `changed` is false when no step on the way touched the plates.
 */
export function platesAcrossHistory(
  entries: readonly Pick<EditorHistoryEntry, "plateChange">[],
  from: number,
  to: number,
  current: readonly string[] | undefined,
): { plates: string[] | undefined; changed: boolean; layout?: HistoryPlateLayout } {
  let found: string[] | undefined;
  let layout: HistoryPlateLayout | undefined;
  if (to < from) {
    for (let index = from; index > to; index -= 1) {
      const change = normalizeHistoryPlateChange(entries[index]?.plateChange);
      if (change) found = change.before;
      if (change?.layoutBefore) layout = change.layoutBefore;
    }
  } else {
    for (let index = from + 1; index <= to; index += 1) {
      const change = normalizeHistoryPlateChange(entries[index]?.plateChange);
      if (change) found = change.after;
      if (change?.layoutAfter) layout = change.layoutAfter;
    }
  }
  if (!found) return { plates: current ? [...current] : undefined, changed: false };
  return { plates: normalizePlateNames(found), changed: true, ...(layout ? { layout } : {}) };
}

/**
 * The workspace as state `to` of the history had it, going there from state `from` with `workspace` now: its plate
 * names and, when a step on the way changed them, how its plates lay (size and rows). For the History view and Undo.
 */
export function workspaceAcrossHistory<W extends PlateLayoutWorkspace>(
  entries: readonly Pick<EditorHistoryEntry, "plateChange">[],
  from: number,
  to: number,
  workspace: W,
): W {
  const result = platesAcrossHistory(entries, from, to, workspace.plates);
  const next = { ...workspace, plates: result.plates };
  if (!result.layout) return next;
  return { ...next, width: result.layout.width, depth: result.layout.depth, platesPerRow: result.layout.perRow };
}

/**
 * Undo and Redo across `from` to `to`: the workspace they put back, or null when no step on the way changed the plates,
 * and whether the view is to follow the active plate. It follows only when plates go away (#2849): the plate it looked
 * at may be gone, while a step that keeps or adds plates leaves the view where it is.
 */
export function workspaceAcrossHistoryFollow<W extends PlateLayoutWorkspace>(
  entries: readonly Pick<EditorHistoryEntry, "plateChange">[],
  from: number,
  to: number,
  workspace: W,
): { workspace: W; viewFollows: boolean } | null {
  if (!platesAcrossHistory(entries, from, to, workspace.plates).changed) return null;
  const restored = workspaceAcrossHistory(entries, from, to, workspace);
  const count = (plates: readonly unknown[] | undefined) => Math.max(1, Math.min(MAX_BUILD_PLATES, plates?.length ?? 1));
  return { workspace: restored, viewFollows: count(restored.plates) < count(workspace.plates) };
}

/**
 * Before states are deleted from the history: the plate change of a deleted step goes to the next step that stays, so
 * Undo over the gap still puts the plates back (a step that stays and changed them too keeps its own `after`). A
 * deleted step with no step after it that stays takes its change along. The list given is not changed.
 */
export function historyWithPlateChangesFolded(entries: EditorHistoryEntry[], removed: Iterable<number>): EditorHistoryEntry[] {
  const gone = new Set(removed);
  let carried: HistoryPlateChange | undefined;
  let result: EditorHistoryEntry[] | null = null;
  entries.forEach((entry, index) => {
    const own = normalizeHistoryPlateChange(entry.plateChange);
    if (gone.has(index)) {
      if (own) {
        carried = {
          before: carried?.before ?? own.before,
          after: own.after,
          layoutBefore: carried?.layoutBefore ?? own.layoutBefore,
          layoutAfter: own.layoutAfter ?? carried?.layoutAfter,
        };
      }
      return;
    }
    if (!carried) return;
    const merged = normalizeHistoryPlateChange({
      before: carried.before,
      after: own?.after ?? carried.after,
      layoutBefore: carried.layoutBefore ?? own?.layoutBefore,
      layoutAfter: own?.layoutAfter ?? carried.layoutAfter,
    });
    carried = undefined;
    result ??= entries.slice();
    const next: EditorHistoryEntry = { ...entry };
    if (merged) next.plateChange = merged;
    else delete next.plateChange;
    result[index] = next;
  });
  return result ?? entries;
}

/**
 * Plates written outside the history (a plate added, a plate renamed): the latest step up to `index` that changed the
 * plates now leaves them as they are written. Otherwise Redo across that step put back its own older names: the added
 * plate was gone, a body on it fell onto the plate before, and a new name was lost (Discussion #2849). Undo is as
 * before, as it goes back to the step's `before`. Without such a step nothing changes: Undo and Redo leave the plates.
 */
export function historyWithPlatesWritten(entries: EditorHistoryEntry[], index: number, plates: readonly string[] | undefined): EditorHistoryEntry[] {
  const names = normalizePlateNames(plates ? [...plates] : []) ?? [];
  const sameNames = (list: readonly string[] | undefined) => {
    const normalized = normalizePlateNames(list ? [...list] : []) ?? [];
    return normalized.length === names.length && normalized.every((name, i) => name === names[i]);
  };
  let result: EditorHistoryEntry[] | null = null;
  const amend = (at: number, change: HistoryPlateChange) => {
    result ??= entries.slice();
    const amended: EditorHistoryEntry = { ...result[at] };
    delete amended.plateChange;
    result[at] = withHistoryPlateChange(amended, change);
  };
  for (let at = Math.min(index, entries.length - 1); at >= 0; at -= 1) {
    const change = normalizeHistoryPlateChange(entries[at]?.plateChange);
    if (!change) continue;
    if (!sameNames(change.after)) amend(at, { ...change, after: [...names] });
    break;
  }
  // When written at an undone state, the earliest later plate step starts from these plates too, so Redo and Undo back
  // does not put the older names back.
  for (let at = Math.max(0, index + 1); at < entries.length; at += 1) {
    const change = normalizeHistoryPlateChange(entries[at]?.plateChange);
    if (!change) continue;
    if (!sameNames(change.before)) amend(at, { ...change, before: [...names] });
    break;
  }
  return result ?? entries;
}

/**
 * A plate layout change written outside the history (e.g. changing `platesPerRow` on one plate or between
 * values that lay the current plates identically): amend the nearest plate-changing step before and after `index`
 * so Undo still puts back the layout earlier steps depended on and Redo keeps the written layout.
 */
export function historyWithPlateLayoutWritten(
  entries: EditorHistoryEntry[],
  index: number,
  before: PlateLayoutWorkspace,
  after: PlateLayoutWorkspace,
): EditorHistoryEntry[] {
  const layoutBefore = historyPlateLayout(before);
  const layoutAfter = historyPlateLayout(after);
  if (sameLayout(layoutBefore, layoutAfter)) return entries;
  let result: EditorHistoryEntry[] | null = null;
  const amend = (at: number, change: HistoryPlateChange) => {
    result ??= entries.slice();
    const amended: EditorHistoryEntry = { ...result[at] };
    delete amended.plateChange;
    result[at] = withHistoryPlateChange(amended, change);
  };
  for (let at = Math.min(index, entries.length - 1); at >= 0; at -= 1) {
    const change = normalizeHistoryPlateChange(entries[at]?.plateChange);
    if (!change) continue;
    const prevBefore = change.layoutBefore ?? layoutBefore;
    if (!change.layoutAfter || !sameLayout(change.layoutAfter, layoutAfter)) {
      amend(at, { ...change, layoutBefore: prevBefore, layoutAfter });
    }
    break;
  }
  for (let at = Math.max(0, index + 1); at < entries.length; at += 1) {
    const change = normalizeHistoryPlateChange(entries[at]?.plateChange);
    if (!change) continue;
    const nextAfter = change.layoutAfter ?? layoutBefore;
    if (!change.layoutBefore || !sameLayout(change.layoutBefore, layoutAfter)) {
      amend(at, { ...change, layoutBefore: layoutAfter, layoutAfter: nextAfter });
    }
    break;
  }
  return result ?? entries;
}

function shapeHasCompactResource(shape: WorkplaneShape): boolean {
  if (
    (shape.cadDisplayEdges !== undefined && shape.cadDisplayEdges !== null)
    || (shape.edgeTreatmentHistory !== undefined && shape.edgeTreatmentHistory !== null)
    || (shape.imagePlate !== undefined && shape.imagePlate !== null)
    || (shape.importedMesh !== undefined && shape.importedMesh !== null)
    || (shape.sketchProfile !== undefined && shape.sketchProfile !== null)
    || (typeof shape.cadBrep === "string" && shape.cadBrep.length > 0)
  ) {
    return true;
  }
  const children = shape.groupedShapes;
  if (children) {
    for (let i = 0; i < children.length; i += 1) {
      if (shapeHasCompactResource(children[i])) return true;
    }
  }
  return false;
}

type ShapeSerialization = {
  json: string;
  objects?: Array<{ value: object; refKey: string; bytes: number }>;
  strings?: Array<{ value: string; refKey: string; bytes: number }>;
  stringEpoch?: number;
};

const MAX_KEPT_SERIALIZATION = 16_384;
const shapeSerializations = new WeakMap<WorkplaneShape, ShapeSerialization>();

function serializeCanonicalShape(shape: WorkplaneShape): ShapeSerialization {
  const epoch = stringSignatureEpoch();
  const cached = shapeSerializations.get(shape);
  if (cached && (cached.stringEpoch === undefined || cached.stringEpoch === epoch)) return cached;
  let result: ShapeSerialization;
  if (!shapeHasCompactResource(shape)) {
    result = { json: JSON.stringify(shape) };
  } else {
    const objects: Array<{ value: object; refKey: string; bytes: number }> = [];
    const strings: Array<{ value: string; refKey: string; bytes: number }> = [];
    const json = JSON.stringify(shape, (key, value: unknown) => {
      if (COMPACT_RESOURCE_KEYS.has(key) && value !== null && typeof value === "object") {
        const signature = objectResourceSignature(value);
        objects.push({ value, refKey: `${key}:${signature.fingerprint}`, bytes: signature.estimatedBytes });
        return { $resource: key, fingerprint: signature.fingerprint };
      }
      if (COMPACT_STRING_KEYS.has(key) && typeof value === "string" && value.length > 0) {
        const signature = stringResourceSignature(value);
        strings.push({ value, refKey: `${key}:${signature.fingerprint}`, bytes: signature.estimatedBytes });
        return { $resource: key, fingerprint: signature.fingerprint };
      }
      return value;
    });
    result = {
      json,
      objects: objects.length ? objects : undefined,
      strings: strings.length ? strings : undefined,
      stringEpoch: strings.length ? epoch : undefined,
    };
  }
  // A long text (painted strokes, an own picture) is made again each time: kept for every undo step, each version of
  // the body held a copy of its own.
  if (result.json.length <= MAX_KEPT_SERIALIZATION) shapeSerializations.set(shape, result);
  return result;
}

type SceneAnalysis = {
  signature: { fingerprint: string; estimatedBytes: number };
  sceneBytes: number;
  resources: Map<string, number>;
};

function analyzeScene(shapes: WorkplaneShape[]): SceneAnalysis {
  const canonical = canonicalShapeList(shapes);
  const resources = new Map<string, number>();
  const countedObjects = new Set<object>();
  const countedStrings = new Set<string>();
  let resourceBytes = 0;
  const parts = new Array<string>(canonical.length);
  for (let i = 0; i < canonical.length; i += 1) {
    const entry = serializeCanonicalShape(canonical[i]);
    parts[i] = entry.json;
    if (entry.objects) {
      for (let j = 0; j < entry.objects.length; j += 1) {
        const item = entry.objects[j];
        if (!countedObjects.has(item.value)) {
          countedObjects.add(item.value);
          resourceBytes += item.bytes;
        }
        resources.set(item.refKey, item.bytes);
      }
    }
    if (entry.strings) {
      for (let j = 0; j < entry.strings.length; j += 1) {
        const item = entry.strings[j];
        if (!countedStrings.has(item.value)) {
          countedStrings.add(item.value);
          resourceBytes += item.bytes;
        }
        resources.set(item.refKey, item.bytes);
      }
    }
  }
  const serialized = `[${parts.join(",")}]`;
  const signature = signatureFromSerialized(serialized);
  return {
    signature: {
      fingerprint: signature.fingerprint,
      estimatedBytes: signature.estimatedBytes + resourceBytes,
    },
    sceneBytes: signature.estimatedBytes,
    resources,
  };
}

export function serializedSceneSignature(shapes: WorkplaneShape[]) {
  return analyzeScene(shapes).signature;
}

function cachedSceneEntry(shapes: WorkplaneShape[]) {
  const known = sceneSignatures.get(shapes);
  if (known && known.shapes.length === shapes.length && known.shapes.every((shape, index) => shape === shapes[index])) return known;
  return undefined;
}

/**
 * What a state of the history holds, as the stored design keeps it: the scene itself, written once per state, and the
 * large parts (meshes, exact bodies, sketch profiles, picture plates) that are stored once however many states share
 * them, each under its fingerprint with its estimated size. The History view counts with it what deleting a step
 * would free (memory 14.11.2026, after #1728).
 */
export function historyEntryResources(shapes: WorkplaneShape[]): { sceneBytes: number; resources: Map<string, number> } {
  const known = cachedSceneEntry(shapes);
  if (known) return { sceneBytes: known.sceneBytes, resources: new Map(known.resources) };
  const canonical = canonicalShapeList(shapes);
  if (canonical !== shapes) {
    const knownCanonical = cachedSceneEntry(canonical);
    if (knownCanonical) return { sceneBytes: knownCanonical.sceneBytes, resources: new Map(knownCanonical.resources) };
  }
  const resources = new Map<string, number>();
  let charCount = 2 + Math.max(0, canonical.length - 1);
  for (let i = 0; i < canonical.length; i += 1) {
    const entry = serializeCanonicalShape(canonical[i]);
    charCount += entry.json.length;
    if (entry.objects) {
      for (let j = 0; j < entry.objects.length; j += 1) {
        const item = entry.objects[j];
        resources.set(item.refKey, item.bytes);
      }
    }
    if (entry.strings) {
      for (let j = 0; j < entry.strings.length; j += 1) {
        const item = entry.strings[j];
        resources.set(item.refKey, item.bytes);
      }
    }
  }
  return { sceneBytes: charCount * 2, resources };
}

/**
 * The lists of shapes known to be canonical already, and the signature worked out for a list. One change of
 * the design went through canonicalizeShape and the fingerprint three or four times - for the history step,
 * for the save and again when the page handed the same list back - each walking every body and every part
 * of every group. A list is never changed once it is a state of the design, so what was worked out for it
 * holds; the signature is kept with the shapes it was made of and counts only while the list still holds
 * those very shapes.
 */
const canonicalShapeLists = new WeakSet<readonly WorkplaneShape[]>();
const canonicalListByInput = new WeakMap<readonly WorkplaneShape[], { snapshot: WorkplaneShape[]; canonical: WorkplaneShape[] }>();
const sceneSignatures = new WeakMap<readonly WorkplaneShape[], { shapes: WorkplaneShape[]; signature: ReturnType<typeof serializedSceneSignature>; sceneBytes: number; resources: Map<string, number> }>();

/** The shapes in their canonical form; the list itself when it is known to be canonical. */
export function canonicalShapeList(shapes: WorkplaneShape[]): WorkplaneShape[] {
  if (canonicalShapeLists.has(shapes)) return shapes;
  const cached = canonicalListByInput.get(shapes);
  if (cached && cached.snapshot.length === shapes.length && cached.snapshot.every((shape, index) => shape === shapes[index])) {
    return cached.canonical;
  }
  const canonical = shapes.map(canonicalizeShape);
  canonicalShapeLists.add(canonical);
  canonicalListByInput.set(shapes, { snapshot: [...shapes], canonical });
  return canonical;
}

function sceneSignature(shapes: WorkplaneShape[]) {
  const known = cachedSceneEntry(shapes);
  if (known) return known.signature;
  const canonical = canonicalShapeList(shapes);
  if (canonical !== shapes) {
    const knownCanonical = cachedSceneEntry(canonical);
    if (knownCanonical) {
      sceneSignatures.set(shapes, { shapes: [...shapes], signature: knownCanonical.signature, sceneBytes: knownCanonical.sceneBytes, resources: knownCanonical.resources });
      return knownCanonical.signature;
    }
  }
  const analysis = analyzeScene(canonical);
  const entry = { shapes: [...canonical], ...analysis };
  sceneSignatures.set(canonical, entry);
  if (canonical !== shapes) {
    sceneSignatures.set(shapes, { shapes: [...shapes], ...analysis });
  }
  return analysis.signature;
}

/**
 * What lets a stand-in of the history (historyMeshRelief.ts) count as the mesh it stands for: the same fingerprint
 * without reading its numbers, and a list of shapes holding stand-ins as canonical as the one it was made of.
 */
const meshAdoptions: Array<HistoryReliefAdoption["mesh"]> = [];

/**
 * Lets another cache count a stand-in (or the plain mesh made of one) as the mesh it stands for. The project file
 * registers its encoded mesh payloads here (lylProject.ts): without it the first save after a large mesh was kept
 * smaller encoded and hashed the whole mesh again from the stand-in's numbers. Registered from there, as this file
 * is loaded where the project file's code is not.
 */
export function onHistoryMeshAdoption(adopt: HistoryReliefAdoption["mesh"]) {
  if (!meshAdoptions.includes(adopt)) meshAdoptions.push(adopt);
}

const historyReliefAdoption: HistoryReliefAdoption = {
  mesh: (from, to) => {
    if (!resourceSignatureCache.has(to)) resourceSignatureCache.set(to, objectResourceSignature(from));
    for (const adopt of meshAdoptions) adopt(from, to);
  },
  resource: (from, to) => {
    if (!resourceSignatureCache.has(to)) resourceSignatureCache.set(to, objectResourceSignature(from));
  },
  shapes: (from, to) => {
    if (canonicalShapeLists.has(from)) canonicalShapeLists.add(to);
    const known = cachedSceneEntry(from);
    if (known) {
      sceneSignatures.set(to, { shapes: [...to], signature: known.signature, sceneBytes: known.sceneBytes, resources: known.resources });
    }
  },
};

/**
 * The shapes of a history entry as the design works on them: a large mesh that an old step keeps smaller
 * (historyMeshRelief.ts) comes back as the plain mesh. Undo, Redo and the History view read an entry this way.
 */
export function historyEntryShapes(entry: Pick<EditorHistoryEntry, "shapes"> | undefined): WorkplaneShape[] {
  return plainHistoryShapes(entry?.shapes ?? [], historyReliefAdoption.mesh, historyReliefAdoption.resource);
}

/**
 * The history with plain meshes in the step the design stands at. After Undo far back that step still holds a
 * stand-in, and who takes the design's shapes from the history (the start page's cache, for a copy of the design)
 * would put the stand-in into the design in use. The entry made for it is kept weakly, so the same history gives the
 * same entry while someone holds it, and the plain mesh goes when nobody does.
 */
const plainCurrentEntries = new WeakMap<object, WeakRef<EditorHistoryEntry>>();
function withPlainCurrentEntry(state: EditorHistoryState): EditorHistoryState {
  const entry = state.entries[state.index];
  if (!entry) return state;
  const known = plainCurrentEntries.get(entry)?.deref();
  let plain = known;
  if (!plain) {
    const shapes = historyEntryShapes(entry);
    if (shapes === entry.shapes) return state;
    historyReliefAdoption.shapes(entry.shapes, shapes);
    plain = { ...entry, shapes };
    plainCurrentEntries.set(entry, new WeakRef(plain));
  }
  const entries = state.entries.slice();
  entries[state.index] = plain;
  return { entries, index: state.index };
}

export function projectShapesFingerprint(shapes: WorkplaneShape[]) {
  return sceneSignature(shapes).fingerprint;
}

/** Whether a body changed in nothing but its paint: a stroke more on it (Audit gp35-27). */
export function sameButForPaint(before: WorkplaneShape, now: WorkplaneShape) {
  const unpainted = (shape: WorkplaneShape) => projectShapesFingerprint([{ ...shape, paint: undefined }]);
  return before === now || unpainted(before) === unpainted(now);
}

/** What says nothing about the form or the place of a body: its name, colours, folder, locks and how it is shown. */
const LOOKS_ONLY: Partial<WorkplaneShape> = {
  name: "body", nameTyped: undefined, defaultNameOf: undefined, color: "#000000", paint: undefined, listFolder: undefined, locked: false, shapeLocked: undefined,
  transparent: undefined, finish: undefined, pinnedSizes: undefined, pinnedSelections: undefined,
};

/**
 * Whether bodies are still the same for work that only reads them (a test piece, a jig, a cutter made from them): one
 * renamed, coloured, filed or locked meanwhile is not a changed one. What goes back in their place compares all of it
 * (projectShapesFingerprint), or such a change would be taken back.
 */
export function sameBodies(before: readonly WorkplaneShape[], now: readonly WorkplaneShape[]) {
  const bare = (shape: WorkplaneShape): WorkplaneShape => ({ ...shape, ...LOOKS_ONLY, ...(shape.groupedShapes ? { groupedShapes: shape.groupedShapes.map(bare) } : {}) });
  return before.length === now.length && (before.every((shape, index) => shape === now[index]) || projectShapesFingerprint(before.map(bare)) === projectShapesFingerprint(now.map(bare)));
}

/** Koerper, Notizen und Arbeitsebene in einem Fingerabdruck - ein Stand ist alles zusammen. */
function sceneFingerprint(shapeFingerprint: string, notes: WorkplaneNote[], workplane?: PlacementWorkplane) {
  const text = notesSignature(notes);
  const base = text ? `${shapeFingerprint}#${signatureFromSerialized(text).fingerprint}` : shapeFingerprint;
  if (!workplane || placementWorkplaneIsBase(workplane)) {
    return base;
  }
  return `${base}@${placementWorkplaneFingerprint(workplane)}`;
}

/**
 * Der Fingerabdruck dessen, was in einem Entwurf steht. Wer nur wissen will, ob
 * sich die Koerper geaendert haben, nimmt `projectShapesFingerprint`; wer
 * entscheidet, **ob gespeichert werden muss**, nimmt diesen hier - eine getippte
 * Notiz oder gewechselte Arbeitsebene ist eine Aenderung.
 */
export function projectSceneFingerprint(shapes: WorkplaneShape[], notes: WorkplaneNote[] = [], workplane?: PlacementWorkplane) {
  return sceneFingerprint(
    projectShapesFingerprint(shapes),
    normalizeNotes(notes),
    workplane ? normalizePlacementWorkplane(workplane) : undefined,
  );
}

export function editorHistoryEntry(
  shapes: WorkplaneShape[],
  selectedIds: string[],
  notes: WorkplaneNote[] = [],
  workplane?: PlacementWorkplane,
  at?: number,
): EditorHistoryEntry {
  const canonicalShapes = canonicalShapeList(shapes);
  // Sets instead of a search per selected part (Antigravity, round 29): the first of each id stays, in its order.
  const present = new Set(canonicalShapes.map((shape) => shape.id));
  const seen = new Set<string>();
  const validSelection = selectedIds.filter((id) => {
    if (seen.has(id) || !present.has(id)) return false;
    seen.add(id);
    return true;
  });
  const canonicalNotes = normalizeNotes(notes);
  const normalizedWorkplane = workplane ? normalizePlacementWorkplane(workplane) : undefined;
  const signature = sceneSignature(canonicalShapes);
  // Die Notizen gehen in den Fingerabdruck ein, sonst haelt das Paketformat
  // zwei Staende, die sich nur in einer Notiz unterscheiden, fuer denselben und
  // legt sie zusammen - die Notiz waere dann beim naechsten Oeffnen weg.
  const noteText = notesSignature(canonicalNotes);
  const entry: EditorHistoryEntry = {
    shapes: canonicalShapes,
    selectedIds: validSelection,
    fingerprint: sceneFingerprint(signature.fingerprint, canonicalNotes, normalizedWorkplane),
    estimatedBytes: signature.estimatedBytes + noteText.length * 2 + (normalizedWorkplane ? 96 : 0),
  };
  if (canonicalNotes.length > 0) entry.notes = canonicalNotes;
  if (normalizedWorkplane && !placementWorkplaneIsBase(normalizedWorkplane)) {
    entry.placementWorkplane = normalizedWorkplane;
  }
  if (typeof at === "number" && Number.isFinite(at)) entry.at = at;
  return entry;
}

/**
 * Ein Stand des Verlaufs, so wie der Editor ihn braucht: Koerper, Auswahl,
 * Notizen, Arbeitsebene und die Hoehe, die zu ihr gehoert. Rueckgaengig,
 * Wiederherstellen und der Verlaufsblick lesen alle denselben Eintrag so.
 */
export type ResolvedHistoryState = {
  entry: EditorHistoryEntry;
  index: number;
  shapes: WorkplaneShape[];
  selectedIds: string[];
  notes: WorkplaneNote[];
  placementWorkplane: PlacementWorkplane;
  placementElevation: number;
};

export function historyStateAt(entries: EditorHistoryEntry[], requestedIndex: number): ResolvedHistoryState | null {
  if (entries.length === 0) return null;
  const index = Math.min(Math.max(0, Math.round(requestedIndex)), entries.length - 1);
  const entry = entries[index];
  const shapes = canonicalShapeList(historyEntryShapes(entry));
  const present = new Set(shapes.map((shape) => shape.id));
  const selectedIds = (entry?.selectedIds ?? []).filter((id) => present.has(id));
  const placementWorkplane = normalizePlacementWorkplane(entry?.placementWorkplane);
  const horizontal = Math.abs(placementWorkplane.normal.x) < 1e-6
    && Math.abs(placementWorkplane.normal.y - 1) < 1e-6
    && Math.abs(placementWorkplane.normal.z) < 1e-6;
  return {
    entry,
    index,
    shapes,
    selectedIds,
    notes: normalizeNotes(entry?.notes),
    placementWorkplane,
    placementElevation: horizontal ? placementWorkplane.origin.y : 0,
  };
}

/**
 * Der Verlauf eines Projekts, das aus einem frueheren Stand hervorgeht: alles
 * bis zu diesem Stand, nichts danach. Was hinter ihm lag, waere im neuen
 * Projekt ein Wiederherstellen in eine Zukunft, die es dort nie gab.
 */
export function editorHistoryBranch(
  entries: EditorHistoryEntry[],
  requestedIndex: number,
  limit: EditorHistoryExportLimit = "unlimited",
): EditorHistoryState {
  if (entries.length === 0) return { entries: [], index: 0 };
  const index = Math.min(Math.max(0, requestedIndex), entries.length - 1);
  return withPlainCurrentEntry(editorHistoryForExport(entries.slice(0, index + 1), index, limit));
}

/**
 * Jumps the current position of the history to `requestedIndex` without cutting
 * the list: steps jumped over stay for Redo (after jumping back) or Undo (after
 * jumping forward). Returns `changed: false` when already at that state or empty.
 */
export function jumpEditorHistoryState(
  entries: EditorHistoryEntry[],
  currentIndex: number,
  requestedIndex: number,
): EditorHistoryState & { changed: boolean; direction: -1 | 0 | 1 } {
  if (entries.length === 0) return { entries, index: 0, changed: false, direction: 0 };
  const from = Math.min(Math.max(0, Math.round(currentIndex)), entries.length - 1);
  const to = Math.min(Math.max(0, Math.round(requestedIndex)), entries.length - 1);
  if (to === from) return { entries, index: from, changed: false, direction: 0 };
  return { entries: relievedHistoryEntries(entries, to, historyReliefAdoption), index: to, changed: true, direction: to < from ? -1 : 1 };
}

/**
 * Die Arbeitsebene des Standes, auf den ein Verlauf gerade zeigt.
 */
export function workplaneForHistoryIndex(
  entries: EditorHistoryEntry[] | undefined,
  index: number | undefined,
  fallback?: PlacementWorkplane,
): PlacementWorkplane | undefined {
  if (!Array.isArray(entries) || entries.length === 0) return fallback;
  const bounded = Number.isInteger(index) ? Math.min(Math.max(0, index as number), entries.length - 1) : entries.length - 1;
  const found = entries[bounded]?.placementWorkplane;
  return found ? normalizePlacementWorkplane(found) : fallback;
}

export function boundedEditorHistory(entries: EditorHistoryEntry[], limit: EditorHistoryExportLimit = "unlimited") {
  return boundedEditorHistoryState(entries, entries.length - 1, limit).entries;
}

export function boundedEditorHistoryState(
  entries: EditorHistoryEntry[],
  requestedIndex: number,
  limit: EditorHistoryExportLimit = "unlimited",
): EditorHistoryState {
  if (entries.length === 0) return { entries: [], index: 0 };
  const index = Math.min(Math.max(0, requestedIndex), entries.length - 1);
  const retainedActions = limit === "unlimited"
    ? MAX_EDITOR_HISTORY_ENTRIES - 1
    : Math.min(MAX_EDITOR_HISTORY_ENTRIES - 1, Math.max(1, Math.round(limit)));
  const maxEntries = retainedActions + 1;
  if (entries.length <= maxEntries) return { entries, index };
  let start = Math.max(0, index - retainedActions);
  const end = Math.min(entries.length, start + maxEntries);
  if (end - start < maxEntries) start = Math.max(0, end - maxEntries);
  const bounded = entries.slice(start, end);
  return { entries: bounded, index: index - start };
}

/** How long a pause between two arrow-key presses may be and still count as one run (#370). */
export const KEY_RUN_GAP_MS = 1500;

/**
 * The last step an arrow key made: what it moved, when, and the history entry it left (#370).
 * A press that comes soon after, on the same thing, and while that entry is still the newest,
 * replaces the entry instead of adding one, so a run of presses is one step of the history.
 */
export type KeyRun = { key: string; at: number; entry: unknown };

export function continuesKeyRun(run: KeyRun | null, key: string, now: number, currentEntry: unknown, currentIsNewest: boolean) {
  return run !== null && run.key === key && currentIsNewest && currentEntry !== undefined && run.entry === currentEntry && now >= run.at && now - run.at <= KEY_RUN_GAP_MS;
}

/**
 * Puts a new state into the history after the current one. With `replaceCurrent` the newest entry
 * is replaced instead, for a run of arrow-key presses (#370); a run that ends where it started
 * leaves no entry at all.
 */
export function appendEditorHistorySnapshot(
  entries: EditorHistoryEntry[],
  requestedIndex: number,
  entry: EditorHistoryEntry,
  limit: EditorHistoryExportLimit = "unlimited",
  now: number = Date.now(),
  replaceCurrent = false,
) {
  const index = Math.min(Math.max(0, requestedIndex), Math.max(0, entries.length - 1));
  const current = entries[index];
  // A step that changed only the build plates (an empty plate removed or moved) is a step all the same: without it,
  // Undo past it would put back bodies on plates that are gone (Antigravity round 24, R2).
  if (current?.fingerprint === entry.fingerprint && !normalizeHistoryPlateChange(entry.plateChange)) {
    const selectionChanged = current.selectedIds.join("\0") !== entry.selectedIds.join("\0");
    return {
      entries: selectionChanged ? entries.map((candidate, candidateIndex) => candidateIndex === index ? { ...candidate, selectedIds: entry.selectedIds } : candidate) : entries,
      index,
      changed: false,
    };
  }

  // Ein neuer Stand bekommt seine Zeit hier, wo er in den Verlauf kommt - und
  // nur hier, damit ein Eintrag, der bloss verglichen wird, keine traegt.
  const stamped: EditorHistoryEntry = typeof entry.at === "number" && Number.isFinite(entry.at) ? entry : { ...entry, at: now };
  if (replaceCurrent && index > 0 && index === entries.length - 1) {
    const before = entries[index - 1];
    // The step replaced keeps what it did to the plates: one step from the plates before it to the ones after both.
    const replacedPlates = normalizeHistoryPlateChange(current?.plateChange);
    const ownPlates = normalizeHistoryPlateChange(stamped.plateChange);
    let replacing = stamped;
    if (replacedPlates) {
      const { plateChange: _own, ...rest } = stamped;
      void _own;
      replacing = withHistoryPlateChange(rest, {
        before: replacedPlates.before,
        after: ownPlates?.after ?? replacedPlates.after,
        layoutBefore: replacedPlates.layoutBefore ?? ownPlates?.layoutBefore,
        layoutAfter: ownPlates?.layoutAfter ?? replacedPlates.layoutAfter,
      });
    }
    // Back where the step before stood, and the plates too: no step is left.
    const nextEntries = before.fingerprint === entry.fingerprint && !replacing.plateChange
      ? entries.slice(0, index)
      : [...entries.slice(0, index), replacing];
    return { entries: nextEntries, index: nextEntries.length - 1, changed: true };
  }
  const bounded = boundedEditorHistory([...entries.slice(0, index + 1), stamped], limit);
  // Large meshes that only steps well behind this one still hold are kept smaller from here on (historyMeshRelief.ts).
  const nextEntries = relievedHistoryEntries(bounded, bounded.length - 1, historyReliefAdoption);
  return { entries: nextEntries, index: nextEntries.length - 1, changed: true };
}

/**
 * Whether a history entry holds these bodies, asked with the fingerprint of the bodies alone (`projectShapesFingerprint`):
 * an entry's fingerprint begins with it, and what may follow are its notes (`#`) and its workplane (`@`).
 */
export function historyEntryHoldsShapes(entry: Pick<EditorHistoryEntry, "fingerprint"> | undefined, shapesFingerprint: string) {
  const fingerprint = entry?.fingerprint;
  if (!fingerprint) return false;
  return fingerprint === shapesFingerprint || fingerprint.startsWith(`${shapesFingerprint}#`) || fingerprint.startsWith(`${shapesFingerprint}@`);
}

/**
 * The history to store with a design whose bodies are not yet the ones its current step holds (Discussion #1909).
 * A value set with the mouse wheel or the arrow keys in a field that still has the focus, or a drag held still, changes
 * the bodies at once, but its step is written only when the field is left or the pointer released. A save in between
 * - two seconds into such an interaction, on leaving the window, Ctrl+S - handed over bodies the history did not end
 * at, and a history that does not belong to the bodies is thrown away when a design is packed and when it is read
 * (`hydrateEditorHistoryState`): the stored design kept its newest state and lost every step before it. Closed or
 * reloaded with the field still in focus, it opened without a history.
 *
 * The state is put after the current step, as the step the interaction is about to leave; `current` is only asked
 * for when it is needed. The history given is not changed.
 */
export function historyWithUnfinishedState(
  entries: EditorHistoryEntry[],
  requestedIndex: number,
  shapesFingerprint: string,
  current: () => EditorHistoryEntry,
  limit: EditorHistoryExportLimit = "unlimited",
  now: number = Date.now(),
  expectedSceneFingerprint?: string,
): EditorHistoryState {
  const index = Math.min(Math.max(0, requestedIndex), Math.max(0, entries.length - 1));
  const matches = expectedSceneFingerprint !== undefined
    ? entries[index]?.fingerprint === expectedSceneFingerprint
    : historyEntryHoldsShapes(entries[index], shapesFingerprint);
  if (entries.length === 0 || matches) return { entries, index };
  const appended = appendEditorHistorySnapshot(entries, index, current(), limit, now);
  return { entries: appended.entries, index: appended.index };
}

/**
 * Every save and every project snapshot runs the whole history through
 * `hydrateEditorHistoryState`, and rebuilding an entry means serializing and
 * hashing all of its shapes. A design with a long history and many bodies spent
 * over half a second on that for states that had not changed since the last
 * save. An entry that is the same object, with the same parts, comes out the
 * same - so the result is remembered on the entry itself.
 */
const hydratedEntryCache = new WeakMap<object, {
  shapes: unknown;
  selectedIds: unknown;
  notes: unknown;
  placementWorkplane: unknown;
  plateChange: unknown;
  at: unknown;
  /** Only matters for an entry without a workplane of its own: the one it was read with. */
  inheritedWorkplane: string | null;
  result: EditorHistoryEntry;
}>();

const BASE_PLATE_WORKPLANE = horizontalPlacementWorkplane();

export function hydrateEditorHistoryState(
  currentShapes: WorkplaneShape[],
  storedEntries: EditorHistoryEntry[] | undefined,
  requestedIndex: number | undefined,
  limit: EditorHistoryExportLimit = "unlimited",
  currentNotes: WorkplaneNote[] = [],
  currentWorkplane?: PlacementWorkplane,
): EditorHistoryState {
  const fallback = editorHistoryEntry(currentShapes, [], currentNotes, currentWorkplane);
  if (!Array.isArray(storedEntries) || storedEntries.length === 0) {
    return { entries: [fallback], index: 0 };
  }

  try {
    const index = Number.isInteger(requestedIndex)
      ? Math.min(Math.max(0, requestedIndex as number), storedEntries.length - 1)
      : storedEntries.length - 1;
    // A step made on the base plate carries no workplane (editorHistoryEntry). It must not take the one the editor
    // is on now: a step before the one that set a face workplane came back as made on that face, was stored so,
    // and Undo no longer led back to the base plate. Only the step the design stands at is read with the current
    // workplane, or the history would not belong to the design; and a history stored before steps carried
    // workplanes at all, in which none has one, takes it for every step as it always did.
    const currentIsOffBase = currentWorkplane !== undefined && !placementWorkplaneIsBase(normalizePlacementWorkplane(currentWorkplane));
    const withoutWorkplanes = currentIsOffBase && !storedEntries.some((entry) => entry?.placementWorkplane);
    const currentFingerprint = currentWorkplane ? placementWorkplaneFingerprint(currentWorkplane) : "";
    const normalized = storedEntries.map((entry, entryIndex) => {
      const cacheable = entry !== null && typeof entry === "object";
      const cached = cacheable ? hydratedEntryCache.get(entry) : undefined;
      const takesCurrent = currentIsOffBase && (withoutWorkplanes || entryIndex === index);
      // The base plate stands in where a workplane was given but is not taken, so the entry is measured as before.
      const fallbackWorkplane = currentIsOffBase && !takesCurrent ? BASE_PLATE_WORKPLANE : currentWorkplane;
      const inherited = entry?.placementWorkplane ? null : takesCurrent ? currentFingerprint : currentWorkplane ? "base" : "";
      if (
        cached
        && cached.shapes === entry.shapes
        && cached.selectedIds === entry.selectedIds
        && cached.notes === entry.notes
        && cached.placementWorkplane === entry.placementWorkplane
        && cached.plateChange === entry.plateChange
        && cached.at === entry.at
        && cached.inheritedWorkplane === inherited
      ) {
        return cached.result;
      }
      // A step's plate change rides along; a history stored before steps carried one has none, and leaves the plates.
      const result = withHistoryPlateChange(editorHistoryEntry(
        Array.isArray(entry?.shapes) ? entry.shapes : [],
        Array.isArray(entry?.selectedIds) ? entry.selectedIds.filter((id): id is string => typeof id === "string") : [],
        normalizeNotes(entry?.notes),
        entry?.placementWorkplane ?? fallbackWorkplane,
        typeof entry?.at === "number" && Number.isFinite(entry.at) ? entry.at : undefined,
      ), normalizeHistoryPlateChange(entry?.plateChange));
      if (cacheable) {
        hydratedEntryCache.set(entry, {
          shapes: entry.shapes,
          selectedIds: entry.selectedIds,
          notes: entry.notes,
          placementWorkplane: entry.placementWorkplane,
          plateChange: entry.plateChange,
          at: entry.at,
          inheritedWorkplane: inherited,
          result,
        });
      }
      return result;
    });
    // A caller that knows no workplane (the start page building its cache from a loaded design) takes the one
    // the entry itself was recorded on; comparing it to the base plate threw away the whole history of any
    // design whose last step was made on a face workplane (#390).
    const stored = normalized[index];
    const expected = currentWorkplane === undefined && stored?.placementWorkplane
      ? editorHistoryEntry(currentShapes, [], currentNotes, stored.placementWorkplane)
      : fallback;
    if (stored?.fingerprint !== expected.fingerprint) {
      return { entries: [fallback], index: 0 };
    }

    const bounded = boundedEditorHistoryState(normalized, index, limit);
    const relieved = relievedHistoryEntries(bounded.entries, bounded.index, historyReliefAdoption);
    return withPlainCurrentEntry(relieved === bounded.entries ? bounded : { entries: relieved, index: bounded.index });
  } catch {
    return { entries: [fallback], index: 0 };
  }
}

export function editorHistoryForExport(
  entries: EditorHistoryEntry[],
  requestedIndex: number,
  limit: EditorHistoryExportLimit,
): EditorHistoryState {
  if (entries.length === 0) return { entries: [], index: 0 };
  const index = Math.min(Math.max(0, requestedIndex), entries.length - 1);
  if (limit === "unlimited") return { entries, index };
  const start = Math.max(0, index - limit);
  return {
    entries: entries.slice(start, index + 1),
    index: index - start,
  };
}
