// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import type { ShellDividers } from "@/lib/shellGridLimits";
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

function baseProps(overrides: Partial<Parameters<typeof ShellPanel>[0]> = {}): Parameters<typeof ShellPanel>[0] {
  return {
    targetName: "Box",
    thickness: 2,
    maxThickness: 20,
    openings: "top",
    edges: "round",
    stack: 0,
    stackOffered: true,
    gridCells: 0,
    gridFit: false,
    gridMagnets: false,
    onGridMagnetsChange: () => {},
    gridScrews: false,
    onGridScrewsChange: () => {},
    gridMax: 4,
    gridColumns: 2,
    gridRows: 2,
    dividers: null,
    insideWidth: 80,
    insideDepth: 60,
    dividerFullHeight: 30,
    trayFullHeight: 30,
    shelf: 0,
    shelfHeight: 10,
    shelfOffered: false,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    busy: false,
    error: null,
    appliedFeatureCount: 0,
    reversibleFeatureCount: 0,
    historyOptions: [],
    onRemoveFeature: () => {},
    onThicknessChange: () => {},
    onOpeningsChange: () => {},
    onEdgesChange: () => {},
    onStackChange: () => {},
    onGridChange: () => {},
    onGridSize: () => {},
    onDividersChange: () => {},
    onShelfChange: () => {},
    onShelfHeightChange: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...overrides,
  };
}

describe("Audit gp2-08c: ShellPanel pocket preservation and select sync", () => {
  it("keeps shaped pockets when removing the last finger scoop in a box without dividers", () => {
    const changes: (ShellDividers | null)[] = [];
    const pocket = { outline: [[10, 10], [30, 10], [30, 30], [10, 30]] as [number, number][], depth: 12 };
    const initial: ShellDividers = {
      x: 0,
      z: 0,
      scoops: [{ x: 40, z: 30, side: "front" }],
      pockets: [pocket],
      pocketFill: 18,
    };

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(ShellPanel, baseProps({
        dividers: initial,
        onDividersChange: (next) => changes.push(next),
      })));
    });

    const removeAllScoops = container.querySelector<HTMLButtonElement>('[data-testid="shell-scoops-none"]');
    expect(removeAllScoops).not.toBeNull();
    act(() => removeAllScoops!.click());

    expect(changes).toHaveLength(1);
    expect(changes[0]).not.toBeNull();
    expect(changes[0]?.pockets).toEqual([pocket]);
    expect(changes[0]?.pocketFill).toBe(18);
    expect(changes[0]?.scoops).toBeUndefined();
  });

  it("keeps the pocket part select value synced when the chosen part disappears from pocketParts", () => {
    const added: string[] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    const renderWith = (pocketParts: { id: string; name: string }[]) => {
      act(() => {
        root!.render(createElement(ShellPanel, baseProps({
          pocketParts,
          onAddPocket: (id) => added.push(id),
        })));
      });
    };

    renderWith([
      { id: "part-a", name: "Part A" },
      { id: "part-b", name: "Part B" },
    ]);

    const select = container.querySelector<HTMLSelectElement>('[data-testid="shell-pocket-part"]')!;
    act(() => {
      select.value = "part-b";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(select.value).toBe("part-b");

    // Part B is removed from the scene; the select must fall back to Part A, matching the add button.
    renderWith([
      { id: "part-a", name: "Part A" },
      { id: "part-c", name: "Part C" },
    ]);
    expect(select.value).toBe("part-a");

    const addButton = container.querySelector<HTMLButtonElement>('[data-testid="shell-pocket-add"]')!;
    act(() => addButton.click());
    expect(added).toEqual(["part-a"]);
  });
});
