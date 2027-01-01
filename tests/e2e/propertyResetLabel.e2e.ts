// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollTo ??= () => {};

/**
 * A changed value has a small arrow beside its name that sets it back. The arrow stands in the row's label, and a
 * browser hands a click on a label to the first control inside it: the unit beside the number, the space round it
 * and the name all set the value back (Discussion #2072). They go to the number field; only the arrow sets back.
 */
let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(onUpdate: (patch: Partial<WorkplaneShape>) => void) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), height: 1 } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return [...container.querySelectorAll<HTMLElement>(".range-property")].find((row) => row.querySelector(".property-reset"))!;
}

describe("a changed value's reset arrow", () => {
  for (const spot of [".range-value-unit", ".range-value-control", ".range-property-name", ".range-control"]) {
    it(`is not pressed by a click on ${spot}`, () => {
      const onUpdate = vi.fn();
      const row = mount(onUpdate);
      act(() => row.querySelector<HTMLElement>(spot)!.click());
      expect(onUpdate).not.toHaveBeenCalled();
    });
  }

  it("sets the value back when it is clicked itself", () => {
    const onUpdate = vi.fn();
    const row = mount(onUpdate);
    act(() => row.querySelector<HTMLElement>(".property-reset")!.click());
    expect(onUpdate).toHaveBeenCalled();
  });
});

/** A solid box shows none of the open frame's rows (Discussion #2753); a changed one of an open frame still has its arrow. */
describe("an open frame's opening", () => {
  for (const kind of ["box", "roundedBox"] as const) {
    it(`has a reset arrow on a ${kind}`, () => {
      const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
      const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), boxFrame: true, boxFrameX: 5 } as WorkplaneShape;
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      act(() => {
        root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
      });
      const row = [...container.querySelectorAll<HTMLElement>(".range-property")].find((entry) => entry.textContent?.includes("Opening X"));
      expect(row?.querySelector(".property-reset")).toBeTruthy();
    });
  }
});

/** A bin made new has no magnet holes, so none of their rows (Discussion #2987); changed ones still have their arrows. */
describe("a Gridfinity part's own magnet", () => {
  for (const gridfinityType of ["bin", "baseplate"] as const) {
    it(`goes back to 6 x 2 mm in a round hole on a ${gridfinityType}`, () => {
      const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
      const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType, gridfinityMagnets: true, gridfinityMagnetDiameter: 5, gridfinityMagnetHeight: 3, gridfinityMagnetGap: 0.2, gridfinityMagnetShape: "hex" });
      const patches: Partial<WorkplaneShape>[] = [];
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      act(() => {
        root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: (patch) => patches.push(patch), onSnapChange: () => {}, onSnapOpenChange: () => {} }));
      });
      for (const label of ["Magnet size", "Magnet diameter", "Magnet height", "Play round the magnet", "Pocket shape"]) {
        const arrow = [...container.querySelectorAll<HTMLElement>(".property-reset")].find((button) => button.closest("label, .range-property, .select-property")?.textContent?.includes(label));
        expect(arrow, label).toBeTruthy();
        act(() => arrow!.click());
      }
      expect(patches[0]).toMatchObject({ gridfinityMagnetDiameter: 6, gridfinityMagnetHeight: 2 });
      expect(patches[1]).toMatchObject({ gridfinityMagnetDiameter: 6 });
      expect(patches[2]).toMatchObject({ gridfinityMagnetHeight: 2 });
      // The play goes back to what a six-sided hole starts with.
      expect(patches[3]).toMatchObject({ gridfinityMagnetGap: -0.05 });
      expect(patches[4]).toMatchObject({ gridfinityMagnetShape: "round" });
    });
  }

  it("has no arrow on the size when 6 x 2 mm with this much play is too wide for the foot", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityType: "bin", gridfinityMagnets: true, gridfinityMagnetGap: 0.5, gridfinityMagnetShape: "hex" });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
    });
    const labels = [...container.querySelectorAll<HTMLElement>(".property-reset")].map((button) => button.closest("label, .range-property, .select-property")?.textContent ?? "");
    expect(labels.some((label) => label.includes("Magnet size"))).toBe(false);
    expect(labels.some((label) => label.includes("Play round the magnet"))).toBe(true);
  });
});

/** The default insert is no size of a self-tapping screw: the arrow goes to that fastener's own standard. */
it("keeps the arrow on a self-tapping screw boss's size", () => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "screwBoss")!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { screwBossFastener: "selfTapping", screwBossSize: "K50" });
  const patches: Partial<WorkplaneShape>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: (patch) => patches.push(patch), onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  const arrows = [...container.querySelectorAll<HTMLElement>(".property-reset")];
  act(() => arrows.forEach((arrow) => arrow.click()));
  expect(patches.some((patch) => patch.screwBossSize === "K30")).toBe(true);
});
