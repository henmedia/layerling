// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VasePatternCard } from "@/components/workplane/ShapeInspector";
import { LeafEditor } from "@/components/workplane/VasePatternParts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function makeVase(id: string): WorkplaneShape {
  return {
    id,
    kind: "vase",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    size: 80,
    width: 80,
    depth: 80,
    height: 120,
    color: "#3b82f6",
    rotation: 0,
    vase: { effect: "blaetter", leafShape: "eigen" } as WorkplaneShape["vase"],
  };
}

describe("Audit gp2-08a: LeafEditor cross-shape drag and zero-box guard", () => {
  it("drops an in-progress leaf drag when switching to another vase", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onUpdate = vi.fn();
    const onInteractionActiveChange = vi.fn();
    const render = (shape: WorkplaneShape) => {
      act(() => {
        root!.render(createElement(VasePatternCard, {
          shape,
          rows: [],
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          open: true,
          onOpenChange: vi.fn(),
          onUpdate,
          onInteractionActiveChange,
        }));
      });
    };

    render(makeVase("vase-a"));
    const svg = host.querySelector<SVGSVGElement>(".vase-leaf-editor svg")!;
    expect(svg).not.toBeNull();
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 150, right: 120, bottom: 150, x: 0, y: 0, toJSON: () => ({}) });
    svg.setPointerCapture = vi.fn();

    const point = svg.querySelectorAll("circle")[1];
    act(() => {
      point.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 80, clientY: 75 }));
    });
    act(() => {
      svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 95, clientY: 60 }));
    });
    expect(onInteractionActiveChange).toHaveBeenCalledWith(true);

    // Switch to vase-b while dragging; LeafEditor remounts, releases interaction, and does not commit vase-a's draft.
    render(makeVase("vase-b"));
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(false);

    const svgB = host.querySelector<SVGSVGElement>(".vase-leaf-editor svg")!;
    act(() => {
      svgB.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    });
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("ignores pointermove when the SVG bounding box has zero size", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onChange = vi.fn();
    act(() => {
      root!.render(createElement(LeafEditor, {
        points: null,
        labels: { title: "Leaf", hint: "Drag", reset: "Reset" },
        onChange,
      }));
    });

    const svg = host.querySelector<SVGSVGElement>(".vase-leaf-editor svg")!;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
    svg.setPointerCapture = vi.fn();

    const point = svg.querySelectorAll("circle")[1];
    act(() => {
      point.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10 }));
      svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 20, clientY: 20 }));
      svg.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    });

    expect(onChange).not.toHaveBeenCalled();
  });
});
