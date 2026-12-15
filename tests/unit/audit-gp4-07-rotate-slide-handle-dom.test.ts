// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { updateTransformOverlayDom } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

const noop = () => {};

function overlayBox(
  rotateHandles: TransformOverlayState["rotateHandles"],
  slideHandles: TransformOverlayState["slideHandles"],
): TransformOverlayState {
  return {
    id: "a",
    width: 800,
    height: 600,
    guides: [],
    handles: [],
    rotateHandles,
    slideHandles,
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

function mountOverlay(box: TransformOverlayState) {
  const markup = renderToStaticMarkup(createElement(TransformOverlay, {
    box,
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
    showSlideArrows: true,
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

describe("Audit gp4-07: updateTransformOverlayDom places rotate and slide handles by key", () => {
  it("keeps rotate-right and rotate-bottom on their own buttons when rotate-left drops out mid-drag", () => {
    const initial = overlayBox([
      { key: "rotate-left", className: "screen-left axis-x", x: 100, y: 200, room: 18, arc: "M0,0", heads: "M1,1" },
      { key: "rotate-right", className: "screen-right axis-y", x: 300, y: 200, room: 18, arc: "M2,2", heads: "M3,3" },
      { key: "rotate-bottom", className: "screen-bottom axis-z", x: 200, y: 400, room: 18, arc: "M4,4", heads: "M5,5" },
    ], []);
    const { root, state } = mountOverlay(initial);

    // Next frame: rotate-left went behind camera, only rotate-right and rotate-bottom remain.
    updateTransformOverlayDom(state, overlayBox([
      { key: "rotate-right", className: "screen-right axis-y", x: 340, y: 210, room: 20, arc: "M20,20", heads: "M30,30" },
      { key: "rotate-bottom", className: "screen-bottom axis-z", x: 240, y: 410, room: 20, arc: "M40,40", heads: "M50,50" },
    ], []));

    const left = root.querySelector<HTMLElement>(".rotate-handle.axis-x")!;
    const right = root.querySelector<HTMLElement>(".rotate-handle.axis-y")!;
    const bottom = root.querySelector<HTMLElement>(".rotate-handle.axis-z")!;
    expect(left.style.getPropertyValue("--overlay-x")).toBe("100px");
    expect(right.style.getPropertyValue("--overlay-x")).toBe("340px");
    expect(bottom.style.getPropertyValue("--overlay-x")).toBe("240px");
  });

  it("keeps slide-y on its own button when slide-x becomes end-on and drops out mid-drag", () => {
    const initial = overlayBox([], [
      { key: "slide-x", className: "axis-x", x: 120, y: 200, angle: 0, title: "Slide X" },
      { key: "slide-y", className: "axis-y", x: 220, y: 260, angle: 90, title: "Slide Y" },
    ]);
    const { root, state } = mountOverlay(initial);

    // Next frame: slide-x dropped out, only slide-y remains.
    updateTransformOverlayDom(state, overlayBox([], [
      { key: "slide-y", className: "axis-y", x: 260, y: 280, angle: 95, title: "Slide Y" },
    ]));

    const slideX = root.querySelector<HTMLElement>(".slide-handle.axis-x")!;
    const slideY = root.querySelector<HTMLElement>(".slide-handle.axis-y")!;
    expect(slideX.style.getPropertyValue("--overlay-x")).toBe("120px");
    expect(slideY.style.getPropertyValue("--overlay-x")).toBe("260px");
    expect(slideY.style.getPropertyValue("--slide-handle-angle")).toBe("95deg");
  });
});
