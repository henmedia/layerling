// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type EnergyChainControls } from "@/components/workplane/ShapeInspector";
import { DEFAULT_ENERGY_CHAIN } from "@/lib/energyChain";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  localStorage.clear();
  setLanguage("en");
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  setLanguage("en");
});

function makeChainShape(): WorkplaneShape {
  return canonicalizeShape({
    id: "energy-chain-1",
    name: "Energy chain 10 × 15",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    width: 300,
    depth: 280,
    height: 23,
    size: 300,
    rotation: 0,
    color: "#ff9a1f",
    groupOperation: "group",
    multicolor: true,
    energyChain: DEFAULT_ENERGY_CHAIN,
  } as WorkplaneShape);
}

function renderInspector(workspace: WorkplaneWorkspaceSettings, controls: EnergyChainControls) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape: makeChainShape(),
      onUpdate: () => {},
      onDelete: () => {},
      workspace,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      energyChain: controls,
    }));
  });
  return container;
}

describe("Audit gp29-02: energyChain.tooBig unit formatting", () => {
  it("formats footprint and plate dimensions in inches when workspace units are Imperial, and keeps mm in Metric", () => {
    const controls: EnergyChainControls = {
      settings: DEFAULT_ENERGY_CHAIN,
      footprint: { width: 304.8, depth: 279.4 },
      plate: { width: 254, depth: 254 },
      onRegenerate: vi.fn(async () => {}),
    };

    // Metric (mm): existing behavior stays exact.
    const metricEl = renderInspector({ ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)" }, controls);
    const metricAlert = metricEl.querySelector('[data-testid="energy-chain-card"] [role="alert"]');
    expect(metricAlert?.textContent).toContain("305 × 279 mm");
    expect(metricAlert?.textContent).toContain("254 × 254 mm");

    act(() => root?.unmount());
    container?.remove();

    // Imperial (inches): must show inches (12 × 11 in vs 10 × 10 in), never raw mm.
    const imperialEl = renderInspector({ ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" }, controls);
    const imperialAlert = imperialEl.querySelector('[data-testid="energy-chain-card"] [role="alert"]');
    expect(imperialAlert?.textContent).toContain("12 × 11 in");
    expect(imperialAlert?.textContent).toContain("10 × 10 in");
    expect(imperialAlert?.textContent).not.toContain(" mm");
  });

  it("uses {unit} placeholder instead of hardcoded mm in all 28 message files", () => {
    const dir = join(process.cwd(), "apps/web/src/lib");
    const files = readdirSync(dir).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name));
    expect(files.length).toBe(28);
    for (const file of files) {
      const content = readFileSync(join(dir, file), "utf8");
      const match = content.match(/"energyChain\.tooBig"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      expect(match, file).not.toBeNull();
      const text = match![1];
      expect((text.match(/\{unit\}/g) ?? []).length, `${file}: ${text}`).toBe(2);
    }
  });
});
