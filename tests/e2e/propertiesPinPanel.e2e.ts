// @vitest-environment jsdom
import { act, createElement, useCallback, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SelectionInspector, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import {
  emptySpaceSelectionAction,
  PROPERTIES_PINNED_STORAGE_KEY,
  readPropertiesPinned,
  writePropertiesPinned,
} from "@/lib/propertiesPin";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

function makeTwoShapes(): [WorkplaneShape, WorkplaneShape] {
  const box = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const cyl = toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!;
  return [
    { ...makeShapeFromAsset(box, { x: -20, z: 0 }), id: "body-a", name: "Box A" },
    { ...makeShapeFromAsset(cyl, { x: 20, z: 0 }), id: "body-b", name: "Cylinder B" },
  ];
}

function PinHarness({ initialSelected }: { initialSelected: string[] }) {
  const [shapes] = useState<WorkplaneShape[]>(() => makeTwoShapes());
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelected);
  const [pinned, setPinned] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>("");

  useEffect(() => {
    setPinned(readPropertiesPinned());
  }, []);

  const togglePinned = useCallback(() => {
    setPinned((current) => {
      const next = !current;
      writePropertiesPinned(next);
      return next;
    });
  }, []);

  const selectedShapes = shapes.filter((shape) => selectedIds.includes(shape.id));
  const selectedShape = selectedShapes.length === 1 ? selectedShapes[0] : null;
  const inspectorShown = selectedShapes.length > 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (emptySpaceSelectionAction({ pinned, inspectorShown, toolOpen: false, gesture: "escape" }) === "clear") {
        setSelectedIds([]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectorShown, pinned]);

  const clickEmptySpace = () => {
    const action = emptySpaceSelectionAction({ pinned, inspectorShown, toolOpen: false, gesture: "click" });
    if (action === "clear") {
      setSelectedIds([]);
      return;
    }
    setNotice(t("status.propertiesPinnedKept"));
  };

  return createElement(
    "div",
    null,
    createElement("button", { type: "button", "data-testid": "empty-space", onClick: clickEmptySpace }, "empty"),
    createElement("button", { type: "button", "data-testid": "pick-b", onClick: () => setSelectedIds(["body-b"]) }, "pick-b"),
    createElement("button", { type: "button", "data-testid": "pick-both", onClick: () => setSelectedIds(["body-a", "body-b"]) }, "pick-both"),
    createElement("div", { "data-testid": "status-notice" }, notice),
    selectedShape
      ? createElement(ShapeInspector, {
          shape: selectedShape,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: () => {},
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
          pinned,
          onTogglePinned: togglePinned,
        })
      : null,
    selectedShapes.length > 1
      ? createElement(SelectionInspector, {
          shapes: selectedShapes,
          onSetHole: () => {},
          onSetColor: () => {},
          onToggleLocked: () => {},
          onToggleHidden: () => {},
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
          pinned,
          onTogglePinned: togglePinned,
        })
      : null,
  );
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function mountHarness(initialSelected: string[] = ["body-a"]) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(PinHarness, { initialSelected })));
  return container;
}

function unmountHarness() {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
}

describe("Properties panel pin end-to-end flow (Discussion #3114)", () => {
  beforeEach(() => {
    window.localStorage.removeItem(PROPERTIES_PINNED_STORAGE_KEY);
  });

  afterEach(() => {
    unmountHarness();
    window.localStorage.removeItem(PROPERTIES_PINNED_STORAGE_KEY);
  });

  it("keeps panel open on empty click when pinned, closes on Escape, switches on other body, persists across reload, closes when unpinned, and works for two selected bodies", () => {
    const el = mountHarness(["body-a"]);
    const pinBtn = () => el.querySelector<HTMLButtonElement>('[data-testid="inspector-pin-button"]');
    const inspector = () => el.querySelector<HTMLElement>(".shape-inspector");

    // Default off
    expect(inspector()).not.toBeNull();
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("false");
    expect(pinBtn()?.classList.contains("active")).toBe(false);

    // Pin on -> click beside the body keeps panel open and shows status notice
    act(() => pinBtn()!.click());
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("true");
    expect(pinBtn()?.classList.contains("active")).toBe(true);
    expect(window.localStorage.getItem(PROPERTIES_PINNED_STORAGE_KEY)).toBe("true");

    act(() => el.querySelector<HTMLButtonElement>('[data-testid="empty-space"]')!.click());
    expect(inspector()).not.toBeNull();
    expect(el.querySelector('[data-testid="status-notice"]')?.textContent).toBe(t("status.propertiesPinnedKept"));

    // Clicking another body switches selection
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="pick-b"]')!.click());
    expect(inspector()?.getAttribute("aria-label")).toContain("Cylinder B");
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("true");

    // Two bodies selected -> SelectionInspector shows the same pinned state and stays open on empty click
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="pick-both"]')!.click());
    expect(el.querySelector(".selection-inspector")).not.toBeNull();
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("true");
    act(() => el.querySelector<HTMLButtonElement>('[data-testid="empty-space"]')!.click());
    expect(el.querySelector(".selection-inspector")).not.toBeNull();

    // Escape closes it even while pinned
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(inspector()).toBeNull();

    // Reload (unmount + remount) keeps the pin on
    unmountHarness();
    const reloaded = mountHarness(["body-a"]);
    const reloadedPin = reloaded.querySelector<HTMLButtonElement>('[data-testid="inspector-pin-button"]');
    expect(reloadedPin?.getAttribute("aria-pressed")).toBe("true");
    expect(reloadedPin?.classList.contains("active")).toBe(true);

    // Pin off -> click empty space closes the panel as before
    act(() => reloadedPin!.click());
    expect(reloaded.querySelector<HTMLButtonElement>('[data-testid="inspector-pin-button"]')?.getAttribute("aria-pressed")).toBe("false");
    expect(window.localStorage.getItem(PROPERTIES_PINNED_STORAGE_KEY)).toBe("false");
    act(() => reloaded.querySelector<HTMLButtonElement>('[data-testid="empty-space"]')!.click());
    expect(reloaded.querySelector(".shape-inspector")).toBeNull();
  });
});
