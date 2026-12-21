// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type EnergyChainControls } from "@/components/workplane/ShapeInspector";
import { DEFAULT_ENERGY_CHAIN } from "@/lib/energyChain";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { EnergyChainSettings, WorkplaneShape } from "@/types/layerling";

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

function makeChainShape(settings: EnergyChainSettings = DEFAULT_ENERGY_CHAIN): WorkplaneShape {
  return canonicalizeShape({
    id: "energy-chain-1",
    name: "Energy chain 10 × 15",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    width: 180,
    depth: 180,
    height: 23,
    size: 180,
    rotation: 0,
    color: "#ff9a1f",
    groupOperation: "group",
    multicolor: true,
    energyChain: settings,
  } as WorkplaneShape);
}

function renderCard(controls: EnergyChainControls) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape: makeChainShape(controls.settings),
      onUpdate: () => {},
      onDelete: () => {},
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      energyChain: controls,
    }));
  });
  return container;
}

describe("Audit gp29-02: EnergyChainCard unmount and queued rebuilds", () => {
  it("drops queued rebuilds and skips state updates when unmounted while a rebuild is in flight", async () => {
    let resolveFirst!: () => void;
    const calls: EnergyChainSettings[] = [];
    const onRegenerate = vi.fn((next: EnergyChainSettings) => {
      calls.push(next);
      return new Promise<void>((resolve) => {
        if (calls.length === 1) resolveFirst = resolve;
        else resolve();
      });
    });

    const el = renderCard({
      settings: DEFAULT_ENERGY_CHAIN,
      footprint: { width: 180, depth: 180 },
      plate: { width: 256, depth: 256 },
      onRegenerate,
    });

    const toggles = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-testid="energy-chain-card"] button[role="switch"], [data-testid="energy-chain-card"] input[type="checkbox"]'));
    expect(toggles.length).toBeGreaterThanOrEqual(2);

    // First toggle starts rebuild #1 (in flight); second queues rebuild #2 in pending.
    act(() => { toggles[0].click(); });
    act(() => { toggles[1].click(); });
    expect(calls).toHaveLength(1);

    // Unmount before rebuild #1 settles (e.g. user deselected or switched projects).
    act(() => { root!.unmount(); });
    root = null;

    await act(async () => {
      resolveFirst();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(calls).toHaveLength(1);
  });

  it("still runs a queued rebuild while mounted and merges on top of the in-flight settings", async () => {
    let resolveFirst!: () => void;
    const calls: EnergyChainSettings[] = [];
    const onRegenerate = vi.fn((next: EnergyChainSettings) => {
      calls.push(next);
      if (calls.length === 1) return new Promise<void>((resolve) => { resolveFirst = resolve; });
      return Promise.resolve();
    });

    const el = renderCard({
      settings: DEFAULT_ENERGY_CHAIN,
      footprint: { width: 180, depth: 180 },
      plate: { width: 256, depth: 256 },
      onRegenerate,
    });

    const toggles = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-testid="energy-chain-card"] button[role="switch"], [data-testid="energy-chain-card"] input[type="checkbox"]'));
    act(() => { toggles[0].click(); });
    act(() => { toggles[1].click(); });
    expect(calls).toHaveLength(1);

    await act(async () => {
      resolveFirst();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(calls).toHaveLength(2);
    expect(calls[1].windows).toBe(true);
    expect(calls[1].ends).toBe(false);
  });
});
