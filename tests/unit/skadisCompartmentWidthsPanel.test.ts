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
 * The compartment widths in the panel of a Nordic Box (Discussion #3303): typed as numbers, they move the dividers; a text
 * that is no widths yet leaves the box as it is.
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

function typed(overrides: Partial<WorkplaneShape>, value: string) {
  const { container, onUpdate } = mount("skadisBin", overrides);
  const input = [...container.querySelectorAll<HTMLLabelElement>("label.text-property")].find((row) => row.textContent?.startsWith(t("prop.skadisCompartmentWidths")))!.querySelector("input")!;
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
  return { container, input, updates: onUpdate.mock.calls.map(([patch]) => patch as Partial<WorkplaneShape>).filter((patch) => "skadisCompartmentWidths" in patch) };
}

const row = { width: 186.4, skadisDividersX: 2, skadisCompartmentWidths: "60 90 30" };

describe("Nordic Box compartment widths in the panel (Discussion #3303)", () => {
  it("takes the numbers and the dividers they need", () => {
    expect(typed({}, "40, 80").updates).toEqual([{ skadisCompartmentWidths: "40 80", skadisDividersX: 1 }]);
  });

  it("leaves the box as it is while the text is no widths yet, and shows its widths again", () => {
    for (const value of ["4", "40 ", "40 x", ","]) {
      const { input, updates } = typed(row, value);
      expect(updates, value).toEqual([]);
      expect(input.value, value).toBe("60 90 30");
      act(() => root?.unmount());
      host?.remove();
    }
  });

  it("spaces the dividers evenly again when emptied", () => {
    expect(typed(row, "").updates).toEqual([{ skadisCompartmentWidths: undefined }]);
  });

  it("says how wide the compartments come out, or that there is no room", () => {
    expect(typed(row, "").container.textContent).toContain("60 / 90 / 30");
    act(() => root?.unmount());
    host?.remove();
    expect(typed({ ...row, skadisCompartmentWidths: "1000 1 1" }, "").container.textContent).toContain(t("skadis.dividersNoRoom"));
  });
});
