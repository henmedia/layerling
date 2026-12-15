// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { updateTransformOverlayDom } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

const noop = () => {};

function overlayBox(handles: TransformOverlayState["handles"]): TransformOverlayState {
  return {
    id: "a",
    width: 800,
    height: 600,
    guides: [],
    handles,
    rotateHandles: [],
    slideHandles: [],
    dimensions: {},
    alwaysVisibleDimensionKeys: [],
    pinnedDimensionKeys: [],
    boreMark: null,
    rotationWheel: null,
    rotationWheels: {} as TransformOverlayState["rotationWheels"],
    rotationPlaneCenters: {} as TransformOverlayState["rotationPlaneCenters"],
    rotationPlanes: {} as TransformOverlayState["rotationPlanes"],
    pivotMarker: null,
  };
}

const handlesAt = (shift: number): TransformOverlayState["handles"] => [
  { key: "near-left", className: "corner", kind: "scale", x: 100 + shift, y: 400, title: "Resize" },
  { key: "near-right", className: "corner", kind: "scale", x: 300 + shift, y: 400, title: "Resize" },
  { key: "top-height", className: "height-top axis-z", kind: "height", x: 200 + shift, y: 150, title: "Height" },
  { key: "lift", className: "height-lift", kind: "lift", x: 200 + shift, y: 100, title: "Lift" },
];

/** The overlay as React draws it, in a view root with its canvas, as WorkplaneViewport lays them out. */
function mountOverlay(props: Record<string, unknown>) {
  const markup = renderToStaticMarkup(createElement(TransformOverlay, {
    box: overlayBox(handlesAt(0)),
    measureKey: null,
    editingDimension: null,
    editingCorner: null,
    editingRotation: null,
    rotationReadout: null,
    showRotationWheel: false,
    hideSelectionChrome: false,
    hideDimensionMarks: true,
    rotationWheelAxis: "y",
    pinnedRotationWheelView: null,
    onBeginCameraDrag: noop,
    onCameraWheel: noop,
    onBeginPivotDrag: noop,
    onBeginTransform: noop,
    onMoveTransform: noop,
    onFinishTransform: noop,
    onHoverMeasure: noop,
    onPinMeasure: noop,
    onBeginDimensionEdit: noop,
    onTogglePin: noop,
    onBeginLiftEdit: noop,
    onBeginCornerEdit: noop,
    onEditingCornerChange: noop,
    onCommitCornerEdit: noop,
    onCancelCornerEdit: noop,
    onEditingDimensionChange: noop,
    onCommitDimensionEdit: noop,
    onTabDimensionEdit: noop,
    onCancelDimensionEdit: noop,
    onBeginRotationEdit: noop,
    onEditingRotationChange: noop,
    onCommitRotationEdit: noop,
    onCancelRotationEdit: noop,
    ...props,
  } as never));
  const root = document.createElement("div");
  root.className = "workplane-plane";
  const canvas = document.createElement("canvas");
  root.appendChild(canvas);
  root.insertAdjacentHTML("beforeend", markup);
  document.body.replaceChildren(root);
  const state = { renderer: { domElement: canvas } } as unknown as ThreeState;
  return { root, state };
}

const handleX = (root: HTMLElement, className: string) =>
  (root.querySelector(`.transform-handle.${className}`) as HTMLElement).style.getPropertyValue("--overlay-x");

describe("Audit gp4-07: a move drag places each drawn handle by its own key", () => {
  it("keeps the lift arrow of a body with its shape locked on the lift's place, not on a size handle's", () => {
    // Lock shape (#1277) draws no size handles, so the lift arrow is the only button: by order it took the first
    // corner's place on every move step, and stayed there whenever React had nothing new to render.
    const { root, state } = mountOverlay({ sizeLocked: true });
    expect(root.querySelectorAll(".transform-handle")).toHaveLength(1);
    updateTransformOverlayDom(state, overlayBox(handlesAt(40)));
    expect(handleX(root, "height-lift")).toBe("240px");
  });

  it("keeps the lift arrow in place with the touch camera bar showing only the move handles", () => {
    const { root, state } = mountOverlay({ handleMode: "move" });
    expect(root.querySelectorAll(".transform-handle")).toHaveLength(1);
    updateTransformOverlayDom(state, overlayBox(handlesAt(40)));
    expect(handleX(root, "height-lift")).toBe("240px");
  });

  it("still moves every handle when all of them are drawn", () => {
    const { root, state } = mountOverlay({});
    expect(root.querySelectorAll(".transform-handle")).toHaveLength(4);
    updateTransformOverlayDom(state, overlayBox(handlesAt(40)));
    expect(handleX(root, "height-lift")).toBe("240px");
    expect(handleX(root, "height-top")).toBe("240px");
    const corners = [...root.querySelectorAll<HTMLElement>(".transform-handle.corner")].map((element) => element.style.getPropertyValue("--overlay-x"));
    expect(corners).toEqual(["140px", "340px"]);
  });
});
