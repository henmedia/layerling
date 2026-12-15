// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LeafEditor } from "@/components/workplane/VasePatternParts";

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

describe("Audit gp3-08a: LeafEditor synchronous draftRef", () => {
  it("commits dragged points when pointerdown, pointermove, and pointerup fire in the same batch", () => {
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
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 150, right: 120, bottom: 150, x: 0, y: 0, toJSON: () => ({}) });
    svg.setPointerCapture = vi.fn();

    const point = svg.querySelectorAll("circle")[1];
    act(() => {
      point.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 80, clientY: 110 }));
      svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 108, clientY: 95 }));
      svg.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    const committed = onChange.mock.calls[0][0] as number[][];
    expect(committed[1][1]).toBe(1);
  });
});
