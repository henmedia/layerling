// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { BlendCard, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The settings of a blend (Discussion #2166): the width at the size the blend has now, and a drag that outlasts a build. */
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

const part = (id: string, x: number): WorkplaneShape => canonicalizeShape({ id, name: id, kind: "box", color: "#e64b3c", x, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20 } as WorkplaneShape);
const blend = (over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...part("blend", 0), kind: "group", groupOperation: "blend", blendRadius: 4, width: 40, size: 40,
  groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [part("a", -10), part("b", 10)], ...over,
} as WorkplaneShape);
const doubled = { width: 80, depth: 40, height: 40, size: 80 };

function show(shape: WorkplaneShape, onChange: (options: { radius?: number }) => void = () => {}) {
  if (!root) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => root!.render(createElement(BlendCard, { shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange })));
  return container!.querySelector<HTMLInputElement>("input[type=range]")!;
}

describe("the settings of a blend", () => {
  it("show the width at the size the blend has now, to an assistant too", () => {
    expect(show(blend()).value).toBe("4");
    expect(show(blend(doubled)).value).toBe("8");
    expect(mcpShapeSummary(blend())).toMatchObject({ blendRadius: 4 });
    expect(mcpShapeSummary(blend(doubled))).toMatchObject({ blendRadius: 8 });
  });

  it("send what the slider is let go at, also when a build before it ends during the drag", () => {
    const sent: unknown[] = [];
    const slider = show(blend(), (options) => sent.push(options));
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "7");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(sent).toEqual([]);
    show(blend({ blendRadius: 6 }), (options) => sent.push(options));
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([{ radius: 7 }]);
  });

  it("are there as long as the blend has the parts to be built again from", () => {
    const widths = (shape: WorkplaneShape) => {
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      act(() => root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, onBlendChange: () => {} })));
      const found = [...container.querySelectorAll(".range-property-name")].filter((name) => name.textContent === "Blend over").length;
      act(() => root!.unmount());
      container.remove();
      root = null;
      return found;
    };
    expect(widths(blend())).toBe(1);
    // With an edge rounded it is one mesh without its parts: every change was answered with "select two shapes".
    expect(widths(blend({ groupedShapes: undefined }))).toBe(0);
  });
});
