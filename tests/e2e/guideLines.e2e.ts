// @vitest-environment jsdom
import { act, createElement, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_GUIDE_LINE_SETTINGS, GuideLinePanel, type GuideLineSettings } from "@/components/workplane/GuideLinePanel";
import { NoteOverlay, type NoteOverlayState } from "@/components/workplane/ViewportOverlays";
import { activePlateSpan, guideLineAxisTargets, guideLineIntersections, guideLinesForBox, noteToGuideLine } from "@/lib/guideLines";
import { setLanguage } from "@/lib/i18n";
import { objectSnapOffset, shiftSnapBox, type SnapBox } from "@/lib/objectSnap";
import { unionReferenceBoxes } from "@/lib/referencePoints";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { useEditorNotes } from "@/lib/useEditorNotes";
import { guideLines } from "@/lib/workplaneNotes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function shapeBox(shape: WorkplaneShape) {
  const halfW = shape.width / 2;
  const halfD = shape.depth / 2;
  return {
    minX: shape.x - halfW,
    maxX: shape.x + halfW,
    minY: shape.elevation,
    maxY: shape.elevation + shape.height,
    minZ: shape.z - halfD,
    maxZ: shape.z + halfD,
  };
}

function snapTargetsForGuideLines(notes: readonly WorkplaneNote[], visible: boolean): SnapBox[] {
  if (!visible) return [];
  const segments = guideLines(notes).flatMap((note) => {
    const seg = noteToGuideLine(note);
    return seg ? [seg] : [];
  });
  const { x, z } = guideLineAxisTargets(segments);
  const crossings = guideLineIntersections(segments);
  return [
    ...crossings.map((pt): SnapBox => ({ minX: pt.x, maxX: pt.x, minZ: pt.z, maxZ: pt.z })),
    ...x.map((target): SnapBox => ({ minX: target.value, maxX: target.value, minZ: target.from, maxZ: target.to, onlyAxis: "x" })),
    ...z.map((target): SnapBox => ({ minX: target.from, maxX: target.to, minZ: target.value, maxZ: target.value, onlyAxis: "z" })),
  ];
}

describe("guide lines end-to-end flow (#128)", () => {
  it("adds a guide line at an offset from a body's edge, snaps a dragged second body to it, and deletes it via its card", () => {
    const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
    // First body: 40 x 20 x 10 mm centred at (0, 0) -> X in [-20, 20], Z in [-10, 10], top at Y = 10
    const bodyA: WorkplaneShape = { ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }), width: 40, depth: 20, height: 10 };
    // Second body: 10 x 10 x 10 mm dragged near the guide line
    const bodyB: WorkplaneShape = { ...makeShapeFromAsset(boxAsset, { x: 40, z: 30 }), width: 10, depth: 10, height: 10 };

    let latestNotes: WorkplaneNote[] = [];
    let historySnapshots: WorkplaneNote[][] = [[]];
    let notesVisibleState = true;

    function Harness() {
      const [notes, setNotes] = useState<WorkplaneNote[]>([]);
      const notesRef = useRef<WorkplaneNote[]>([]);
      notesRef.current = notes;
      latestNotes = notes;

      const [settings, setSettings] = useState<GuideLineSettings>({ ...DEFAULT_GUIDE_LINE_SETTINGS });
      const [panelOpen, setPanelOpen] = useState(true);

      const commitNotes = (next: WorkplaneNote[]) => {
        notesRef.current = next;
        setNotes(next);
        historySnapshots = [...historySnapshots, next];
      };

      const { addGuideLines, removeNote, removeAllGuideLines, updateNote } = useEditorNotes({
        notesRef,
        setNotes,
        commitNotes,
        setNotice: () => {},
        setNotesVisible: (next) => {
          notesVisibleState = typeof next === "function" ? next(notesVisibleState) : next;
        },
      });

      const apply = (offsetOverride?: number) => {
        const box = unionReferenceBoxes([shapeBox(bodyA)]);
        if (!box) return;
        const plate = activePlateSpan(DEFAULT_WORKPLANE_WORKSPACE, 0);
        const offset = typeof offsetOverride === "number" ? offsetOverride : settings.offset;
        addGuideLines(guideLinesForBox(box, settings.edges, offset, plate));
        setPanelOpen(false);
      };

      const overlay: NoteOverlayState = {
        notes: notes.map((note) => ({
          id: note.id,
          index: 0,
          text: "",
          collapsed: Boolean(note.collapsed),
          attached: false,
          point: note.kind === "point",
          line: note.kind === "line",
          x: note.x,
          y: note.y,
          z: note.z,
          x2: note.x2,
          y2: note.y2,
          z2: note.z2,
          screenX: 200,
          screenY: 150,
          behind: false,
          flipped: false,
        })),
      };

      return createElement(
        "div",
        null,
        panelOpen
          ? createElement(GuideLinePanel, {
              targetName: bodyA.name,
              settings,
              workspace: DEFAULT_WORKPLANE_WORKSPACE,
              onChange: (patch) => setSettings((cur) => ({ ...cur, ...patch })),
              onApply: apply,
              onCancel: () => setPanelOpen(false),
            })
          : null,
        createElement(NoteOverlay, {
          overlay,
          pointCardOffset: { x: 0, y: 0 },
          pointCardOffsets: {},
          onPointCardOffsetChange: () => {},
          onRemoveAllGuideLines: removeAllGuideLines,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onPointChange: () => {},
          editingId: null,
          onPinPointerDown: () => {},
          onPinPointerMove: () => {},
          onPinPointerUp: () => {},
          onToggle: (id) => {
            const target = notesRef.current.find((n) => n.id === id);
            if (target) updateNote(id, { collapsed: !target.collapsed });
          },
          onTextChange: () => {},
          onTextCommit: () => {},
          onRemove: removeNote,
          onEditingIdChange: () => {},
        }),
      );
    }

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(Harness));
    });

    // Type offset 5 mm inwards from Left edge (x = -20 + 5 = -15) and click Apply
    const offsetInput = container.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
    const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setInputValue.call(offsetInput, "5");
      offsetInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const applyBtn = container.querySelector<HTMLButtonElement>('[data-testid="guide-line-apply"]')!;
    act(() => {
      applyBtn.click();
    });

    expect(latestNotes).toHaveLength(1);
    expect(latestNotes[0]).toMatchObject({
      kind: "line",
      x: -15,
      y: 10,
      z: -DEFAULT_WORKPLANE_WORKSPACE.depth / 2,
      x2: -15,
      y2: 10,
      z2: DEFAULT_WORKPLANE_WORKSPACE.depth / 2,
      collapsed: true,
    });

    // Drag bodyB (width 10) so its left edge is at -14.4 (0.6 mm from the guide line at x = -15)
    const draggedRaw = { minX: -14.4, maxX: -4.4, minZ: 25, maxZ: 35 };
    const snap = objectSnapOffset(draggedRaw, snapTargetsForGuideLines(latestNotes, true), 1.5);
    expect(snap.dx).toBeCloseTo(-0.6, 6);
    expect(snap.dz).toBeNull();
    const landed = shiftSnapBox(draggedRaw, snap.dx ?? 0, snap.dz ?? 0);
    expect(landed.minX).toBeCloseTo(-15, 6);

    // Hidden notes -> no snapping
    const hiddenSnap = objectSnapOffset(draggedRaw, snapTargetsForGuideLines(latestNotes, false), 1.5);
    expect(hiddenSnap.dx).toBeNull();
    expect(hiddenSnap.dz).toBeNull();

    // Open the guide line's card via its orange pin and delete it
    const pin = container.querySelector<HTMLButtonElement>(".guide-line-pin")!;
    expect(pin).not.toBeNull();
    act(() => {
      pin.click();
    });
    const deleteBtn = container.querySelector<HTMLButtonElement>(".guide-line-card .note-action.danger")!;
    expect(deleteBtn).not.toBeNull();
    act(() => {
      deleteBtn.click();
    });

    expect(latestNotes).toHaveLength(0);
    expect(historySnapshots).toHaveLength(4); // initial, added, opened card, deleted
  });
});
