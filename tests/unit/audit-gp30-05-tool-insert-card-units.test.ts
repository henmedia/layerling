// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector, type ToolInsertControls } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { TOOL_INSERT_DEFAULTS, type ToolInsertSettings } from "@/lib/toolInsert";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const INCH_DEC: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
const INCH_FRAC: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)" };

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

function makeBox(): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape;
}

function mountCard(settingsPatch: Partial<ToolInsertSettings>, workspace: WorkplaneWorkspaceSettings) {
  if (root) act(() => root?.unmount());
  container?.remove();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const controls: ToolInsertControls = {
    settings: { ...TOOL_INSERT_DEFAULTS, ...settingsPatch },
    pockets: 2,
    onEdit: () => {},
  };
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape: makeBox(),
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace,
      toolInsert: controls,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container.querySelector<HTMLElement>("[data-testid='tool-insert-card-summary']")?.textContent ?? "";
}

describe("Audit gp30-05: ToolInsertCard formats pocket depth with the workspace unit", () => {
  it("formats pocket depth in inches (decimal and fractional) and cm instead of hardcoding mm", () => {
    expect(mountCard({ pocketDepth: 12.7, base: "box" }, INCH_DEC)).toBe("Pockets: 2 · 0.5 in deep · box or drawer");
    expect(mountCard({ pocketDepth: 12.7, base: "gridfinity", magnets: false }, INCH_FRAC)).toBe("Pockets: 2 · ½ in deep · Gridfinity");
    expect(mountCard({ pocketDepth: 12.7, base: "gridfinity", magnets: true }, CM_WS)).toBe("Pockets: 2 · 1.27 cm deep · Gridfinity with magnet holes");
  });

  it("keeps metric millimetre formatting including hundredths unchanged", () => {
    expect(mountCard({ pocketDepth: 10, base: "box" }, DEFAULT_WORKPLANE_WORKSPACE)).toBe("Pockets: 2 · 10 mm deep · box or drawer");
    expect(mountCard({ pocketDepth: 12.7, base: "box" }, DEFAULT_WORKPLANE_WORKSPACE)).toBe("Pockets: 2 · 12.7 mm deep · box or drawer");
    expect(mountCard({ pocketDepth: 10.25, base: "gridfinity", magnets: true }, DEFAULT_WORKPLANE_WORKSPACE)).toBe("Pockets: 2 · 10.25 mm deep · Gridfinity with magnet holes");
  });

  it("removes hardcoded mm units from toolInsert.cardSummary* across all 27 message files", () => {
    const dir = resolve("apps/web/src/lib");
    const files = readdirSync(dir).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name)).sort();
    expect(files).toHaveLength(27);
    for (const file of files) {
      const text = readFileSync(resolve(dir, file), "utf8");
      for (const key of ["toolInsert.cardSummaryBox", "toolInsert.cardSummaryGridfinity", "toolInsert.cardSummaryGridfinityMagnets"]) {
        const match = text.match(new RegExp(`"${key.replace(".", "\\.")}":\\s*"([^"]+)"`));
        expect(match, `${file}:${key}`).not.toBeNull();
        const value = match![1];
        expect(value, `${file}:${key} placeholders`).toContain("{pockets}");
        expect(value, `${file}:${key} placeholders`).toContain("{depth}");
        expect(value, `${file}:${key} hardcoded mm`).not.toMatch(/\{depth\}\s*(mm|мм|مم|מ״מ|มม\.)/);
      }
    }
  });
});
