// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArrayPanel } from "@/components/workplane/ArrayPanel";
import type { ArrayMode } from "@/lib/shapeArray";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the pattern window says how large the whole pattern gets (#3073)", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  function sizeLine(mode: ArrayMode, overallSize: { x: number; y: number; z: number } | null, workspace: Partial<WorkplaneWorkspaceSettings> = {}) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(ArrayPanel, {
        targetName: "Box",
        settings: { mode, count: 4, spacingX: 30, spacingY: 0, spacingZ: 0, rows: 2, rowSpacing: 30, angle: 360, centerX: 0, centerY: 0, rotateCopies: true, rise: 0, radiusChange: 0 },
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...workspace },
        plateCenter: { x: 0, y: 0 },
        pivotSet: false,
        fitBody: null,
        fitGap: null,
        fitGapMax: 0,
        overallSize,
        onFitGap: vi.fn(),
        onChange: vi.fn(),
        onApply: vi.fn(),
        onCancel: vi.fn(),
      }));
    });
    return [...container.querySelectorAll(".shell-openings-summary")].map((node) => node.textContent ?? "").find((text) => text.startsWith("Overall size")) ?? null;
  }

  it.each(["row", "grid", "circle"] as const)("names width along X, length along Y and height along Z: %s", (mode) => {
    expect(sizeLine(mode, { x: 110, y: 50.5, z: 20 })).toBe("Overall size: 110 mm wide (X), 50.5 mm long (Y), 20 mm high (Z)");
  });

  it("speaks the unit of the workspace", () => {
    expect(sizeLine("row", { x: 25.4 * 4.5, y: 50.8, z: 25.4 }, { units: "Imperial", scale: "1:1 (inches)" })).toBe("Overall size: 4½ in wide (X), 2 in long (Y), 1 in high (Z)");
  });

  it("leaves the line out while there is no preview", () => {
    expect(sizeLine("row", null)).toBeNull();
  });
});
