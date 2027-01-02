// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hiddenPlates,
  hiddenPlateSurfaces,
  isPlateHidden,
  otherPlatesHiddenToggled,
  plateCenterX,
  plateCenterZ,
  plateHiddenToggled,
  shapesMovedToPlate,
  type PlateWorkspace,
} from "@/lib/buildPlates";
import { PlateBar, type PlateBarPlate } from "@/components/workplane/PlateBar";
import { setHiddenWorkplanePlates, showWorkplanePlates } from "@/components/workplane/viewportScene";
import { setLanguage, t } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function box(id: string, x: number, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    x,
    z,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    color: "#3b82f6",
    ...extra,
  } as WorkplaneShape;
}

const THREE_PLATES: PlateWorkspace = { width: 200, depth: 200, plates: ["", "Lid", "Clips"] };
const FOUR_PLATES_2X2: PlateWorkspace = { width: 200, depth: 200, plates: ["", "", "", ""], platesPerRow: 2 };
const ONE_PLATE: PlateWorkspace = { width: 200, depth: 200 };

describe("build plate hiding pure functions (Discussion #3339)", () => {
  it("detects empty, partially hidden, and fully hidden plates including holes, locked shapes, and reference images", () => {
    const p0 = plateCenterX(THREE_PLATES, 0);
    const p1 = plateCenterX(THREE_PLATES, 1);
    const shapes = [
      // Plate 0: partially hidden (1 visible solid, 1 hidden hole)
      box("a", p0, 0),
      box("b", p0 + 10, 0, { hole: true, hidden: true }),
      // Plate 1: completely hidden (locked solid + reference image + loose hole)
      box("c", p1, 0, { locked: true, hidden: true }),
      box("img", p1 + 5, 0, { imagePlate: { dataUrl: "data:image/png;base64,", width: 20, depth: 20 } as WorkplaneShape["imagePlate"], hidden: true }),
      box("h", p1 - 5, 0, { hole: true, hidden: true }),
      // Plate 2: empty
    ];

    expect(hiddenPlates(THREE_PLATES, shapes)).toEqual([false, true, false]);
    expect(isPlateHidden(THREE_PLATES, shapes, 0)).toBe(false);
    expect(isPlateHidden(THREE_PLATES, shapes, 1)).toBe(true);
    expect(isPlateHidden(THREE_PLATES, shapes, 2)).toBe(false);
    expect(hiddenPlateSurfaces(THREE_PLATES, shapes)).toEqual([false, true, false]);
  });

  it("keeps the plate surface visible on a single-plate design even when all bodies are hidden", () => {
    const shapes = [box("only", 0, 0, { hidden: true })];
    expect(hiddenPlates(ONE_PLATE, shapes)).toEqual([true]);
    expect(hiddenPlateSurfaces(ONE_PLATE, shapes)).toEqual([false]);
  });

  it("handles multiple rows (platesPerRow) accurately", () => {
    const shapes = [
      box("r0c0", plateCenterX(FOUR_PLATES_2X2, 0), plateCenterZ(FOUR_PLATES_2X2, 0)),
      box("r0c1", plateCenterX(FOUR_PLATES_2X2, 1), plateCenterZ(FOUR_PLATES_2X2, 1), { hidden: true }),
      box("r1c0", plateCenterX(FOUR_PLATES_2X2, 2), plateCenterZ(FOUR_PLATES_2X2, 2), { hidden: true }),
      box("r1c1", plateCenterX(FOUR_PLATES_2X2, 3), plateCenterZ(FOUR_PLATES_2X2, 3)),
    ];
    expect(hiddenPlates(FOUR_PLATES_2X2, shapes)).toEqual([false, true, true, false]);
    expect(hiddenPlateSurfaces(FOUR_PLATES_2X2, shapes)).toEqual([false, true, true, false]);
  });

  it("toggles a single plate: empty is no-op, partial hides the rest, full shows all including previously hidden, and clears selection of hidden shapes", () => {
    const p0 = plateCenterX(THREE_PLATES, 0);
    const p1 = plateCenterX(THREE_PLATES, 1);
    const initial = [
      box("a0", p0, 0),
      box("a1", p0 + 15, 0, { hidden: true }),
      box("a2", p0 - 15, 0, { locked: true }),
      box("b0", p1, 0),
    ];

    // Empty plate 2
    const emptyRes = plateHiddenToggled(THREE_PLATES, initial, ["a0", "b0"], 2);
    expect(emptyRes.empty).toBe(true);
    expect(emptyRes.changed).toBe(0);
    expect(emptyRes.selectedIds).toEqual(["a0", "b0"]);

    // Partially hidden plate 0 -> hides the remaining shapes (including locked), removes plate 0 from selection, keeps plate 1 selection
    const hideRes = plateHiddenToggled(THREE_PLATES, initial, ["a0", "a2", "b0"], 0);
    expect(hideRes.empty).toBe(false);
    expect(hideRes.hidden).toBe(true);
    expect(hideRes.changed).toBe(2);
    expect(hideRes.shapes.filter((s) => s.id.startsWith("a")).every((s) => s.hidden)).toBe(true);
    expect(hideRes.shapes.find((s) => s.id === "b0")?.hidden).toBeFalsy();
    expect(hideRes.selectedIds).toEqual(["b0"]);

    // Undo restores exact prior state (a1 still hidden, a0 and a2 visible)
    expect(initial.find((s) => s.id === "a1")?.hidden).toBe(true);
    expect(initial.find((s) => s.id === "a0")?.hidden).toBeUndefined();

    // Toggling hidden plate 0 again -> shows all shapes on plate 0, including a1 that was hidden before
    const showRes = plateHiddenToggled(THREE_PLATES, hideRes.shapes, ["b0"], 0);
    expect(showRes.hidden).toBe(false);
    expect(showRes.changed).toBe(3);
    expect(showRes.shapes.filter((s) => s.id.startsWith("a")).every((s) => !s.hidden)).toBe(true);
    expect(showRes.selectedIds).toEqual(["b0"]);
  });

  it("Shift+click (otherPlatesHiddenToggled) hides other plates, leaves active as-is unless fully hidden, and toggles others back when already hidden", () => {
    const p0 = plateCenterX(THREE_PLATES, 0);
    const p1 = plateCenterX(THREE_PLATES, 1);
    const p2 = plateCenterX(THREE_PLATES, 2);
    const initial = [
      box("a0", p0, 0),
      box("b0", p1, 0),
      box("b1", p1 + 10, 0, { hidden: true }), // partially hidden active plate
      box("c0", p2, 0),
    ];

    // Isolate plate 1: hides a0 and c0, leaves b0 visible and b1 still hidden, removes a0 & c0 from selection
    const isolated = otherPlatesHiddenToggled(THREE_PLATES, initial, ["a0", "b0", "c0"], 1);
    expect(isolated.noOthers).toBe(false);
    expect(isolated.hidden).toBe(true);
    expect(isolated.changed).toBe(2);
    expect(isolated.shapes.find((s) => s.id === "a0")?.hidden).toBe(true);
    expect(isolated.shapes.find((s) => s.id === "c0")?.hidden).toBe(true);
    expect(isolated.shapes.find((s) => s.id === "b0")?.hidden).toBeFalsy();
    expect(isolated.shapes.find((s) => s.id === "b1")?.hidden).toBe(true);
    expect(isolated.selectedIds).toEqual(["b0"]);

    // Shift+click again while others are all hidden -> brings others back
    const restored = otherPlatesHiddenToggled(THREE_PLATES, isolated.shapes, ["b0"], 1);
    expect(restored.hidden).toBe(false);
    expect(restored.changed).toBe(2);
    expect(restored.shapes.find((s) => s.id === "a0")?.hidden).toBe(false);
    expect(restored.shapes.find((s) => s.id === "c0")?.hidden).toBe(false);

    // If active plate itself is completely hidden, Shift+click shows active while hiding others
    const activeWasHidden = [
      box("a0", p0, 0),
      box("b0", p1, 0, { hidden: true }),
      box("c0", p2, 0),
    ];
    const unhidActive = otherPlatesHiddenToggled(THREE_PLATES, activeWasHidden, ["a0"], 1);
    expect(unhidActive.hidden).toBe(true);
    expect(unhidActive.changed).toBe(3);
    expect(unhidActive.shapes.find((s) => s.id === "b0")?.hidden).toBe(false);
    expect(unhidActive.shapes.find((s) => s.id === "a0")?.hidden).toBe(true);
    expect(unhidActive.shapes.find((s) => s.id === "c0")?.hidden).toBe(true);
    expect(unhidActive.selectedIds).toEqual([]);

    // No bodies on other plates -> noOthers
    const onlyActive = [box("a0", p0, 0)];
    expect(otherPlatesHiddenToggled(THREE_PLATES, onlyActive, ["a0"], 0).noOthers).toBe(true);
  });

  it("unhides a hidden plate automatically when a new or moved visible body lands on it", () => {
    const p0 = plateCenterX(THREE_PLATES, 0);
    const p1 = plateCenterX(THREE_PLATES, 1);
    const shapes = [
      box("a0", p0, 0),
      box("b0", p1, 0, { hidden: true }),
    ];
    expect(hiddenPlateSurfaces(THREE_PLATES, shapes)).toEqual([false, true, false]);

    // Adding a visible shape on plate 1
    const withNew = [...shapes, box("b1", p1 + 10, 0)];
    expect(hiddenPlateSurfaces(THREE_PLATES, withNew)).toEqual([false, false, false]);

    // Moving a visible shape onto plate 1
    const moved = shapesMovedToPlate(THREE_PLATES, shapes, new Set(["a0"]), 1);
    expect(hiddenPlateSurfaces(THREE_PLATES, moved)).toEqual([false, false, false]);
  });
});

describe("workplane plate surface visibility (viewportScene)", () => {
  it("combines per-plate hiding with the view bar switch and leaves the face workplane untouched", () => {
    const layer = new THREE.Group();
    const plate0 = new THREE.Group();
    plate0.userData.plateIndex = 0;
    const plate1 = new THREE.Group();
    plate1.userData.plateIndex = 1;
    const plate2 = new THREE.Group();
    plate2.userData.plateIndex = 2;
    const faceWp = new THREE.Group();
    faceWp.userData.faceWorkplane = true;
    layer.add(plate0, plate1, plate2, faceWp);

    expect(setHiddenWorkplanePlates(layer, [false, true, false])).toBe(true);
    expect(plate0.visible).toBe(true);
    expect(plate1.visible).toBe(false);
    expect(plate2.visible).toBe(true);
    expect(faceWp.visible).toBe(true);

    // Repeating same state is a no-op (no extra render)
    expect(setHiddenWorkplanePlates(layer, [false, true, false])).toBe(false);

    // View bar switch off hides all plates, leaves face workplane visible
    showWorkplanePlates(layer, false);
    expect(plate0.visible).toBe(false);
    expect(plate1.visible).toBe(false);
    expect(plate2.visible).toBe(false);
    expect(faceWp.visible).toBe(true);

    // View bar switch back on restores plates 0 and 2, keeps plate 1 hidden
    showWorkplanePlates(layer, true);
    expect(plate0.visible).toBe(true);
    expect(plate1.visible).toBe(false);
    expect(plate2.visible).toBe(true);
    expect(faceWp.visible).toBe(true);
  });
});

describe("PlateBar eye button and hidden chip", () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    host?.remove();
    host = null;
  });

  function renderBar(plates: PlateBarPlate[], active: number, spies = { onSelect: vi.fn(), onToggleHidden: vi.fn() }) {
    setLanguage("en");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(PlateBar, {
        plates,
        active,
        selectionCount: 0,
        perRow: 0,
        onPerRow: vi.fn(),
        onSelect: spies.onSelect,
        onAdd: vi.fn(),
        onShowAll: vi.fn(),
        onSelectBodies: vi.fn(),
        onRename: vi.fn(),
        onMove: vi.fn(),
        onRemove: vi.fn(),
        onToggleHidden: spies.onToggleHidden,
        onArrange: vi.fn(),
        onExport: vi.fn(),
        onClose: vi.fn(),
      }));
    });
    return { host, spies };
  }

  it("places the eye button after Trash, disables it on empty plates, and handles click / Shift+click", () => {
    const plates: PlateBarPlate[] = [
      { label: "Plate 1", name: "", bodies: 2, overhangs: 0, hidden: false },
      { label: "Plate 2: Lid", name: "Lid", bodies: 1, overhangs: 0, hidden: true },
      { label: "Plate 3", name: "", bodies: 0, overhangs: 0, hidden: false },
    ];
    const { host: el, spies } = renderBar(plates, 0);

    const eye = el.querySelector<HTMLButtonElement>('button[data-tool-card="view-plate-hide"]');
    const trash = el.querySelector<HTMLButtonElement>(`button[aria-label="${t("plates.remove")}"]`);
    expect(eye).not.toBeNull();
    expect(trash?.nextElementSibling).toBe(eye);
    expect(eye?.nextElementSibling?.className).toBe("plate-bar-separator");
    expect(eye?.disabled).toBe(false);
    expect(eye?.getAttribute("aria-pressed")).toBe("false");
    expect(eye?.title).toContain("Shift+click");
    expect(eye?.title).toContain("not exported");

    act(() => eye!.click());
    expect(spies.onToggleHidden).toHaveBeenLastCalledWith(false);

    act(() => {
      eye!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    expect(spies.onToggleHidden).toHaveBeenLastCalledWith(true);

    // Chip for hidden Plate 2 has is-hidden class, hidden title, keeps count, and click selects without toggling hidden
    const chips = el.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(chips[1].classList.contains("is-hidden")).toBe(true);
    expect(chips[1].title).toContain("hidden");
    expect(chips[1].querySelector(".plate-bar-chip-count")?.textContent).toBe("1");
    act(() => chips[1].click());
    expect(spies.onSelect).toHaveBeenCalledWith(1);
    expect(spies.onToggleHidden).toHaveBeenCalledTimes(2);
  });

  it("greys out the eye on an empty plate and disables export on a hidden plate", () => {
    const plates: PlateBarPlate[] = [
      { label: "Plate 1", name: "", bodies: 0, overhangs: 0, hidden: false },
      { label: "Plate 2", name: "", bodies: 2, overhangs: 0, hidden: true },
    ];
    const { host: el } = renderBar(plates, 0);
    const eyeEmpty = el.querySelector<HTMLButtonElement>('button[data-tool-card="view-plate-hide"]');
    expect(eyeEmpty?.disabled).toBe(true);
    expect(eyeEmpty?.title).toBe(t("plates.hideEmpty"));

    // Re-render with hidden plate 2 active
    act(() => {
      root!.render(createElement(PlateBar, {
        plates,
        active: 1,
        selectionCount: 0,
        perRow: 0,
        onPerRow: vi.fn(),
        onSelect: vi.fn(),
        onAdd: vi.fn(),
        onShowAll: vi.fn(),
        onSelectBodies: vi.fn(),
        onRename: vi.fn(),
        onMove: vi.fn(),
        onRemove: vi.fn(),
        onToggleHidden: vi.fn(),
        onArrange: vi.fn(),
        onExport: vi.fn(),
        onClose: vi.fn(),
      }));
    });
    const eyeHidden = el.querySelector<HTMLButtonElement>('button[data-tool-card="view-plate-hide"]');
    expect(eyeHidden?.disabled).toBe(false);
    expect(eyeHidden?.getAttribute("aria-pressed")).toBe("true");
    expect(eyeHidden?.getAttribute("aria-label")).toBe(t("plates.show"));
    const exportBtn = el.querySelector<HTMLButtonElement>(`button[aria-label="${t("plates.export")}"]`);
    expect(exportBtn?.disabled).toBe(true);
    expect(exportBtn?.title).toContain("hidden");
  });
});
