// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function renderPanel(overrides: Partial<Parameters<typeof ShellPanel>[0]> = {}) {
  setLanguage("en");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const props: Parameters<typeof ShellPanel>[0] = {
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
    dividers: { x: 1, z: 0 },
    insideWidth: 80,
    insideDepth: 60,
    dividerFullHeight: 48,
    trayFullHeight: 48,
    shelf: 0,
    shelfHeight: 20,
    shelfOffered: true,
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
  act(() => root!.render(createElement(ShellPanel, props)));
  return container;
}

function findDividerHeightSlider(host: HTMLElement): HTMLInputElement | null {
  const label = t("prop.gridfinityDividerHeight");
  for (const el of host.querySelectorAll("label")) {
    if (el.textContent?.includes(label)) {
      const range = el.querySelector<HTMLInputElement>('input[type="range"]');
      if (range) return range;
    }
  }
  return null;
}

describe("audit gp5-42: ShellPanel divider cap with shelf and stack together", () => {
  it("caps dividers at shelfHeight when the shelf is below the stacking foot room", () => {
    // 50 mm box, 2 mm wall -> 48 mm full cavity height. Shelf at 20 mm, stack 5 mm (room 5.25 mm -> 42.75 mm).
    // Kernel takes min(shelfTop, top - stackRoom), so the divider reaches 20 mm (the shelf), not 42.75 mm.
    const host = renderPanel({ dividerFullHeight: 48, shelf: 3, shelfHeight: 20, stack: 5 });
    const slider = findDividerHeightSlider(host);
    expect(slider).not.toBeNull();
    expect(Number(slider!.max)).toBeCloseTo(20, 2);
    expect(host.textContent).toContain(t("shell.dividersUnderShelf"));
  });

  it("caps dividers at the stacking foot room and shows the stack hint when the shelf sits higher than the foot", () => {
    // 50 mm box, 2 mm wall -> 48 mm full cavity height. Shelf at 45 mm, stack 5 mm (room 5.25 mm -> 42.75 mm).
    const host = renderPanel({ dividerFullHeight: 48, shelf: 3, shelfHeight: 45, stack: 5 });
    const slider = findDividerHeightSlider(host);
    expect(slider).not.toBeNull();
    expect(Number(slider!.max)).toBeCloseTo(42.75, 2);
    expect(host.textContent).toContain(t("shell.dividerHeightStackHint", { room: "5.25 mm" }));
  });

  it("keeps a height typed a hair below the full one, and takes the full height as the full one (Discussion #3000)", () => {
    const heights: (number | undefined)[] = [];
    // The full height ends just past the slider's last step of 0.5 mm.
    const host = renderPanel({ dividerFullHeight: 48.06, onDividersChange: (dividers) => heights.push(dividers?.height) });
    const field = findDividerHeightSlider(host)!.closest("label")!.querySelector<HTMLInputElement>('input:not([type="range"])')!;
    const type = (text: string) => {
      act(() => field.focus());
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => field.blur());
      return heights.at(-1);
    };
    expect(type("48.02")).toBeCloseTo(48.02, 6);
    expect(type("47.97")).toBeCloseTo(47.97, 6);
    expect(type("20")).toBeCloseTo(20, 6);
    // The slider's last step still means the full height, and so does the height itself.
    expect(type("48")).toBeUndefined();
    expect(type("20.3")).toBeCloseTo(20.3, 6);
    expect(type("48.06")).toBeUndefined();
  });
});
