// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { GAP_PROPERTY_IDS } from "@/components/workplane/ShapeInspector";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import type { ShellGridMagnet } from "@/lib/shellGridLimits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

/** The Hollow panel for a box with a Gridfinity floor; what the magnet's fields hand on comes back in `changes`. */
function mount(more: Record<string, unknown> = {}) {
  const changes: ShellGridMagnet[] = [];
  const nothing = () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShellPanel, {
      targetName: "Box", thickness: 2, maxThickness: 10, openings: "top", edges: "round", stack: 0, stackOffered: true,
      gridCells: 2, gridFit: false, gridMagnets: true, onGridMagnetsChange: nothing, gridScrews: false, onGridScrewsChange: nothing, gridMax: 2, gridColumns: 2, gridRows: 1,
      dividers: null, insideWidth: 96, insideDepth: 66, pocketParts: [], onAddPocket: nothing, dividerFullHeight: 33,
      shelf: 0, shelfHeight: 20, shelfOffered: true, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      appliedFeatureCount: 0, reversibleFeatureCount: 0, historyOptions: [], onRemoveFeature: nothing,
      onThicknessChange: nothing, onOpeningsChange: nothing, onEdgesChange: nothing, onStackChange: nothing, onGridChange: nothing, onGridSize: nothing,
      onDividersChange: nothing, onShelfChange: nothing, onShelfHeightChange: nothing, onApply: nothing, onCancel: nothing,
      onGridMagnetChange: (magnet: ShellGridMagnet) => changes.push(magnet), ...more,
    } as unknown as Parameters<typeof ShellPanel>[0]));
  });
  const size = container.querySelector<HTMLSelectElement>('[data-testid="shell-grid-magnet-size"]');
  return { panel: container, changes, size };
}

describe("the Hollow panel with magnets under its Gridfinity floor (Discussion #2987)", () => {
  it("offers the magnet's fields only with the magnet holes on", () => {
    expect(mount({ gridMagnets: false }).size).toBeNull();
    act(() => root?.unmount());
    expect(mount().size!.value).toBe("6x2");
  });

  it("lists the sizes that fit a socket and hands on the one picked", () => {
    const { size, changes } = mount();
    const offered = [...size!.options].map((option) => option.value);
    expect(offered).toContain("5x3");
    // 8 mm and the play of 0.25 a side is over the 8.3 mm a socket has room for.
    expect(offered).not.toContain("8x3");
    act(() => {
      size!.value = "5x3";
      size!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(changes).toEqual([{ diameter: 5, height: 3 }]);
  });

  it("shows a size of its own as custom, and says when the hole is made narrower", () => {
    const { panel, size } = mount({ gridMagnet: { diameter: 9 } });
    expect(size!.selectedOptions[0].textContent).toBe("Own size");
    expect(panel.textContent).toContain("8.3 mm");
    act(() => root?.unmount());
    expect(mount({ gridMagnet: { diameter: 7.5 } }).panel.textContent).not.toContain("8.3 mm");
  });

  it("shows a play in inches as finely as the other plays, in both panels", () => {
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
    const shown = (gap: number) => {
      act(() => root?.unmount());
      const rows = [...mount({ workspace, gridMagnet: { gap } }).panel.querySelectorAll("label.edge-modifier-slider")];
      return rows.find((row) => row.textContent!.includes("Play round the magnet"))!.querySelector<HTMLInputElement>('input[type="text"]')!.value;
    };
    expect([0.15, 0.25, -0.05].map(shown)).toEqual(["0.0059", "0.0098", "-0.002"]);
    expect(GAP_PROPERTY_IDS.has("gridfinityMagnetGap")).toBe(true);
  });

  it("starts each hole shape with its own play", () => {
    const { panel, changes } = mount({ gridMagnet: { gap: 0.4 } });
    const shapes = [...panel.querySelectorAll<HTMLButtonElement>('[role="radiogroup"][aria-label="Pocket shape"] [role="radio"]')];
    expect(shapes.map((button) => button.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    act(() => shapes[1].click());
    expect(changes).toEqual([{ shape: "hex", gap: undefined }]);
  });
});
