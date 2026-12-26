// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArrayPanel } from "@/components/workplane/ArrayPanel";
import { setLanguage } from "@/lib/i18n";
import { arrayOverallSize, boxFootprint, turnedFootprint, type ArrayPlacement } from "@/lib/arrayOverallSize";
import { rotateAroundVertical, type ArrayMode } from "@/lib/shapeArray";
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
    return [...container.querySelectorAll(".shell-openings-summary")].map((node) => (node.textContent ?? "").replace(/\u00a0/g, " ")).find((text) => text.startsWith("Overall size")) ?? null;
  }

  it.each(["row", "grid", "circle"] as const)("names width along X, length along Y and height along Z: %s", (mode) => {
    expect(sizeLine(mode, { x: 110, y: 50.5, z: 20 })).toBe("Overall size: 110 mm wide (X), 50.5 mm long (Y), 20 mm high (Z)");
  });

  it("keeps the line with the buttons, which stay in view while the fields scroll", () => {
    sizeLine("grid", { x: 1, y: 2, z: 3 });
    expect(container!.querySelector(".edge-modifier-footer .array-overall-size")?.textContent).toContain("2\u00a0mm long (Y)");
  });

  it("speaks the unit of the workspace", () => {
    expect(sizeLine("row", { x: 25.4 * 4.5, y: 50.8, z: 25.4 }, { units: "Imperial", scale: "1:1 (inches)" })).toBe("Overall size: 4½ in wide (X), 2 in long (Y), 1 in high (Z)");
  });

  it("keeps a number before its unit in a language written from right to left", async () => {
    await setLanguage("ar");
    try {
      sizeLine("row", { x: 95, y: 30, z: 10 });
      expect(container!.querySelector(".array-overall-size")!.textContent).toContain("\u206695\u00a0mm\u2069 (X)");
    } finally {
      await setLanguage("en");
    }
  });

  it("leaves the line out while there is no preview", () => {
    expect(sizeLine("row", null)).toBeNull();
  });
});

describe("the size of a whole pattern from its originals measured once (#3073)", () => {
  const box = { minX: -10, maxX: 10, minY: 0, maxY: 10, minZ: -15, maxZ: 15 };
  const center = { x: 0, y: 0 };

  it("adds up the moves of a row and a stack", () => {
    const placements: ArrayPlacement[] = [1, 2, 3].map((step) => ({ at: 0, degrees: 0, dx: 25 * step, dy: 15 * step, dz: -5 * step }));
    expect(arrayOverallSize([boxFootprint(box)], placements, center)).toEqual({ x: 95, y: 45, z: 55 });
  });

  it("leaves out an original that does not count, with its copies", () => {
    const placements: ArrayPlacement[] = [{ at: 0, degrees: 0, dx: 30, dy: 0, dz: 0 }, { at: 1, degrees: 0, dx: 500, dy: 500, dz: 500 }];
    expect(arrayOverallSize([boxFootprint(box), null], placements, center)).toEqual({ x: 50, y: 30, z: 10 });
    expect(arrayOverallSize([null], [], center)).toBeNull();
  });

  it("measures turned copies as their own points do, not by a turned box", () => {
    // Any cloud of points: what the outline keeps must give the same box at every angle as all points together.
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const cloud = Array.from({ length: 4000 }, () => {
      const angle = random() * Math.PI * 2;
      const radius = 12 * Math.sqrt(random());
      return { x: 40 + radius * Math.cos(angle), y: random() * 8, z: 5 + radius * 0.6 * Math.sin(angle) };
    });
    const footprint = turnedFootprint((point) => cloud.forEach(({ x, y, z }) => point(x, y, z)))!;
    expect(footprint.outline.length).toBeLessThan(200);
    const middle = { x: 3, y: -4 };
    const placements: ArrayPlacement[] = Array.from({ length: 16 }, (_value, index) => ({ at: 0, degrees: 22.5 * (index + 1) * 0.7, dx: index, dy: 2 * index, dz: -index / 2 }));
    const all = [{ at: 0, degrees: 0, dx: 0, dy: 0, dz: 0 }, ...placements].flatMap(({ degrees, dx, dy, dz }) => cloud.map((point) => {
      const turned = rotateAroundVertical(point, middle, degrees);
      return { x: turned.x + dx, y: point.y + dy, z: turned.z + dz };
    }));
    const span = (values: number[]) => values.reduce((most, value) => Math.max(most, value), -Infinity) - values.reduce((least, value) => Math.min(least, value), Infinity);
    const size = arrayOverallSize([footprint], placements, middle)!;
    expect(size.x).toBeCloseTo(span(all.map((point) => point.x)), 9);
    expect(size.y).toBeCloseTo(span(all.map((point) => point.z)), 9);
    expect(size.z).toBeCloseTo(span(all.map((point) => point.y)), 9);
  });

  it("has no outline for a body without points", () => {
    expect(turnedFootprint(() => undefined)).toBeNull();
  });
});
