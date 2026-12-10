// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Discussion #2509: the explanation of a setting sits behind a small "i" that opens it, and a Gridfinity bin's settings
 * past the basics are folded into groups that open on their header.
 */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(fields: Partial<WorkplaneShape>) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const bin = { width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin" as const, gridfinityLip: true };

describe("explanations behind an i and folded groups", () => {
  it("hides a setting's explanation until its i is pressed, and hides it again", () => {
    const panel = mount(bin);
    const hint = () => panel.querySelector<HTMLElement>(".property-hint, .select-property-hint")!;
    const info = () => panel.querySelector<HTMLButtonElement>(".property-info")!;
    expect(hint().hidden).toBe(true);
    expect(info().getAttribute("aria-expanded")).toBe("false");
    act(() => info().click());
    expect(hint().hidden).toBe(false);
    expect(info().getAttribute("aria-expanded")).toBe("true");
    act(() => info().click());
    expect(hint().hidden).toBe(true);
  });

  it("folds a bin's lip, label, open-side and overhang settings into closed groups after the basics", () => {
    const panel = mount(bin);
    const sections = [...panel.querySelectorAll<HTMLElement>(".property-section")];
    expect(sections.map((section) => section.querySelector(".property-section-header")!.textContent)).toEqual(["Lip, magnets and corners", "Label shelves", "Open sides", "Overhang"]);
    sections.forEach((section) => expect(section.classList.contains("collapsed")).toBe(true));
    const basics = panel.textContent!.indexOf("Wall thickness");
    expect(basics).toBeGreaterThan(-1);
    expect(basics).toBeLessThan(panel.textContent!.indexOf("Lip, magnets and corners"));
    act(() => sections[1].querySelector<HTMLButtonElement>(".property-section-header")!.click());
    expect(panel.querySelectorAll(".property-section")[1].classList.contains("collapsed")).toBe(false);
  });

  it("keeps a group open, and the i reachable by Tab, when a setting changes", () => {
    const update = (fields: Partial<WorkplaneShape>) => {
      const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
      const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...bin, ...fields } as WorkplaneShape;
      act(() => root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {} })));
    };
    const panel = mount(bin);
    expect(panel.querySelector<HTMLButtonElement>(".property-info")!.tabIndex).toBe(0);
    act(() => panel.querySelectorAll<HTMLButtonElement>(".property-section-header")[1].click());
    update({ gridfinityOpenBack: true });
    expect(panel.querySelectorAll(".property-section")[1].classList.contains("collapsed")).toBe(false);
  });

  it("leaves a baseplate's settings unfolded", () => {
    expect(mount({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5 }).querySelector(".property-section")).toBeNull();
  });
});
