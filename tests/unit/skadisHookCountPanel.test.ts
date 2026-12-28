// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { t } from "@/lib/i18n";
import { skadisHolderDepth } from "@/lib/skadisGeometry";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The number of hooks in the panel of a Nordic Hook, Box and Cup (Discussion #3172): it shows how many there are, and a
 * number typed spreads them, or makes the part wider where it has no room for them.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount(assetId: string, overrides: Partial<WorkplaneShape>) {
  const asset = libraryShapeAssets.find((entry) => entry.id === assetId)!;
  const shape: WorkplaneShape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "part", ...overrides };
  const onUpdate = vi.fn();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape,
    snap: 1,
    snapOpen: false,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onUpdate,
    onSnapChange: vi.fn(),
    onSnapOpenChange: vi.fn(),
    onUnitsChange: vi.fn(),
    showStuds: false,
    onObjectSnapChange: vi.fn(),
    onSnapHighlightChange: vi.fn(),
  })));
  return { container: host, onUpdate };
}

/** The field whose label is this, typed into and confirmed with Enter. */
function countField(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>(".property-slider-row, .property-row, label, div")].filter((row) => row.textContent?.startsWith(t("prop.skadisHookCount"))).map((row) => row.querySelector<HTMLInputElement>("input:not([type=range])")).find(Boolean) ?? null;
}

function type(container: HTMLElement, value: string) {
  const input = countField(container)!;
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  act(() => input.blur());
}

const box = { width: 124, height: 60 };

describe("the number of hooks in the panel", () => {
  it("shows how many there are and keeps a smaller number typed, without changing the size", () => {
    const { container, onUpdate } = mount("skadisBin", box);
    expect(countField(container)?.value).toBe("3");
    type(container, "2");
    expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual({ skadisHookCount: 2 });
  });

  it("says how they are spread, and 0 gives one at every slot again", () => {
    const { container, onUpdate } = mount("skadisBin", { ...box, skadisHookCount: 2 });
    expect(countField(container)?.value).toBe("2");
    expect(container.textContent).toContain(t("skadis.layoutHintCount", { hooks: 2, pegs: 2 }));
    type(container, "0");
    expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual({ skadisHookCount: undefined });
    expect("skadisHookCount" in onUpdate.mock.calls.at(-1)![0]).toBe(true);
  });

  it("makes a box wider that has no room for the number", () => {
    const { container, onUpdate } = mount("skadisBin", { width: 40, height: 60 });
    expect(countField(container)?.value).toBe("1");
    type(container, "2");
    const patch = onUpdate.mock.calls.at(-1)![0];
    expect(patch.skadisHookCount).toBe(2);
    expect(patch.width).toBeCloseTo(46.6, 6);
  });

  it("changes the width only, also with Keep proportions on", () => {
    const { container, onUpdate } = mount("skadis", { width: 30, height: 30 });
    type(container, "3");
    const [patch, options] = onUpdate.mock.calls.at(-1)!;
    const shape = { ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "skadis")!, { x: 0, z: 0, elevation: 0 }), id: "part", width: 30, height: 30 };
    const kept = { ...shape, ...patchFromInspector(shape, patch, options, true, null) };
    expect(kept.width).toBeCloseTo(86.6, 6);
    expect(kept.height).toBe(30);
    expect(kept.depth).toBeCloseTo(shape.depth!, 6);
  });

  it("ends the slider at the slots there are, so dragging it never changes the size", () => {
    const { container } = mount("skadisBin", { ...box, skadisHookCount: 1 });
    expect(container.querySelector<HTMLInputElement>('[data-property="skadisHookCount"] input[type=range]')?.max).toBe("3");
  });

  it("leaves the size alone with 0 or 1, on a plate narrower than a hook with its margins too", () => {
    const { container, onUpdate } = mount("skadis", { width: 5, skadisHookCount: 2 });
    type(container, "0");
    const patch = onUpdate.mock.calls.at(-1)![0];
    expect(patch).toEqual({ skadisHookCount: undefined });
    expect("skadisHookCount" in patch).toBe(true);
  });

  it("takes no more than are kept on a part drawn very wide", () => {
    const { container, onUpdate } = mount("skadisBin", { width: 1600, height: 60 });
    type(container, "35");
    expect(onUpdate.mock.calls.at(-1)?.[0].skadisHookCount).toBe(32);
  });

  it("keeps a round cup round when it grows", () => {
    const { container, onUpdate } = mount("skadisCup", {});
    type(container, "3");
    const patch = onUpdate.mock.calls.at(-1)![0];
    expect(patch.width).toBeGreaterThan(80);
    expect(skadisHolderDepth(patch.depth)).toBeCloseTo(patch.width, 6);
  });

  it("is on the hook plate too, not on the board, and not while the hooks are placed by hand", () => {
    const clear = () => {
      act(() => root?.unmount());
      host?.remove();
    };
    expect(countField(mount("skadis", { width: 90 }).container)?.value).toBe("3");
    clear();
    expect(countField(mount("skadisBoard", {}).container)).toBeNull();
    clear();
    expect(countField(mount("skadisBin", { ...box, skadisHookMarks: "H-H" }).container)).toBeNull();
  });

  it("fills the grid for placing by hand with the number of hooks there are", () => {
    const { container, onUpdate } = mount("skadisBin", { ...box, skadisHookCount: 2 });
    const toggle = [...container.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.startsWith(t("prop.skadisHookMarks")))!.querySelector<HTMLInputElement>("input[role=switch]")!;
    act(() => toggle.click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: "H-H/P-P" });
  });
});
