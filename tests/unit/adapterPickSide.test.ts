// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ADAPTER_SIDE_AXES, ADAPTER_SIDES, adapterSideOfFace } from "@/lib/adapterOptions";
import { quaternionForShape } from "@/lib/geometryRotation";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3057: Adapter takes the side of a body from a click on it, not only from the list. The sides go along the
 * body's own axes, so a click on the end of a tilted tube is its top, however the tube lies in the world.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown }));
type Pick = { shapeId: string; point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
const view = () => seen.view as {
  onSelectShape: (id: string | string[]) => void;
  onMateFacePick: (pick: Pick | null) => void;
  mateFacePick: { shapeIds: string[] } | null;
};
const tools = () => seen.tools as { onAdapter: () => void; canAdapter: boolean };

vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; },
}));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));

describe("The side a clicked face belongs to", () => {
  it("is found along the body's own axes, however the body is turned", () => {
    for (const turned of [{ rotation: 0 }, { rotation: 90 }, { rotation: 30, rotationX: 70, rotationZ: -25 }, { rotation: 0, rotationX: 180 }]) {
      for (const side of ADAPTER_SIDES) {
        const normal = new THREE.Vector3(...ADAPTER_SIDE_AXES[side]).applyQuaternion(quaternionForShape(turned));
        expect(adapterSideOfFace(turned, normal), `${side} ${JSON.stringify(turned)}`).toBe(side);
      }
    }
  });

  it("is the nearest one for a slanted or a round face", () => {
    expect(adapterSideOfFace({ rotation: 0 }, { x: 0.5, y: 0.8, z: 0.2 })).toBe("top");
    expect(adapterSideOfFace({ rotation: 0 }, { x: -0.9, y: 0.1, z: 0.4 })).toBe("left");
    expect(adapterSideOfFace({ rotation: 0 }, { x: 0.3, y: 0, z: -0.95 })).toBe("back");
  });

  it("stays the same for a face half way between two sides, whatever its rounding", () => {
    const half = Math.SQRT1_2;
    expect(adapterSideOfFace({ rotation: 0 }, { x: half, y: half - 1e-12, z: 0 })).toBe("top");
    expect(adapterSideOfFace({ rotation: 0 }, { x: half, y: half + 1e-12, z: 0 })).toBe("top");
  });
});

describe("Clicking the sides in the Adapter window", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;
  vi.setConfig({ testTimeout: 60000 });
  beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 600000);
  beforeEach(() => {
    Element.prototype.scrollTo ??= () => {};
    window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    container?.remove();
    vi.unstubAllGlobals();
  });

  const panel = () => container!.querySelector<HTMLElement>(".adapter-panel");
  const pickButton = () => panel()!.querySelector<HTMLButtonElement>(".adapter-pick button")!;
  const sides = () => [...panel()!.querySelectorAll("select")].slice(0, 2).map((list) => list.value);
  const click = (shapeId: string, x: number, y: number, z: number) => act(async () => view().onMateFacePick({ shapeId, point: { x: 0, y: 0, z: 0 }, normal: { x, y, z } }));
  const escape = () => act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });

  async function openAdapter() {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const box = (id: string, more: Partial<WorkplaneShape>) => canonicalizeShape({
      id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844", ...more,
    } as WorkplaneShape);
    const shapes = [box("low", {}), box("high", { elevation: 60, rotationZ: 90 }), box("other", { x: 100 })];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(createElement(LayerlingEditor, {
      projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
      initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
      initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
    } as never)));
    await act(async () => view().onSelectShape(["low", "high"]));
    expect(tools().canAdapter).toBe(true);
    await act(async () => tools().onAdapter());
    await vi.waitFor(async () => {
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
      expect(panel()).not.toBeNull();
    }, { timeout: 15000 });
  }

  it("sets the side of the body that was clicked and leaves the other body's", async () => {
    await openAdapter();
    // Until it is asked for, a click in the view moves and selects as ever.
    expect(view().mateFacePick).toBeNull();
    await act(async () => pickButton().click());
    expect(pickButton().getAttribute("aria-pressed")).toBe("true");
    expect(view().mateFacePick).toEqual({ shapeIds: ["low", "high"] });

    await click("low", 1, 0, 0);
    expect(sides()).toEqual(["right", "auto"]);
    // Turned a quarter about z, its own top faces -x.
    await click("high", -1, 0, 0);
    expect(sides()).toEqual(["right", "top"]);
    await click("low", 0, 1, 0);
    expect(sides()).toEqual(["top", "top"]);
  });

  it("has a switch that keeps the diameter, off until it is asked for", async () => {
    await openAdapter();
    const keep = () => panel()!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(keep().checked).toBe(false);
    await act(async () => keep().click());
    expect(keep().checked).toBe(true);
    // Choosing a side afterwards leaves it on.
    await act(async () => pickButton().click());
    await click("low", 1, 0, 0);
    expect(keep().checked).toBe(true);
    expect(sides()).toEqual(["right", "auto"]);
  });

  it("offers a plug or sleeve for each body, and their settings only then", async () => {
    await openAdapter();
    const sliders = () => [...panel()!.querySelectorAll('input[type="range"]')].length;
    const plain = sliders();
    const joins = () => [...panel()!.querySelectorAll("select")].slice(2);
    expect(joins().map((list) => list.value)).toEqual(["none", "none"]);
    const choose = (index: number, value: string) => act(async () => {
      const list = joins()[index];
      list.value = value;
      list.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await choose(0, "plug");
    // Its depth and clearance; a solid plug has no wall.
    expect(sliders()).toBe(plain + 2);
    // The wall comes with the sleeve, and the reach goes: both ends begin at their bodies now.
    await choose(1, "sleeve");
    expect(joins().map((list) => list.value)).toEqual(["plug", "sleeve"]);
    expect(sliders()).toBe(plain + 2);
    expect(panel()!.textContent).not.toContain("Reach into the bodies");
    expect(panel()!.textContent).toContain("Wall of plug and sleeve");
  });

  it("passes over a click beside the two bodies", async () => {
    await openAdapter();
    await act(async () => pickButton().click());
    await click("other", 1, 0, 0);
    await act(async () => view().onMateFacePick(null));
    expect(sides()).toEqual(["auto", "auto"]);
    expect(panel()).not.toBeNull();
  });

  it("ends the clicking with Escape first, and closes the window with the next", async () => {
    await openAdapter();
    await act(async () => pickButton().click());
    await click("low", 1, 0, 0);
    await escape();
    expect(view().mateFacePick).toBeNull();
    expect(sides()).toEqual(["right", "auto"]);
    await escape();
    expect(panel()).toBeNull();
  });
});
