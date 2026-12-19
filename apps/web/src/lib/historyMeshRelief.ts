import type { WorkplaneShape } from "@/types/layerling";

/*
 * A step of the history that left a new mesh in the design (Simplify mesh, above all) keeps that whole mesh: 34 MB
 * for half a million triangles, for every such step, up to the limit of the history. Steps that only move, turn or
 * size a mesh cost nothing, as they all share its numbers.
 *
 * So a large mesh that only steps well behind the current one still hold is kept smaller: every corner once, and
 * for each triangle the numbers of its three corners. That is a third of the size for a closed mesh, and the numbers
 * come back bit for bit. The mesh such a step holds is a stand-in that looks like the mesh it stands for; whoever
 * reads its `positions` gets the full list, made when asked for and let go again when nobody holds it. Saving, the
 * History view and everything else that reads old steps therefore need not know about it. The editor takes the
 * plain mesh back when it returns to such a step (plainHistoryShapes), so the design in use never works on a stand-in.
 *
 * Nothing stored changes: the fingerprint of a stand-in is that of its mesh (editorHistory.ts hands it over).
 */

type Mesh = NonNullable<WorkplaneShape["importedMesh"]>;

/** A mesh from this many numbers on (100,000 triangles) is kept smaller in old steps. */
export const HISTORY_RELIEF_MIN_NUMBERS = 900_000;
/** The steps on either side of the current one that keep their meshes as they are. */
export const HISTORY_RELIEF_KEEP_STEPS = 5;
/** Kept smaller only when that takes at least a quarter off: a mesh whose triangles share no corners gains nothing. */
const WORTH_IT = 0.75;

type PackedNumbers = { vertices: Float64Array; indices: Uint32Array };

type StandInState = {
  /** The numbers themselves, until they have been packed (or for good, when packing gains nothing). */
  positions: number[] | null;
  normals: number[] | null;
  packedPositions: PackedNumbers | null;
  packedNormals: Float32Array | null;
  weakPositions: WeakRef<number[]> | null;
  weakNormals: WeakRef<number[]> | null;
  /** The plain mesh made of this stand-in, while the design uses it. */
  plain: WeakRef<Mesh> | null;
};

const states = new WeakMap<Mesh, StandInState>();
/** The stand-in of a mesh: one for a mesh, however many steps hold it, and for the plain mesh made of a stand-in. */
const standIns = new WeakMap<Mesh, Mesh>();
/** The large meshes a list of shapes still holds as they are. A list is never changed once it is a state. */
const largeMeshesOf = new WeakMap<readonly WorkplaneShape[], Mesh[]>();

/**
 * What a list of shapes and an entry became when their meshes were replaced, so that asking again with the same
 * history gives the same list and the same entry: whoever keeps something by them finds it again.
 */
const relievedShapesOf = new WeakMap<readonly WorkplaneShape[], { leaving: Mesh[]; shapes: WorkplaneShape[] }>();
const relievedEntryOf = new WeakMap<object, { shapes: WorkplaneShape[]; entry: object }>();

/** Every corner once and the corners' numbers per triangle; null when a value is no number or nothing is gained. */
export function packMeshNumbers(positions: readonly number[]): PackedNumbers | null {
  if (positions.length === 0 || positions.length % 3 !== 0) return null;
  const corners = positions.length / 3;
  const bits = new Float64Array(3);
  const words = new Uint32Array(bits.buffer);
  let size = 1;
  while (size < corners * 2) size *= 2;
  const table = new Int32Array(size).fill(-1);
  const indices = new Uint32Array(corners);
  // The most corners with which packing is still worth it: room for those and no more, and a mesh that has more
  // (one with no corner shared) is given up as soon as that shows, not after all of it was copied.
  const most = Math.max(0, Math.floor((positions.length * 8 * WORTH_IT - indices.byteLength) / 24));
  const vertices = new Float64Array(Math.min(corners, most) * 3);
  let count = 0;
  for (let corner = 0; corner < corners; corner += 1) {
    const x = positions[corner * 3], y = positions[corner * 3 + 1], z = positions[corner * 3 + 2];
    if (typeof x !== "number" || typeof y !== "number" || typeof z !== "number") return null;
    bits[0] = x; bits[1] = y; bits[2] = z;
    let hash = 2166136261;
    for (let word = 0; word < 6; word += 1) hash = Math.imul(hash ^ words[word], 16777619);
    let slot = (hash >>> 0) & (size - 1);
    for (;;) {
      const found = table[slot];
      if (found < 0) {
        if (count >= most) return null;
        table[slot] = count;
        vertices[count * 3] = x; vertices[count * 3 + 1] = y; vertices[count * 3 + 2] = z;
        indices[corner] = count;
        count += 1;
        break;
      }
      // By their bits: -0 is not 0, and a value that is not a number equals itself.
      if (Object.is(vertices[found * 3], x) && Object.is(vertices[found * 3 + 1], y) && Object.is(vertices[found * 3 + 2], z)) {
        indices[corner] = found;
        break;
      }
      slot = (slot + 1) & (size - 1);
    }
  }
  return { vertices: vertices.slice(0, count * 3), indices };
}

export function unpackMeshNumbers(packed: PackedNumbers): number[] {
  const { vertices, indices } = packed;
  const positions = new Array<number>(indices.length * 3);
  for (let corner = 0; corner < indices.length; corner += 1) {
    const at = indices[corner] * 3;
    positions[corner * 3] = vertices[at];
    positions[corner * 3 + 1] = vertices[at + 1];
    positions[corner * 3 + 2] = vertices[at + 2];
  }
  return positions;
}

/** Normals as single-precision numbers, when every one of them is such a number already; else null. */
function packNormals(normals: readonly number[]): Float32Array | null {
  for (let index = 0; index < normals.length; index += 1) {
    const value = normals[index];
    if (typeof value !== "number" || !Object.is(Math.fround(value), value)) return null;
  }
  return Float32Array.from(normals);
}

function pack(state: StandInState) {
  if (state.positions && !state.packedPositions) {
    const packed = packMeshNumbers(state.positions);
    if (packed) {
      state.packedPositions = packed;
      state.weakPositions = new WeakRef(state.positions);
      state.positions = null;
    }
  }
  if (state.normals && !state.packedNormals) {
    const packed = packNormals(state.normals);
    if (packed) {
      state.packedNormals = packed;
      state.weakNormals = new WeakRef(state.normals);
      state.normals = null;
    }
  }
}

function positionsOf(state: StandInState): number[] {
  if (state.positions) return state.positions;
  const alive = state.weakPositions?.deref();
  if (alive) return alive;
  const positions = state.packedPositions ? unpackMeshNumbers(state.packedPositions) : [];
  state.weakPositions = new WeakRef(positions);
  return positions;
}

function normalsOf(state: StandInState): number[] {
  if (state.normals) return state.normals;
  const alive = state.weakNormals?.deref();
  if (alive) return alive;
  const normals = state.packedNormals ? Array.from(state.packedNormals) : [];
  state.weakNormals = new WeakRef(normals);
  return normals;
}

/*
 * Packing takes a moment (80 ms for half a million triangles), and the step that pushes a mesh out of the last few
 * has nothing to do with it. So it waits until the page has nothing else to do.
 */
const waiting: StandInState[] = [];
let scheduled = false;

function schedule() {
  if (scheduled || waiting.length === 0) return;
  scheduled = true;
  const run = () => {
    scheduled = false;
    const state = waiting.shift();
    if (state) pack(state);
    schedule();
  };
  const idle = (globalThis as { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => unknown }).requestIdleCallback;
  if (typeof idle === "function") {
    idle(run, { timeout: 2000 });
  } else {
    const timer = setTimeout(run, 50) as unknown as { unref?: () => void };
    timer.unref?.();
  }
}

/** Packs at once what was waiting for a quiet moment. For tests and measurements. */
export function packRelievedHistoryMeshesNow() {
  for (let state = waiting.shift(); state; state = waiting.shift()) pack(state);
}

/** Drops queued idle packing jobs when an editor closes so raw arrays of the closed design are not pinned. */
export function clearPendingHistoryMeshRelief() {
  waiting.length = 0;
}

function standInFor(mesh: Mesh): Mesh {
  const known = standIns.get(mesh);
  if (known) return known;
  const state: StandInState = {
    positions: mesh.positions,
    normals: mesh.normals ?? null,
    packedPositions: null,
    packedNormals: null,
    weakPositions: null,
    weakNormals: null,
    plain: null,
  };
  const standIn = {} as Mesh;
  const lazy = (key: "positions" | "normals", read: () => number[]) => {
    Object.defineProperty(standIn, key, {
      enumerable: true,
      configurable: true,
      get: read,
      // Nobody writes into a state of the history; whoever does gets a plain value, as on any mesh.
      set: (value: number[]) => {
        Object.defineProperty(standIn, key, { value, enumerable: true, configurable: true, writable: true });
      },
    });
  };
  // In the order of the mesh's own values, as some readers write them out in that order.
  for (const key of Object.keys(mesh) as Array<keyof Mesh>) {
    if (key === "positions") lazy("positions", () => positionsOf(state));
    else if (key === "normals" && mesh.normals) lazy("normals", () => normalsOf(state));
    else (standIn as Record<string, unknown>)[key] = mesh[key];
  }
  states.set(standIn, state);
  standIns.set(mesh, standIn);
  waiting.push(state);
  schedule();
  return standIn;
}

/** Whether this mesh is a stand-in of the history. */
export function isHistoryMeshStandIn(mesh: Mesh | undefined): boolean {
  return mesh !== undefined && states.has(mesh);
}

/** Whether a stand-in holds its numbers packed by now. For tests and measurements. */
export function historyMeshStandInIsPacked(mesh: Mesh): boolean {
  return states.get(mesh)?.packedPositions != null;
}

function largeMeshes(shapes: readonly WorkplaneShape[]): Mesh[] {
  const known = largeMeshesOf.get(shapes);
  if (known) return known;
  const found = new Set<Mesh>();
  const visit = (shape: WorkplaneShape) => {
    const mesh = shape.importedMesh;
    if (mesh && !states.has(mesh) && Array.isArray(mesh.positions) && mesh.positions.length >= HISTORY_RELIEF_MIN_NUMBERS) found.add(mesh);
    shape.groupedShapes?.forEach(visit);
    // A textured or rounded body keeps the mesh it had before in its edge history: that mesh is still held too
    // (Antigravity round 29), and a stand-in for it in an older step would sit beside it instead of letting it go.
    shape.edgeTreatmentHistory?.forEach((entry) => {
      if (entry?.before) visit(entry.before);
    });
  };
  shapes.forEach(visit);
  const list = [...found];
  largeMeshesOf.set(shapes, list);
  return list;
}

function withStandIns(shape: WorkplaneShape, leaving: ReadonlySet<Mesh>, adoptMesh: (from: Mesh, to: Mesh) => void, adoptResource?: (from: object, to: object) => void): WorkplaneShape {
  let next = shape;
  if (shape.importedMesh && leaving.has(shape.importedMesh)) {
    const standIn = standInFor(shape.importedMesh);
    adoptMesh(shape.importedMesh, standIn);
    next = { ...next, importedMesh: standIn };
  }
  if (shape.groupedShapes?.length) {
    const parts = shape.groupedShapes.map((part) => withStandIns(part, leaving, adoptMesh, adoptResource));
    if (parts.some((part, index) => part !== shape.groupedShapes?.[index])) next = { ...next, groupedShapes: parts };
  }
  const history = shape.edgeTreatmentHistory;
  if (history?.length) {
    const entries = history.map((entry) => {
      if (!entry?.before) return entry;
      const before = withStandIns(entry.before, leaving, adoptMesh, adoptResource);
      return before === entry.before ? entry : { ...entry, before };
    });
    if (entries.some((entry, index) => entry !== history[index])) {
      adoptResource?.(history, entries);
      next = { ...next, edgeTreatmentHistory: entries };
    }
  }
  return next;
}

export type HistoryReliefAdoption = {
  /** `to` stands for `from`: it has the same fingerprint. */
  mesh: (from: Mesh, to: Mesh) => void;
  /** `to` is the list `from` with stand-ins: as canonical as it, with the same signature. */
  shapes: (from: WorkplaneShape[], to: WorkplaneShape[]) => void;
  /** `to` is a cloned resource container (such as `edgeTreatmentHistory`) holding stand-ins for `from`. */
  resource?: (from: object, to: object) => void;
};

/**
 * The history with the large meshes of its old steps kept smaller: those that no step within a few of the current
 * one holds. The list given is returned when nothing was to do, and a step that changes is a new entry with a new
 * list of shapes; nothing is changed in place, as shapes and meshes are shared with the design in use.
 */
export function relievedHistoryEntries<Entry extends { shapes: WorkplaneShape[] }>(entries: Entry[], index: number, adopt: HistoryReliefAdoption): Entry[] {
  if (entries.length <= HISTORY_RELIEF_KEEP_STEPS + 1) return entries;
  let recent: Set<Mesh> | null = null;
  let next: Entry[] | null = null;
  for (let at = 0; at < entries.length; at += 1) {
    if (Math.abs(at - index) <= HISTORY_RELIEF_KEEP_STEPS) continue;
    const entry = entries[at];
    if (!entry || !Array.isArray(entry.shapes)) continue;
    const large = largeMeshes(entry.shapes);
    if (large.length === 0) continue;
    if (!recent) {
      recent = new Set<Mesh>();
      for (let near = Math.max(0, index - HISTORY_RELIEF_KEEP_STEPS); near <= Math.min(entries.length - 1, index + HISTORY_RELIEF_KEEP_STEPS); near += 1) {
        const shapes = entries[near]?.shapes;
        if (Array.isArray(shapes)) for (const mesh of largeMeshes(shapes)) recent.add(mesh);
      }
    }
    const kept = recent;
    const leaving = new Set(large.filter((mesh) => !kept.has(mesh)));
    if (leaving.size === 0) continue;
    const before = relievedShapesOf.get(entry.shapes);
    let shapes: WorkplaneShape[];
    if (before && before.leaving.length === leaving.size && before.leaving.every((mesh) => leaving.has(mesh))) {
      shapes = before.shapes;
    } else {
      shapes = entry.shapes.map((shape) => withStandIns(shape, leaving, adopt.mesh, adopt.resource));
      largeMeshesOf.set(shapes, large.filter((mesh) => kept.has(mesh)));
      adopt.shapes(entry.shapes, shapes);
      relievedShapesOf.set(entry.shapes, { leaving: [...leaving], shapes });
    }
    const known = relievedEntryOf.get(entry);
    const relieved = known && known.shapes === shapes ? (known.entry as Entry) : { ...entry, shapes };
    if (!known || known.entry !== relieved) relievedEntryOf.set(entry, { shapes, entry: relieved });
    next ??= entries.slice();
    next[at] = relieved;
  }
  return next ?? entries;
}

function plainMesh(standIn: Mesh, state: StandInState, adoptMesh: (from: Mesh, to: Mesh) => void): Mesh {
  const alive = state.plain?.deref();
  if (alive) return alive;
  // Reading the stand-in's values gives the full lists, which the plain mesh then holds.
  const plain: Mesh = { ...standIn };
  state.plain = new WeakRef(plain);
  standIns.set(plain, standIn);
  adoptMesh(standIn, plain);
  return plain;
}

function withPlainMeshes(shape: WorkplaneShape, adoptMesh: (from: Mesh, to: Mesh) => void, adoptResource?: (from: object, to: object) => void): WorkplaneShape {
  let next = shape;
  const state = shape.importedMesh ? states.get(shape.importedMesh) : undefined;
  if (shape.importedMesh && state) next = { ...next, importedMesh: plainMesh(shape.importedMesh, state, adoptMesh) };
  if (shape.groupedShapes?.length) {
    const parts = shape.groupedShapes.map((part) => withPlainMeshes(part, adoptMesh, adoptResource));
    if (parts.some((part, index) => part !== shape.groupedShapes?.[index])) next = { ...next, groupedShapes: parts };
  }
  const history = shape.edgeTreatmentHistory;
  if (history?.length) {
    const entries = history.map((entry) => {
      if (!entry?.before) return entry;
      const before = withPlainMeshes(entry.before, adoptMesh, adoptResource);
      return before === entry.before ? entry : { ...entry, before };
    });
    if (entries.some((entry, index) => entry !== history[index])) {
      adoptResource?.(history, entries);
      next = { ...next, edgeTreatmentHistory: entries };
    }
  }
  return next;
}

/** The shapes of a step with plain meshes in place of stand-ins: what the design works on when it returns to that step. */
export function plainHistoryShapes(shapes: WorkplaneShape[], adoptMesh: (from: Mesh, to: Mesh) => void, adoptResource?: (from: object, to: object) => void): WorkplaneShape[] {
  const plain = shapes.map((shape) => withPlainMeshes(shape, adoptMesh, adoptResource));
  return plain.some((shape, index) => shape !== shapes[index]) ? plain : shapes;
}
