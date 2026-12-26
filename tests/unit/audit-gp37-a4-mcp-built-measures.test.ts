// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { PROFILE_BAR_TYPES, profileBarLayout } from "@/lib/profileBar";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Thirty-seventh whole-project check, A4: a corrugated sheet and a profile bar hold their measures to what the section
 * takes. The properties show those; the AI got the stored ones, a 50 mm web in a bar 20 mm wide.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollTo ??= () => {};

const make = (kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape>) => canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset(kind)!), id: kind, ...fields } as WorkplaneShape);
const settings = (shape: WorkplaneShape) => mcpShapeSummary(shape).settings as Record<string, unknown>;

/** The number fields of the properties, by their id. */
function shownFields(shape: WorkplaneShape) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  for (let level = 0; level < 3; level += 1) {
    host.querySelectorAll<HTMLButtonElement>('button.property-card-header[aria-expanded="false"]').forEach((button) => act(() => button.click()));
  }
  const fields = Object.fromEntries([...host.querySelectorAll<HTMLElement>("label.range-property[data-property]")].map((label) => [label.dataset.property!, Number(label.querySelector<HTMLInputElement>('input[type="text"]')!.value)]));
  act(() => root.unmount());
  host.remove();
  return fields;
}

const BODIES: Record<string, WorkplaneShape> = {
  "a corrugated sheet": make("corrugatedSheet", { width: 60, depth: 60, height: 3, corrugatedThickness: 40, corrugatedPitch: 900 }),
  ...Object.fromEntries(PROFILE_BAR_TYPES.map((type) => [`a profile bar ${type}`, make("profileBar", { width: 20, depth: 60, height: 20, profileBarType: type, profileBarWeb: 50, profileBarFlange: 50, profileBarRadius: 50, profileBarSlot: 90, profileBarBore: 90 })])),
};

describe("the AI reads the measures a body was built with", () => {
  it.each(Object.entries(BODIES))("as the properties show them: %s", (_name, shape) => {
    const told = settings(shape);
    const shown = shownFields(shape);
    // The properties have no radius for a slot insert; the AI can set one, and it is built.
    if (shape.profileBarType === "insert") shown.profileBarRadius = profileBarLayout({ ...shape, width: 20 }).radius;
    const own = Object.keys(told).filter((key) => /^(corrugated|profileBar)/.test(key) && typeof told[key] === "number");
    expect(own.length).toBeGreaterThan(1);
    // Nor is one the properties show left out.
    expect(Object.keys(shown).filter((key) => /^(corrugated|profileBar)/.test(key) && key !== "profileBarClearance" && !own.includes(key))).toEqual([]);
    for (const key of own) {
      expect(shown, key).toHaveProperty(key);
      expect(Math.abs(Number(told[key]) - shown[key]), `${key}: ${told[key]} / ${shown[key]}`).toBeLessThan(0.011);
    }
  });

  it("without a change to what is stored, and as asked for where it fits", () => {
    expect(BODIES["a profile bar u"]!.profileBarWeb).toBe(50);
    expect(settings(make("profileBar", { width: 20, depth: 60, height: 20, profileBarType: "u", profileBarWeb: 2.345, profileBarFlange: 2, profileBarRadius: 1 }))).toMatchObject({ profileBarWeb: 2.345, profileBarFlange: 2, profileBarRadius: 1 });
    expect(settings(make("corrugatedSheet", { width: 60, depth: 60, height: 4, corrugatedThickness: 0.8, corrugatedPitch: 7.5 }))).toMatchObject({ corrugatedThickness: 0.8, corrugatedPitch: 7.5 });
  });
});
