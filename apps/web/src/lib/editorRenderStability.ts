import { useRef } from "react";
import { plateOfShape, type PlateWorkspace } from "@/lib/buildPlates";
import { displayShapeName, hasOwnShapeName } from "@/lib/shapeCatalog";
import { stepSourceForShape } from "@/lib/stepSource";
import type { WorkplaneShape } from "@/types/layerling";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyHandler = (...args: any[]) => any;

/**
 * Returns referentially stable wrapper functions for every defined handler in `handlers`
 * that always dispatch through the latest closure from the current render. Undefined
 * handlers stay `undefined` so conditional UI (such as optional toolbar buttons) updates
 * immediately when availability toggles, while memoized children skip re-renders when
 * only callback identities change and never hold stale closures over earlier `shapes`.
 */
export function useStableCallbacks<T extends Record<string, AnyHandler | undefined>>(handlers: T): T {
  const latestRef = useRef(handlers);
  latestRef.current = handlers;
  const cacheRef = useRef<Partial<Record<keyof T, AnyHandler>>>({});
  const stable = {} as T;
  for (const key of Object.keys(handlers) as Array<keyof T>) {
    if (handlers[key] === undefined) {
      stable[key] = undefined as T[keyof T];
    } else {
      let fn = cacheRef.current[key];
      if (!fn) {
        fn = (...args: unknown[]) => latestRef.current[key]?.(...args);
        cacheRef.current[key] = fn;
      }
      stable[key] = fn as T[keyof T];
    }
  }
  return stable;
}

export type ToolbarObjectEntry = { id: string; name: string; kind: string; hidden: boolean };

/**
 * Keeps the toolbar's command-search object summary referentially stable while shape
 * geometry/position changes without altering any object's id, shown name, kind, or hidden flag.
 */
export function useStableToolbarObjects(shapes: readonly WorkplaneShape[], language: string): readonly ToolbarObjectEntry[] {
  const prevRef = useRef<{ language: string; list: ToolbarObjectEntry[] }>({ language: "", list: [] });
  const prev = prevRef.current;
  if (prev.language === language && prev.list.length === shapes.length) {
    let same = true;
    for (let i = 0; i < shapes.length; i++) {
      const shape = shapes[i];
      const entry = prev.list[i];
      if (
        entry.id !== shape.id ||
        entry.kind !== shape.kind ||
        entry.hidden !== Boolean(shape.hidden) ||
        entry.name !== displayShapeName(shape)
      ) {
        same = false;
        break;
      }
    }
    if (same) return prev.list;
  }
  const next = shapes.map((shape) => ({
    id: shape.id,
    name: displayShapeName(shape),
    kind: shape.kind,
    hidden: Boolean(shape.hidden),
  }));
  prevRef.current = { language, list: next };
  return next;
}

/** Keeps a small string array referentially stable when its elements are unchanged. */
export function useStableStringArray(values: string[]): string[] {
  const prevRef = useRef<string[]>(values);
  const prev = prevRef.current;
  if (prev.length === values.length) {
    let same = true;
    for (let i = 0; i < values.length; i++) {
      if (prev[i] !== values[i]) {
        same = false;
        break;
      }
    }
    if (same) return prev;
  }
  prevRef.current = values;
  return values;
}

const exactBodyCache = new WeakMap<WorkplaneShape, boolean>();
function meshWritesExactly(shape: WorkplaneShape): boolean {
  let answer = exactBodyCache.get(shape);
  if (answer === undefined) {
    answer = stepSourceForShape(shape) !== "unsupported";
    exactBodyCache.set(shape, answer);
  }
  return answer;
}

/**
 * Returns true when two shape lists display identically in `ObjectListPanel` (and
 * `SelectionSetsSection`), including recursive group children and—when multiple build
 * plates are active—each top-level body's plate assignment.
 */
export function sameObjectListShapes(
  prev: readonly WorkplaneShape[] | undefined,
  next: readonly WorkplaneShape[] | undefined,
  plateWorkspace: PlateWorkspace | null,
): boolean {
  if (prev === next) return true;
  if (!prev || !next || prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    const a = prev[i];
    const b = next[i];
    if (a === b) continue;
    if (
      a.id !== b.id ||
      a.kind !== b.kind ||
      a.name !== b.name ||
      a.nameTyped !== b.nameTyped ||
      a.defaultNameOf !== b.defaultNameOf ||
      a.color !== b.color ||
      Boolean(a.hole) !== Boolean(b.hole) ||
      Boolean(a.hidden) !== Boolean(b.hidden) ||
      Boolean(a.locked) !== Boolean(b.locked) ||
      Boolean(a.shapeLocked) !== Boolean(b.shapeLocked) ||
      a.listFolder !== b.listFolder ||
      a.groupOperation !== b.groupOperation ||
      Boolean(a.importedMesh) !== Boolean(b.importedMesh) ||
      displayShapeName(a) !== displayShapeName(b) ||
      hasOwnShapeName(a) !== hasOwnShapeName(b)
    ) {
      return false;
    }
    if (a.kind === "mesh" && meshWritesExactly(a) !== meshWritesExactly(b)) return false;
    if (plateWorkspace && plateOfShape(plateWorkspace, a) !== plateOfShape(plateWorkspace, b)) return false;
    if (!sameObjectListShapes(a.groupedShapes, b.groupedShapes, null)) return false;
  }
  return true;
}

/**
 * Keeps the `shapes` array passed to `ObjectListPanel` referentially stable across
 * drags that only change geometry/position without affecting anything the list displays.
 */
export function useStableObjectListShapes(
  shapes: WorkplaneShape[],
  plateWorkspace: PlateWorkspace | null,
  language: string,
): WorkplaneShape[] {
  const prevRef = useRef<{ shapes: WorkplaneShape[]; plateWorkspace: PlateWorkspace | null; language: string } | null>(null);
  const prev = prevRef.current;
  if (
    prev &&
    prev.language === language &&
    prev.plateWorkspace === plateWorkspace &&
    sameObjectListShapes(prev.shapes, shapes, plateWorkspace)
  ) {
    return prev.shapes;
  }
  prevRef.current = { shapes, plateWorkspace, language };
  return shapes;
}

export type PlateBarEntry = { label: string; name: string; bodies: number; overhangs: number; hidden: boolean };

/** Keeps `PlateBar`'s plate summaries referentially stable while bodies move without changing counts, overhangs or visibility. */
export function useStablePlateBarPlates<T extends PlateBarEntry>(plates: readonly T[]): readonly T[] {
  const prevRef = useRef<readonly T[]>(plates);
  const prev = prevRef.current;
  if (prev.length === plates.length) {
    let same = true;
    for (let i = 0; i < plates.length; i++) {
      const a = prev[i];
      const b = plates[i];
      if (a.label !== b.label || a.name !== b.name || a.bodies !== b.bodies || a.overhangs !== b.overhangs || a.hidden !== b.hidden) {
        same = false;
        break;
      }
    }
    if (same) return prev;
  }
  prevRef.current = plates;
  return plates;
}
