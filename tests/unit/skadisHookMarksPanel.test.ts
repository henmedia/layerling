// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Hooks placed by hand in the panel of a Nordic Box and Hook: a switch, and with it on a grid of the places on the back
 * whose buttons turn a hook into a peg, a peg into nothing and nothing into a hook.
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

function switchNamed(container: HTMLElement, label: string) {
  return [...container.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.startsWith(label))?.querySelector<HTMLInputElement>("input[role=switch]") ?? null;
}

const box = { width: 70, height: 120 };

describe("hooks placed by hand in the panel", () => {
  it("offers the switch on the box, off, without a grid, and turning it on writes the places out as they are", () => {
    const { container, onUpdate } = mount("skadisBin", box);
    const toggle = switchNamed(container, t("prop.skadisHookMarks"));
    expect(toggle).not.toBeNull();
    expect(toggle!.checked).toBe(false);
    expect(container.querySelector(".skadis-hook-mark-grid")).toBeNull();
    expect(switchNamed(container, t("prop.skadisHookEveryRow"))).not.toBeNull();
    act(() => toggle!.click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: "HH/PP/PP" });
  });

  it("starts from hooks in every row when those are on", () => {
    const { container, onUpdate } = mount("skadisBin", { ...box, skadisHookEveryRow: true });
    act(() => switchNamed(container, t("prop.skadisHookMarks"))!.click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: "HH/HH/HH" });
  });

  it("shows a button for every place, row by row from the top, and a click moves it on to the next mark", () => {
    const { container, onUpdate } = mount("skadisBin", { ...box, skadisHookMarks: "H-/PP/PP" });
    const buttons = [...container.querySelectorAll<HTMLButtonElement>(".skadis-hook-mark-grid button")];
    expect(buttons.map((button) => button.dataset.mark)).toEqual(["hook", "none", "peg", "peg", "peg", "peg"]);
    for (const button of buttons) expect(button.getAttribute("aria-label")).toBeTruthy();
    act(() => buttons[0].click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: "P-/PP/PP" });
    act(() => buttons[1].click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: "HH/PP/PP" });
    act(() => buttons[5].click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: "H-/PP/P-" });
    // With the places picked by hand, hooks in every row is not offered, and the line under the width counts them.
    expect(switchNamed(container, t("prop.skadisHookEveryRow"))).toBeNull();
    expect(container.textContent).toContain(t("skadis.layoutHintMarks", { hooks: 1, pegs: 4, empty: 1 }));
    // Turning it off gives the placing back to the part.
    act(() => switchNamed(container, t("prop.skadisHookMarks"))!.click());
    expect(onUpdate.mock.calls.at(-1)?.[0]).toStrictEqual({ skadisHookMarks: undefined });
  });

  it("warns when no hook is left", () => {
    const withHook = mount("skadisBin", { ...box, skadisHookMarks: "-P/--/--" });
    expect(withHook.container.textContent).toContain(t("skadis.hookMarksNoHook"));
    act(() => root?.unmount());
    host?.remove();
    const fine = mount("skadisBin", { ...box, skadisHookMarks: "-H/--/--" });
    expect(fine.container.textContent).not.toContain(t("skadis.hookMarksNoHook"));
  });

  it("offers it on the hook plate and the cup too", () => {
    const hook = mount("skadis", { width: 110, height: 60, skadisHookMarks: "-H-/HPH" });
    expect(hook.container.querySelectorAll(".skadis-hook-mark-grid button")).toHaveLength(6);
    act(() => root?.unmount());
    host?.remove();
    const cup = mount("skadisCup", {});
    expect(switchNamed(cup.container, t("prop.skadisHookMarks"))).not.toBeNull();
  });

  it("leaves the board without it", () => {
    const { container } = mount("skadisBoard", {});
    expect(switchNamed(container, t("prop.skadisHookMarks"))).toBeNull();
  });

  it("clears the marks when another part is chosen", () => {
    const { container, onUpdate } = mount("skadisBin", { ...box, skadisHookMarks: "H-/PP/PP" });
    const select = [...container.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.textContent?.startsWith(t("prop.skadisPart")))?.querySelector("select");
    expect(select).toBeTruthy();
    // React tracks the value it set; the setter of the element's prototype makes the change one React sees.
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "cup");
      select!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const patch = onUpdate.mock.calls.at(-1)![0];
    expect(patch).toMatchObject({ skadisPart: "cup" });
    expect("skadisHookMarks" in patch).toBe(true);
    expect(patch.skadisHookMarks).toBeUndefined();
  });
});
