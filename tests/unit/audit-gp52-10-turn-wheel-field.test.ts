// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { EditingRotation, TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rectOf = ([left, top, right, bottom]: [number, number, number, number]) => ({
  x: left,
  y: top,
  left,
  top,
  right,
  bottom,
  width: right - left,
  height: bottom - top,
  toJSON() {},
}) as DOMRect;

const makeBox = (width: number, height: number): TransformOverlayState => ({
  width,
  height,
  guides: [],
  handles: [],
  slideHandles: [],
  rotateHandles: [
    {
      key: "rotate-bottom",
      className: "rotate-z",
      x: 120,
      y: 90,
      room: 32,
      arc: "M 0 0",
      heads: "M 0 0",
    },
  ],
  dimensions: {},
  alwaysVisibleDimensionKeys: [],
  pinnedDimensionKeys: [],
  rotationWheel: null,
  rotationWheels: { x: null, y: null, z: null },
  rotationPlanes: { x: null, y: null, z: null },
  sizeFields: {},
});

let root: Root | null = null;
afterEach(async () => {
  if (root) {
    await act(async () => root!.unmount());
    root = null;
  }
  document.body.innerHTML = "";
});

describe("audit gp52-10: turn wheel angle field placement and portal", () => {
  it("portals .rotation-edit.over-all into .editor-stage and keeps it aligned on resize and scroll", async () => {
    const stage = document.createElement("div");
    stage.className = "editor-stage active";
    document.body.appendChild(stage);

    // An open panel covering the whole view so pointInFreeArea returns null and over-all activates.
    const panel = document.createElement("div");
    panel.className = "shape-inspector";
    panel.getBoundingClientRect = () => rectOf([0, 100, 390, 710]);
    stage.appendChild(panel);

    const host = document.createElement("div");
    stage.appendChild(host);

    let viewRect: [number, number, number, number] = [0, 100, 390, 710];
    let setViewSize!: (size: { width: number; height: number }) => void;

    function Harness() {
      const [size, setSize] = useState({ width: 390, height: 610 });
      const [editingRotation, setEditingRotation] = useState<EditingRotation>(null);
      setViewSize = setSize;
      return createElement(TransformOverlay, {
        box: makeBox(size.width, size.height),
        locked: false,
        sizeLocked: false,
        handleMode: "all",
        showSlideArrows: false,
        hideSelectionChrome: false,
        hideDimensionMarks: false,
        measureKey: null,
        editingDimension: null,
        editingCorner: null,
        editingRotation,
        rotationReadout: null,
        rotationWheelAxis: "z",
        showRotationWheel: false,
        pinnedRotationWheelView: null,
        angleBadge: null,
        letterSize: null,
        onHoverMeasure: () => {},
        onPinMeasure: () => {},
        onBeginTransform: () => {},
        onMoveTransform: () => {},
        onFinishTransform: () => {},
        onBeginCameraDrag: () => {},
        onCameraWheel: () => {},
        onBeginDimensionEdit: () => {},
        onBeginLiftEdit: () => {},
        onBeginCornerEdit: () => {},
        onEditingCornerChange: () => {},
        onCommitCornerEdit: () => {},
        onCancelCornerEdit: () => {},
        onEditingDimensionChange: () => {},
        onCommitDimensionEdit: () => {},
        onTabDimensionEdit: () => {},
        onCancelDimensionEdit: () => {},
        onBeginRotationEdit: (handleKey, x, y) => {
          setEditingRotation({ axis: "z", handleKey, x: 300, y, value: "0", original: "0" });
        },
        onEditingRotationChange: () => {},
        onCommitRotationEdit: () => setEditingRotation(null),
        onCancelRotationEdit: () => setEditingRotation(null),
      });
    }

    root = createRoot(host);
    await act(async () => root!.render(createElement(Harness)));

    const overlay = stage.querySelector<HTMLDivElement>(".transform-overlay")!;
    overlay.getBoundingClientRect = () => rectOf(viewRect);

    const handle = stage.querySelector<HTMLButtonElement>(".rotate-handle")!;
    await act(async () => handle.click());

    const field = document.querySelector<HTMLLabelElement>(".rotation-edit.over-all");
    expect(field).not.toBeNull();
    // Portaled into .editor-stage (editorWindowHome), not directly onto document.body, so hiding the editor hides it.
    expect(field!.parentElement).toBe(stage);
    expect(field!.style.getPropertyValue("--overlay-x")).toBe("300px");
    expect(field!.style.getPropertyValue("--overlay-y")).toBe("162px");

    // Simulate toolbar wrapping / page scroll shifting the view downward and turning the phone narrower.
    viewRect = [12, 148, 252, 548];
    await act(async () => {
      setViewSize({ width: 240, height: 400 });
      window.dispatchEvent(new Event("resize"));
    });
    // Clamped to width - 64 = 176 plus new viewRect.left = 12 => 188px; y = 62 plus new viewRect.top = 148 => 210px.
    expect(field!.style.getPropertyValue("--overlay-x")).toBe("188px");
    expect(field!.style.getPropertyValue("--overlay-y")).toBe("210px");
  });

  it("keeps .rotation-edit.over-all below .workspace-modal and above .editor-status in globals.css", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8");
    const zOf = (pattern: RegExp) => {
      const match = css.match(pattern);
      expect(match, String(pattern)).not.toBeNull();
      return Number(match![1]);
    };
    const overAllZ = zOf(/\.rotation-edit\.over-all\s*\{[^}]*z-index:\s*(\d+)/);
    const statusZ = zOf(/\.editor-status\s*\{[^}]*z-index:\s*(\d+)/);
    const modalStageZ = zOf(/\.workplane-stage:has\(>\s*\.workspace-modal\)\s*\{[^}]*z-index:\s*(\d+)/);
    expect(overAllZ).toBeGreaterThan(statusZ);
    expect(overAllZ).toBeLessThan(modalStageZ);
  });

  it("clamps rotation edit y in WorkplaneViewport with the same 20 px half-height as pointInFreeArea", () => {
    const viewport = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const block = viewport.slice(viewport.indexOf("const beginRotationEdit ="), viewport.indexOf("const pickTurnDirection ="));
    expect(block).toContain("clamp(y, 20, Math.max(20, (transformOverlayRef.current?.height ?? 600) - 20))");
  });
});
