// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Issue #2918: a body with a slope or a narrowing lost both cards once it carried a texture (it is a mesh then). They
 * stay, greyed, with the values of the body under the texture and a line on how to change them.
 */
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

const ellipse = (extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  canonicalizeShape({
    id: "e1",
    name: "Ellipse",
    kind: "ellipse",
    color: "#f2b632",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 50,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });

/** The textured body: a mesh, with the body under it kept in its history as the texture tool keeps it. */
const textured = (under: WorkplaneShape): WorkplaneShape => ({
  ...under,
  // As surfaceTexturedShape makes it: the mesh keeps neither the base's settings nor its formulas.
  slopeEnd: undefined,
  narrowEnd: undefined,
  formulas: undefined,
  kind: "mesh",
  importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 50, baseDepth: 40, baseHeight: 30, triangleCount: 1, sourceFormat: "stl" },
  surfaceTexture: normalizeSurfaceTexture({ pattern: "grooves" }),
  edgeTreatmentHistory: [{ id: "t1", createdAt: 1, feature: { kind: "surfaceTexture" } as never, before: under }],
});

function mount(shape: WorkplaneShape) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container;
}

const card = (panel: HTMLElement, id: string) => panel.querySelector<HTMLElement>(`#${id}-e1`);
const openCard = (panel: HTMLElement, id: string) => {
  const header = panel.querySelector<HTMLButtonElement>(`[aria-controls="${id}-e1"]`);
  if (header && header.getAttribute("aria-expanded") !== "true") act(() => header.click());
  return card(panel, id);
};
const hint = "Remove texture";

describe("slope and narrowing on a textured body (#2918)", () => {
  it("shows the slope greyed, with the value of the body under the texture and how to change it", () => {
    const panel = mount(textured(ellipse({ slopeEnd: 18, slopeCurve: 0.5 })));
    const list = openCard(panel, "slope");
    expect(list).not.toBeNull();
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.length).toBeGreaterThan(0);
    expect(inputs.every((input) => input.disabled)).toBe(true);
    expect(inputs.some((input) => input.value === "18")).toBe(true);
    expect(list!.textContent).toContain(hint);
    // No narrowing under the texture: no narrowing card.
    expect(panel.querySelector('[aria-controls="narrow-e1"]')).toBeNull();
  });

  it("keeps the formula of a field of the body under the texture", () => {
    const panel = mount(textured(ellipse({ slopeEnd: 18, formulas: { slopeEnd: "30 - 12" } })));
    const list = openCard(panel, "slope");
    expect(list!.querySelector("[data-formula]")).not.toBeNull();
  });

  it("shows the narrowing greyed the same way", () => {
    const panel = mount(textured(ellipse({ narrowEnd: 20 })));
    const list = openCard(panel, "narrow");
    expect(list).not.toBeNull();
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.length).toBeGreaterThan(0);
    expect(inputs.every((input) => input.disabled)).toBe(true);
    expect(list!.textContent).toContain(hint);
    expect(panel.querySelector('[aria-controls="slope-e1"]')).toBeNull();
  });

  it("shows no card for a textured body without a slope, and leaves an untextured slope as it was", () => {
    const plain = mount(textured(ellipse()));
    expect(plain.querySelector('[aria-controls="slope-e1"]')).toBeNull();
    expect(plain.querySelector('[aria-controls="narrow-e1"]')).toBeNull();
    act(() => root?.unmount());
    container?.remove();

    const panel = mount(ellipse({ slopeEnd: 18 }));
    const list = openCard(panel, "slope");
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.some((input) => !input.disabled)).toBe(true);
    expect(list!.textContent).not.toContain(hint);
  });
});
