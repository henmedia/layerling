import { describe, expect, it } from "vitest";
import {
  MAX_BUILD_PLATES,
  normalizePlateNames,
  packBackOntoPlates,
  packOntoPlates,
  packedOnItsOwn,
  plateCenterX,
  plateCenterZ,
  plateCount,
  plateLayoutChangesHistory,
  plateName,
  plateOfShape,
  platesMoved,
  platesPerRow,
  platesRemoved,
  platesRenamed,
  platesWithAdded,
  shapesAfterPlateResize,
  shapesMovedToPlate,
} from "@/lib/buildPlates";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  historyPlateChange,
  historyPlateLayoutChange,
  historyStateAt,
  historyWithPlateLayoutWritten,
  historyWithPlatesWritten,
  jumpEditorHistoryState,
  platesAcrossHistory,
  withHistoryPlateChange,
  workspaceAcrossHistoryFollow,
  type EditorHistoryEntry,
  type HistoryPlateChange,
} from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function makeBox(id: string, x: number, z: number, width = 20, depth = 20, locked = false, hidden = false, hole = false): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#12a4cc",
    x,
    z,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height: 15,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked,
    hidden,
    hole,
  };
}

type Op =
  | { kind: "add"; name?: string; mcpRenameAfter?: boolean }
  | { kind: "rename"; index: number; name: string }
  | { kind: "remove"; index: number }
  | { kind: "move"; from: number; to: number }
  | { kind: "move_objects"; ids: string[]; target: number | "new" }
  | { kind: "arrange"; only?: string[]; back?: boolean }
  | { kind: "layout"; perRow: number }
  | { kind: "create_object"; id: string; ox: number; oz: number; w: number; d: number; locked?: boolean; hidden?: boolean; hole?: boolean }
  | { kind: "delete_object"; id: string }
  | { kind: "move_object"; id: string; dx: number; dz: number }
  | { kind: "undo" }
  | { kind: "redo" }
  | { kind: "save_open" };

type Snapshot = {
  plates: string[] | undefined;
  effectivePerRow: number;
  width: number;
  depth: number;
  positions: Array<{ id: string; x: number; z: number }>;
};

function effectivePerRow(workspace: WorkplaneWorkspaceSettings): number {
  const count = plateCount(workspace);
  const perRow = platesPerRow(workspace);
  return perRow < count ? perRow : 0;
}

function takeSnapshot(workspace: WorkplaneWorkspaceSettings, shapes: readonly WorkplaneShape[]): Snapshot {
  return {
    plates: normalizePlateNames(workspace.plates),
    effectivePerRow: effectivePerRow(workspace),
    width: workspace.width,
    depth: workspace.depth,
    positions: shapes.map((s) => ({ id: s.id, x: s.x, z: s.z })),
  };
}

function snapshotsEqual(a: Snapshot, b: Snapshot): string | null {
  const pa = a.plates ?? [];
  const pb = b.plates ?? [];
  if (pa.length !== pb.length || pa.some((n, i) => n !== pb[i])) {
    return `plates mismatch: ${JSON.stringify(a.plates)} vs ${JSON.stringify(b.plates)}`;
  }
  if (a.effectivePerRow !== b.effectivePerRow) {
    return `effectivePerRow mismatch: ${a.effectivePerRow} vs ${b.effectivePerRow}`;
  }
  if (a.width !== b.width || a.depth !== b.depth) {
    return `size mismatch: ${a.width}x${a.depth} vs ${b.width}x${b.depth}`;
  }
  if (a.positions.length !== b.positions.length) {
    return `shape count mismatch: ${a.positions.length} vs ${b.positions.length}`;
  }
  for (let i = 0; i < a.positions.length; i++) {
    const sa = a.positions[i];
    const sb = b.positions[i];
    if (sa.id !== sb.id || Math.abs(sa.x - sb.x) > 1e-4 || Math.abs(sa.z - sb.z) > 1e-4) {
      return `shape[${i}] mismatch: ${JSON.stringify(sa)} vs ${JSON.stringify(sb)}`;
    }
  }
  return null;
}

class HeadlessPlatesModel {
  workspace: WorkplaneWorkspaceSettings;
  shapes: WorkplaneShape[];
  selectedIds: string[];
  history: EditorHistoryEntry[];
  historyIndex: number;
  active: number;

  constructor() {
    this.workspace = normalizeWorkspaceSettings({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 200, depth: 200 });
    this.shapes = [makeBox("s0", 0, 0, 20, 20)];
    this.selectedIds = [];
    this.history = [editorHistoryEntry(this.shapes, [])];
    this.historyIndex = 0;
    this.active = 0;
  }

  private clampActive() {
    const count = plateCount(this.workspace);
    if (this.active >= count) this.active = count - 1;
  }

  commitShapes(next: WorkplaneShape[], selection: string[], plateChange?: HistoryPlateChange): boolean {
    const entry = withHistoryPlateChange(editorHistoryEntry(next, selection), plateChange);
    const appended = appendEditorHistorySnapshot(this.history, this.historyIndex, entry, "unlimited", 1_700_000_000_000 + this.history.length);
    this.shapes = next;
    this.selectedIds = selection;
    this.history = appended.entries;
    this.historyIndex = appended.index;
    return true;
  }

  updateWorkspace(nextWorkspace: WorkplaneWorkspaceSettings, options?: { bodiesAlreadyPlaced?: boolean }) {
    const normalized = normalizeWorkspaceSettings(nextWorkspace);
    const before = this.workspace;
    if (!options?.bodiesAlreadyPlaced) {
      if (plateLayoutChangesHistory(before, normalized)) {
        const moved = shapesAfterPlateResize(before, normalized, this.shapes);
        if (!this.commitShapes(moved, this.selectedIds, historyPlateLayoutChange(before, normalized))) return;
      } else {
        this.history = historyWithPlateLayoutWritten(this.history, this.historyIndex, before, normalized);
      }
    }
    this.workspace = normalized;
    this.clampActive();
  }

  writePlates(names: string[] | undefined) {
    this.updateWorkspace({ ...this.workspace, plates: normalizePlateNames(names) });
  }

  platesWrittenOutsideHistory(plates: string[] | undefined) {
    this.history = historyWithPlatesWritten(this.history, this.historyIndex, plates);
  }

  applyHistoryIndex(targetIndex: number): boolean {
    const resolved = historyStateAt(this.history, targetIndex);
    if (!resolved) return false;
    const prevIndex = this.historyIndex;
    const prevHistory = this.history;
    const jumped = jumpEditorHistoryState(prevHistory, prevIndex, resolved.index);
    this.history = jumped.entries;
    this.historyIndex = resolved.index;
    this.shapes = resolved.shapes;
    this.selectedIds = resolved.selectedIds;
    const across = workspaceAcrossHistoryFollow(prevHistory, prevIndex, resolved.index, this.workspace);
    if (across) {
      this.updateWorkspace(across.workspace, { bodiesAlreadyPlaced: true });
    }
    return true;
  }

  clone(): HeadlessPlatesModel {
    const copy = new HeadlessPlatesModel();
    copy.workspace = { ...this.workspace, ...(this.workspace.plates ? { plates: [...this.workspace.plates] } : {}) };
    copy.shapes = this.shapes.map((s) => ({ ...s }));
    copy.selectedIds = [...this.selectedIds];
    copy.history = this.history.slice();
    copy.historyIndex = this.historyIndex;
    copy.active = this.active;
    return copy;
  }

  async apply(op: Op): Promise<{ changedHistory: boolean }> {
    const prevHistoryIndex = this.historyIndex;
    const prevHistoryLen = this.history.length;
    const prevEntry = this.history[this.historyIndex];

    switch (op.kind) {
      case "add": {
        const names = platesWithAdded(this.workspace, op.mcpRenameAfter ? "" : (op.name ?? ""));
        if (!names) return { changedHistory: false };
        this.writePlates(names);
        this.platesWrittenOutsideHistory(normalizePlateNames(names));
        const index = names.length - 1;
        this.active = index;
        if (op.mcpRenameAfter && op.name && op.name.trim()) {
          const renamed = platesRenamed(this.workspace, index, op.name);
          this.writePlates(renamed);
          this.platesWrittenOutsideHistory(normalizePlateNames(renamed));
        }
        return { changedHistory: false };
      }
      case "rename": {
        const names = platesRenamed(this.workspace, op.index, op.name);
        this.writePlates(names);
        this.platesWrittenOutsideHistory(normalizePlateNames(names));
        return { changedHistory: false };
      }
      case "remove": {
        const before = this.workspace;
        if (plateCount(before) <= 1 || op.index < 0 || op.index >= plateCount(before)) return { changedHistory: false };
        const result = platesRemoved(before, this.shapes, op.index, "move");
        this.commitShapes(result.shapes, this.selectedIds, historyPlateChange(before.plates, normalizePlateNames(result.plates)));
        this.writePlates(result.plates);
        const current = this.active;
        this.active = current > op.index ? current - 1 : Math.max(0, Math.min(current, plateCount({ ...before, plates: result.plates }) - 1));
        break;
      }
      case "move": {
        const platesBefore = this.workspace.plates;
        const result = platesMoved(this.workspace, this.shapes, op.from, op.to);
        this.commitShapes(result.shapes, this.selectedIds, historyPlateChange(platesBefore, normalizePlateNames(result.plates)));
        this.writePlates(result.plates);
        this.active = op.to;
        break;
      }
      case "move_objects": {
        const ids = new Set(op.ids.filter((id) => this.shapes.some((s) => s.id === id && !s.locked)));
        if (!ids.size) return { changedHistory: false };
        let workspaceNow = this.workspace;
        const platesBefore = workspaceNow.plates;
        let index = op.target === "new" ? -1 : op.target;
        let added: string[] | null = null;
        if (index < 0) {
          added = platesWithAdded(workspaceNow);
          if (!added) return { changedHistory: false };
          workspaceNow = { ...workspaceNow, plates: added };
          index = added.length - 1;
        }
        const next = shapesMovedToPlate(workspaceNow, this.shapes, ids, index);
        this.commitShapes(next, [...ids], historyPlateChange(platesBefore, added ? normalizePlateNames(added) : platesBefore));
        if (added) this.writePlates(added);
        this.active = index;
        break;
      }
      case "arrange": {
        const workspaceNow = this.workspace;
        const selection = op.only ? op.only.filter((id) => this.shapes.some((s) => s.id === id)) : [];
        const ids = new Set(selection.length ? selection : this.shapes.map((s) => s.id));
        const packableShapes = this.shapes.filter((s) => ids.has(s.id) && packedOnItsOwn(s));
        const packable = packableShapes.length;
        let startPlate = 0;
        if (selection.length > 0 && packable > 0) {
          const selectionPlates = new Set(packableShapes.map((s) => plateOfShape(workspaceNow, s)));
          startPlate = selectionPlates.size === 1
            ? [...selectionPlates][0]
            : Math.min(this.active, plateCount(workspaceNow) - 1);
        }
        const onto = startPlate > 0
          ? Array.from({ length: MAX_BUILD_PLATES - startPlate }, (_, i) => startPlate + i)
          : undefined;
        const packed = op.back
          ? packBackOntoPlates(workspaceNow, this.shapes, ids)
          : packOntoPlates(workspaceNow, this.shapes, ids, { onto });
        const moved = packable - packed.leftOver.length;
        if (moved <= 0) return { changedHistory: false };
        const names = Array.from({ length: packed.plateCount }, (_, i) => plateName(workspaceNow, i));
        const platesChange = packed.plateCount !== plateCount(workspaceNow);
        this.commitShapes(packed.shapes, selection, historyPlateChange(workspaceNow.plates, platesChange ? normalizePlateNames(names) : workspaceNow.plates));
        if (platesChange) this.writePlates(names);
        break;
      }
      case "layout": {
        const wantedPerRow = op.perRow > 0 && op.perRow < MAX_BUILD_PLATES ? Math.round(op.perRow) : undefined;
        this.updateWorkspace({ ...this.workspace, platesPerRow: wantedPerRow });
        break;
      }
      case "create_object": {
        const idx = Math.min(this.active, plateCount(this.workspace) - 1);
        const shape = makeBox(op.id, plateCenterX(this.workspace, idx) + op.ox, plateCenterZ(this.workspace, idx) + op.oz, op.w, op.d, op.locked ?? false, op.hidden ?? false, op.hole ?? false);
        this.commitShapes([...this.shapes, shape], [shape.id]);
        break;
      }
      case "delete_object": {
        if (!this.shapes.some((s) => s.id === op.id)) return { changedHistory: false };
        const next = this.shapes.filter((s) => s.id !== op.id);
        this.commitShapes(next, this.selectedIds.filter((id) => id !== op.id));
        break;
      }
      case "move_object": {
        const target = this.shapes.find((s) => s.id === op.id);
        if (!target || target.locked) return { changedHistory: false };
        const next = this.shapes.map((s) => (s.id === op.id ? { ...s, x: s.x + op.dx, z: s.z + op.dz } : s));
        this.commitShapes(next, [op.id]);
        break;
      }
      case "undo": {
        if (this.historyIndex > 0) this.applyHistoryIndex(this.historyIndex - 1);
        return { changedHistory: false };
      }
      case "redo": {
        if (this.historyIndex < this.history.length - 1) this.applyHistoryIndex(this.historyIndex + 1);
        return { changedHistory: false };
      }
      case "save_open": {
        const bytes = await exportLylProject({
          projectId: "fuzz",
          projectName: "Fuzz",
          createdAt: 1_700_000_000_000,
          modifiedAt: 1_700_000_100_000,
          shapes: this.shapes,
          history: this.history,
          historyIndex: this.historyIndex,
          assets: [],
          workspace: this.workspace,
          snapGrid: DEFAULT_SNAP_GRID,
          placementElevation: 0,
          compressionLevel: 0,
        });
        const restored = await importLylProject(bytes);
        this.workspace = normalizeWorkspaceSettings(restored.workspace ?? DEFAULT_WORKPLANE_WORKSPACE);
        this.shapes = restored.shapes;
        this.history = restored.history;
        this.historyIndex = restored.historyIndex;
        this.clampActive();
        return { changedHistory: false };
      }
    }

    const changedHistory = this.historyIndex !== prevHistoryIndex || this.history.length !== prevHistoryLen || this.history[this.historyIndex] !== prevEntry;
    return { changedHistory };
  }

  checkInvariants(): string | null {
    const count = plateCount(this.workspace);
    if (count < 1 || count > MAX_BUILD_PLATES) return `plateCount out of range: ${count}`;
    if (this.workspace.plates && this.workspace.plates.length > MAX_BUILD_PLATES) return `plates array too long: ${this.workspace.plates.length}`;
    if (!Number.isInteger(this.active) || this.active < 0 || this.active >= count) {
      return `active plate ${this.active} out of range [0, ${count - 1}]`;
    }
    const seen = new Set<string>();
    for (const shape of this.shapes) {
      const p = plateOfShape(this.workspace, shape);
      if (!Number.isInteger(p) || p < 0 || p >= count) {
        return `shape ${shape.id} on invalid plate ${p} (count=${count})`;
      }
      if (seen.has(shape.id)) return `duplicate shape id ${shape.id}`;
      seen.add(shape.id);
    }
    return null;
  }
}

function generateOp(rng: () => number, model: HeadlessPlatesModel, nextObjId: () => string): Op {
  const count = plateCount(model.workspace);
  const roll = rng();
  if (roll < 0.10) {
    const names = ["", "Lid", "Base", "  Part A  ", "Top"];
    return { kind: "add", name: names[randInt(rng, 0, names.length - 1)], mcpRenameAfter: rng() < 0.5 };
  }
  if (roll < 0.19) {
    const names = ["", "Renamed", "Plate X", "  Trimmed  "];
    return { kind: "rename", index: randInt(rng, 0, count - 1), name: names[randInt(rng, 0, names.length - 1)] };
  }
  if (roll < 0.28 && count > 1) {
    return { kind: "remove", index: rng() < 0.5 ? model.active : randInt(rng, 0, count - 1) };
  }
  if (roll < 0.37 && count > 1) {
    return { kind: "move", from: randInt(rng, 0, count - 1), to: randInt(rng, 0, count - 1) };
  }
  if (roll < 0.48 && model.shapes.length > 0) {
    const unlocked = model.shapes.filter((s) => !s.locked);
    if (unlocked.length > 0) {
      const pickCount = randInt(rng, 1, Math.min(3, unlocked.length));
      const ids: string[] = [];
      for (let i = 0; i < pickCount; i++) {
        const s = unlocked[randInt(rng, 0, unlocked.length - 1)];
        if (!ids.includes(s.id)) ids.push(s.id);
      }
      return { kind: "move_objects", ids, target: rng() < 0.35 ? "new" : randInt(rng, 0, count - 1) };
    }
  }
  if (roll < 0.56 && model.shapes.length > 0) {
    const back = rng() < 0.25;
    if (rng() < 0.5) return { kind: "arrange", back };
    const s = model.shapes[randInt(rng, 0, model.shapes.length - 1)];
    return { kind: "arrange", only: [s.id], back };
  }
  if (roll < 0.65) {
    return { kind: "layout", perRow: randInt(rng, 0, 4) };
  }
  if (roll < 0.74 && model.shapes.length < 10) {
    return {
      kind: "create_object",
      id: nextObjId(),
      ox: randInt(rng, -50, 50),
      oz: randInt(rng, -50, 50),
      w: randInt(rng, 15, 50),
      d: randInt(rng, 15, 50),
      locked: rng() < 0.1,
      hidden: rng() < 0.1,
      hole: rng() < 0.1,
    };
  }
  if (roll < 0.80 && model.shapes.length > 1) {
    return { kind: "delete_object", id: model.shapes[randInt(rng, 0, model.shapes.length - 1)].id };
  }
  if (roll < 0.87 && model.shapes.length > 0) {
    return { kind: "move_object", id: model.shapes[randInt(rng, 0, model.shapes.length - 1)].id, dx: randInt(rng, -150, 150), dz: randInt(rng, -150, 150) };
  }
  if (roll < 0.93 && model.historyIndex > 0) return { kind: "undo" };
  if (roll < 0.97 && model.historyIndex < model.history.length - 1) return { kind: "redo" };
  return { kind: "save_open" };
}

async function runSeededSequence(seed: number): Promise<string | null> {
  const rng = makeRng(seed);
  const steps = randInt(rng, 5, 30);
  const model = new HeadlessPlatesModel();
  let objCounter = 1;

  for (let step = 0; step < steps; step++) {
    const op = generateOp(rng, model, () => `s${objCounter++}`);
    const beforeSnap = takeSnapshot(model.workspace, model.shapes);
    const beforeHistoryIndex = model.historyIndex;

    const { changedHistory } = await model.apply(op);

    const inv = model.checkInvariants();
    if (inv) return `seed=${seed} step=${step} (${op.kind}): ${inv}`;

    const afterSnap = takeSnapshot(model.workspace, model.shapes);

    if (op.kind === "save_open") {
      const diff = snapshotsEqual(beforeSnap, afterSnap);
      if (diff) return `seed=${seed} step=${step} save_open: ${diff}`;
    }

    if (changedHistory && model.historyIndex > beforeHistoryIndex) {
      const probe = model.clone();
      probe.applyHistoryIndex(probe.historyIndex - 1);
      const undoDiff = snapshotsEqual(beforeSnap, takeSnapshot(probe.workspace, probe.shapes));
      if (undoDiff) return `seed=${seed} step=${step} undo (${op.kind}): ${undoDiff}`;
      probe.applyHistoryIndex(probe.historyIndex + 1);
      const redoDiff = snapshotsEqual(afterSnap, takeSnapshot(probe.workspace, probe.shapes));
      if (redoDiff) return `seed=${seed} step=${step} redo (${op.kind}): ${redoDiff}`;
    }

    if ((op.kind === "add" || op.kind === "rename") && model.historyIndex > 0) {
      const probe = model.clone();
      const prevChangedPlates = Boolean(platesAcrossHistory(probe.history, probe.historyIndex, probe.historyIndex - 1, probe.workspace.plates).changed);
      probe.applyHistoryIndex(probe.historyIndex - 1);
      if (!prevChangedPlates) {
        const platesAfterUndo = normalizePlateNames(probe.workspace.plates);
        if (JSON.stringify(platesAfterUndo) !== JSON.stringify(afterSnap.plates)) {
          return `seed=${seed} step=${step} ${op.kind} lost on non-plate undo`;
        }
      }
      probe.applyHistoryIndex(probe.historyIndex + 1);
      const redoDiff = snapshotsEqual(afterSnap, takeSnapshot(probe.workspace, probe.shapes));
      if (redoDiff) return `seed=${seed} step=${step} ${op.kind} undo+redo: ${redoDiff}`;
    }
    if ((op.kind === "add" || op.kind === "rename") && model.historyIndex < model.history.length - 1) {
      const probe = model.clone();
      probe.applyHistoryIndex(probe.historyIndex + 1);
      probe.applyHistoryIndex(probe.historyIndex - 1);
      const backDiff = snapshotsEqual(afterSnap, takeSnapshot(probe.workspace, probe.shapes));
      if (backDiff) return `seed=${seed} step=${step} ${op.kind} redo+undo: ${backDiff}`;
    }
  }

  if (model.historyIndex > 0) {
    const endSnap = takeSnapshot(model.workspace, model.shapes);
    const probe = model.clone();
    while (probe.historyIndex > 0) {
      probe.applyHistoryIndex(probe.historyIndex - 1);
      const inv = probe.checkInvariants();
      if (inv) return `seed=${seed} full-undo: ${inv}`;
    }
    while (probe.historyIndex < model.historyIndex) {
      probe.applyHistoryIndex(probe.historyIndex + 1);
      const inv = probe.checkInvariants();
      if (inv) return `seed=${seed} full-redo: ${inv}`;
    }
    const diff = snapshotsEqual(endSnap, takeSnapshot(probe.workspace, probe.shapes));
    if (diff) return `seed=${seed} full undo+redo: ${diff}`;
  }

  return null;
}

describe("audit gp15-19: build plates layout history & random operation sequences", () => {
  it("does not record an empty step for no-op platesPerRow changes while keeping undo/redo aligned (shrunk from seed 187)", async () => {
    const model = new HeadlessPlatesModel();
    await model.apply({ kind: "move_objects", ids: ["s0"], target: "new" });
    await model.apply({ kind: "layout", perRow: 1 });
    await model.apply({ kind: "layout", perRow: 3 });
    const historyIndexBeforeNoop = model.historyIndex;
    await model.apply({ kind: "layout", perRow: 4 });
    expect(model.workspace.platesPerRow).toBe(4);
    expect(model.historyIndex).toBe(historyIndexBeforeNoop);

    // Undo goes straight back to the visible change (perRow: 1), Redo restores perRow: 4.
    await model.apply({ kind: "undo" });
    expect(model.workspace.platesPerRow).toBe(1);
    await model.apply({ kind: "redo" });
    expect(model.workspace.platesPerRow).toBe(4);
  });

  it("keeps bodies on their plate when undoing a plate removal after changing platesPerRow on 1 plate (shrunk from seed 36/905)", async () => {
    const model = new HeadlessPlatesModel();
    await model.apply({ kind: "move_objects", ids: ["s0"], target: "new" });
    await model.apply({ kind: "layout", perRow: 1 });
    // s0 is now on plate 2 at (0, 220).
    expect(plateOfShape(model.workspace, model.shapes[0])).toBe(1);
    expect(model.shapes[0].z).toBeCloseTo(220, 4);

    await model.apply({ kind: "remove", index: 1 });
    expect(plateCount(model.workspace)).toBe(1);
    const historyIndexBeforeNoop = model.historyIndex;

    // Changing platesPerRow while on 1 plate must not record an empty history step, yet Undo of remove(1) must still restore perRow: 1.
    await model.apply({ kind: "layout", perRow: 2 });
    expect(model.workspace.platesPerRow).toBe(2);
    expect(model.historyIndex).toBe(historyIndexBeforeNoop);

    // One Undo undoes remove(1): s0 must still be on plate 2 (index 1) at (0, 220) with perRow: 1.
    await model.apply({ kind: "undo" });
    expect(plateCount(model.workspace)).toBe(2);
    expect(model.workspace.platesPerRow).toBe(1);
    expect(plateOfShape(model.workspace, model.shapes[0])).toBe(1);
  });

  it("records a layout history step only when multiple plates have centres that move", () => {
    const one = { width: 200, depth: 200 };
    expect(plateLayoutChangesHistory(one, { width: 250, depth: 250 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...one, platesPerRow: 2 }, { ...one, platesPerRow: 2 })).toBe(false);
    expect(plateLayoutChangesHistory(one, { ...one, platesPerRow: 2 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...one, plates: ["", ""], platesPerRow: 3 }, { ...one, plates: ["", ""], platesPerRow: 4 })).toBe(false);
    expect(plateLayoutChangesHistory({ ...one, plates: ["", ""], platesPerRow: 3 }, { ...one, plates: ["", ""], platesPerRow: 1 })).toBe(true);
    expect(plateLayoutChangesHistory({ ...one, plates: ["", ""] }, { width: 250, depth: 200, plates: ["", ""] })).toBe(true);
  });

  it("preserves all build-plate invariants across 100 seeded random operation sequences (incl. previously failing seeds)", async () => {
    const seeds = [
      25, 36, 48, 152, 187, 238, 303, 321, 377, 464, 616, 729, 888, 905, 1008, 1159, 1194, 1456, 1517, 1955,
      ...Array.from({ length: 80 }, (_, i) => i + 1),
    ];
    for (const seed of seeds) {
      const failure = await runSeededSequence(seed);
      expect(failure, `seed ${seed}`).toBeNull();
    }
  });
});
