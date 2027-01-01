// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollTo ??= () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null; });

function mountBrick(fields: Partial<WorkplaneShape>, onUpdate = vi.fn()) {
  const asset = libraryShapeAssets.find((entry) => entry.id === "brick")!;
  const shape = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  return { panel: host, onUpdate };
}

const ownToggle = (panel: HTMLElement) =>
  [...panel.querySelectorAll<HTMLLabelElement>("label")]
    .find((label) => label.textContent === "Own fit underneath")
    ?.querySelector<HTMLInputElement>("input");

describe("audit gp57-02: hidden brick fits in ShapeInspector", () => {
  it("keeps Own fit underneath off when a tubes-only brick only has a stale brickPlayPins", () => {
    const { panel } = mountBrick({ brickLength: 4, brickWidth: 2, brickPlay: 0, brickPlayPins: 0.15 });
    expect(ownToggle(panel)?.checked).toBe(false);
  });

  it("writes only brickPlayPins when enabling Own fit underneath on a pins-only brick", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mountBrick({ brickLength: 4, brickWidth: 1, brickPlay: 0.1 }, (patch) => patches.push(patch));
    act(() => ownToggle(panel)!.click());
    expect(patches.at(-1)?.brickPlayPins).toBe(0.1);
    expect(patches.at(-1)?.brickPlayUnder).toBeUndefined();
  });
});
