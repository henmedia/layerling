import { describe, expect, it } from "vitest";
import {
  appendEditorHistorySnapshot,
  canonicalShapeList,
  editorHistoryEntry,
  historyStateAt,
  jumpEditorHistoryState,
  workspaceAcrossHistory,
  type EditorHistoryEntry,
} from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import { tubeBellTogglePatch } from "@/lib/tubeBell";
import { eggOpenWallPatch } from "@/lib/eggPlan";
import { panelScaleCompanionHole, panelScaleSettingsPatch } from "@/lib/panelScaleEdit";
import { pipeFittingPlan } from "@/lib/pipeFittingPlan";
import { resizedCopy } from "@/lib/duplicateResize";
import { normalizeHolePattern } from "@/lib/holePattern";
import { normalizeNotes, type WorkplaneNote } from "@/lib/workplaneNotes";
import { horizontalPlacementWorkplane, normalizePlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { normalizeWorkspaceSettings, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const assetByKind = (kind: ShapeKind) => ({ id: kind, name: kind, kind, color: "#4f8ef7" });

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deepSnapshot(
  shapes: readonly WorkplaneShape[],
  selectedIds: readonly string[],
  notes: readonly WorkplaneNote[],
  workplane: PlacementWorkplane,
  workspace: WorkplaneWorkspaceSettings,
) {
  const canonical = canonicalShapeList([...shapes]);
  const present = new Set(canonical.map((s) => s.id));
  const seen = new Set<string>();
  const validSel = selectedIds.filter((id) => !seen.has(id) && present.has(id) && (seen.add(id), true));
  return JSON.stringify({
    shapes: canonical,
    selectedIds: validSel,
    notes: normalizeNotes([...notes]),
    workplane: normalizePlacementWorkplane(workplane),
    plates: workspace.plates ?? [],
  });
}

describe("audit gp48-26: newest tools history undo/redo and .lyl round-trip", () => {
  it("keeps bit-identical snapshots across random sequences of newest tools, undo/redo, jumps, and mid-history .lyl export/import", async () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const rand = mulberry32(seed * 2654435761);
      const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
      let idSeq = 0;
      const nextId = (p: string) => `${p}-${seed}-${++idSeq}`;
      let now = 2000;

      let shapes: WorkplaneShape[] = [];
      let selectedIds: string[] = [];
      let notes: WorkplaneNote[] = [];
      let workplane: PlacementWorkplane = horizontalPlacementWorkplane();
      let workspace: WorkplaneWorkspaceSettings = normalizeWorkspaceSettings({ width: 220, depth: 220 });
      let entries: EditorHistoryEntry[] = [editorHistoryEntry(shapes, selectedIds, notes, workplane, 1000)];
      let index = 0;
      let expected: string[] = [deepSnapshot(shapes, selectedIds, notes, workplane, workspace)];

      const commit = (
        nextShapes: WorkplaneShape[],
        nextSel: string[],
        nextNotes = notes,
        nextWp = workplane,
      ) => {
        now += 50;
        const entry = editorHistoryEntry(nextShapes, nextSel, nextNotes, nextWp, now);
        const res = appendEditorHistorySnapshot(entries, index, entry, "unlimited", now, false);
        entries = res.entries;
        index = res.index;
        shapes = canonicalShapeList(nextShapes);
        const present = new Set(shapes.map((s) => s.id));
        selectedIds = [...new Set(nextSel)].filter((id) => present.has(id));
        notes = normalizeNotes(nextNotes);
        workplane = normalizePlacementWorkplane(nextWp);
        const snap = deepSnapshot(shapes, selectedIds, notes, workplane, workspace);
        expected = res.changed ? [...expected.slice(0, index), snap] : expected.map((v, i) => (i === index ? snap : v));
      };

      const jumpTo = (to: number) => {
        const from = index;
        const resolved = historyStateAt(entries, to)!;
        const jumped = jumpEditorHistoryState(entries, from, to);
        entries = jumped.entries;
        index = jumped.index;
        workspace = workspaceAcrossHistory(entries, from, to, workspace);
        shapes = resolved.shapes;
        selectedIds = resolved.selectedIds;
        notes = resolved.notes;
        workplane = resolved.placementWorkplane;
        expect(deepSnapshot(shapes, selectedIds, notes, workplane, workspace)).toBe(expected[index]);
      };

      for (let step = 0; step < 20; step += 1) {
        const action = Math.floor(rand() * 11);
        if (action === 0) {
          // Tube / bentTube with bell end toggle
          const kind = rand() < 0.5 ? "tube" : "bentTube";
          const base = { ...makeShapeFromAsset(assetByKind(kind), { x: step * 5, z: 0 }), id: nextId(kind) };
          const withBell = canonicalizeShape({
            ...base,
            ...tubeBellTogglePatch(base, pick(["start", "end", "both", "none"] as const), 0.25),
          });
          commit([...shapes, withBell], [withBell.id]);
        } else if (action === 1) {
          // Egg with open wall
          const egg = { ...makeShapeFromAsset(assetByKind("egg"), { x: step * 4, z: 10 }), id: nextId("egg") };
          const opened = canonicalizeShape({ ...egg, ...eggOpenWallPatch(true) });
          commit([...shapes, opened], [opened.id]);
        } else if (action === 2) {
          // Panel scale + companion shaft/slot hole
          const scale = { ...makeShapeFromAsset(assetByKind("panelScale"), { x: step * 4, z: -10 }), id: nextId("scale") };
          const patched = canonicalizeShape({
            ...scale,
            ...panelScaleSettingsPatch(scale, { panelScaleType: rand() < 0.5 ? "dial" : "linear" }),
          });
          const holeRaw = panelScaleCompanionHole(patched);
          const additions = holeRaw
            ? [patched, canonicalizeShape({ ...holeRaw, id: nextId("scale-hole"), name: "Hole" } as WorkplaneShape)]
            : [patched];
          commit([...shapes, ...additions], [additions[additions.length - 1].id]);
        } else if (action === 3) {
          // Pipe fitting with curved branch
          const pf = { ...makeShapeFromAsset(assetByKind("pipeFitting"), { x: 0, z: step * 4 }), id: nextId("pf") };
          const curved = canonicalizeShape({
            ...pf,
            pipeFittingKind: pick(["tee", "wye"] as const),
            pipeFittingCurvedBranch: rand() < 0.7,
          });
          expect(pipeFittingPlan(curved)).toBeTruthy();
          commit([...shapes, curved], [curved.id]);
        } else if (action === 4 && shapes.length > 0) {
          // Pulled-side resized copy
          const src = pick(shapes);
          const clone = cloneWorkplaneShapesWithFreshIds([src], "copy")[0];
          const copy = canonicalizeShape({
            ...resizedCopy(clone, { width: 1 + rand() * 0.5, depth: 1 + rand() * 0.3, height: 1 }),
            x: clone.x + 15,
          });
          commit([...shapes, copy], [copy.id]);
        } else if (action === 5) {
          // Hole pattern perimeter settings + note
          const pattern = normalizeHolePattern({
            arrangement: "perimeter",
            edgeBorder: 3 + rand() * 5,
            spacing: 4 + rand() * 6,
            size: 2 + rand() * 3,
          });
          const note: WorkplaneNote = {
            id: nextId("note"),
            text: `perimeter ${pattern.edgeBorder.toFixed(1)}`,
            x: 0,
            y: 10,
            z: 0,
          };
          commit(shapes, selectedIds, [...notes, note]);
        } else if (action === 6) {
          // Placement workplane change
          const nextWp: PlacementWorkplane = {
            origin: [step, 5, 0],
            normal: [0, 1, 0],
            u: [1, 0, 0],
            v: [0, 0, 1],
          };
          commit(shapes, selectedIds, notes, nextWp);
        } else if (action === 7 && shapes.length > 0) {
          // Delete a shape
          const gone = pick(shapes);
          commit(shapes.filter((s) => s.id !== gone.id), []);
        } else if (action === 8 && index > 0) {
          jumpTo(index - 1);
        } else if (action === 9 && index < entries.length - 1) {
          jumpTo(index + 1);
        } else if (action === 10 && entries.length > 1) {
          jumpTo(Math.floor(rand() * entries.length));
        }
      }

      // Full sweep back to 0 and forward to tip
      for (let i = index - 1; i >= 0; i -= 1) jumpTo(i);
      for (let i = 1; i < entries.length; i += 1) jumpTo(i);

      // Mid-history .lyl export/import round-trip preserves both current state and full undo/redo stack
      if (seed % 10 === 0 && entries.length >= 3) {
        const mid = Math.floor(entries.length / 2);
        jumpTo(mid);
        const bytes = await exportLylProject({
          projectId: `probe-${seed}`,
          projectName: `Probe ${seed}`,
          createdAt: 1,
          modifiedAt: 2,
          shapes,
          notes,
          history: entries,
          historyIndex: mid,
          assets: [],
          attachments: [],
          workspace,
          placementWorkplane: workplane,
        });
        const imported = await importLylProject(bytes);
        expect(imported.historyIndex).toBe(mid);
        expect(imported.history).toHaveLength(entries.length);
        for (let i = 0; i < entries.length; i += 1) {
          const st = historyStateAt(imported.history!, i)!;
          const wsAt = workspaceAcrossHistory(imported.history!, mid, i, imported.workspace);
          expect(deepSnapshot(st.shapes, st.selectedIds, st.notes, st.placementWorkplane, wsAt)).toBe(expected[i]);
        }
      }
    }
  });
});
