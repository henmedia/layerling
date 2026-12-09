// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets, washerAsset } from "@/lib/shapeCatalog";
import { washerTubeFields } from "@/lib/washerSizes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Washer card and straight Tube inspector (Discussion #1739, #2556):
 * - Washer card creates an M6 washer with its Washer size list; resetting an edited/changed washer goes back to M6.
 * - Older designs with ISO 7089 washer tubes (without the washer marker) still show their Washer size list.
 * - A plain Tube from the library does NOT show the Washer size list, and offers Profile / Inner profile.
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

const tubeAsset = () => toolbarShapeAssets.find((entry) => entry.kind === "tube")!;

function mountShape(shape: WorkplaneShape, onUpdate: (patch: Partial<WorkplaneShape>) => void) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

function selectLabels(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>(".select-property > span")].map((span) => span.textContent?.trim() ?? "");
}

describe("Washer card and straight Tube panel (#1739, #2556)", () => {
  it("Washer card creates an M6 washer with its Washer size list, and resetting M5 goes back to M6", () => {
    const m6 = washerTubeFields("M6");
    const created = makeShapeFromAsset(washerAsset, { x: 0, z: 0, elevation: 0 });
    expect(created.name).toBe("Washer");
    expect(created.washer).toBe(true);
    expect(created).toMatchObject(m6);

    const patches: Partial<WorkplaneShape>[] = [];
    const m5 = washerTubeFields("M5");
    const panel = mountShape({ ...created, width: m5.width, depth: m5.depth, size: m5.width, height: m5.height, bevel: m5.bevel }, (patch) => patches.push(patch));
    const label = [...panel.querySelectorAll<HTMLElement>(".select-property > span")].find((span) => span.textContent?.startsWith("Washer"))!;
    expect(label).toBeDefined();
    const arrow = label.querySelector<HTMLButtonElement>("button.property-reset");
    expect(arrow).not.toBeNull();
    act(() => arrow!.click());
    expect(patches.at(-1)).toMatchObject({ ...m6, washer: true });
  });

  it("a washer edited by hand keeps its Washer size list showing Custom, and legacy washer tubes still show it", () => {
    const created = makeShapeFromAsset(washerAsset, { x: 0, z: 0, elevation: 0 });
    const panelCustom = mountShape({ ...created, height: 2.5 }, () => {});
    const washerSelect = [...panelCustom.querySelectorAll<HTMLSelectElement>(".select-property select")][0];
    expect(washerSelect.value).toBe("custom");

    act(() => root?.unmount());
    container?.remove();

    // Legacy saved design: plain tube with M5 measures and no `washer` flag.
    const m5 = washerTubeFields("M5");
    const legacy = { ...makeShapeFromAsset(tubeAsset(), { x: 0, z: 0, elevation: 0 }), width: m5.width, depth: m5.depth, size: m5.width, height: m5.height, bevel: m5.bevel } as WorkplaneShape;
    const panelLegacy = mountShape(legacy, () => {});
    expect(selectLabels(panelLegacy).some((text) => text.startsWith("Washer"))).toBe(true);
  });

  it("a plain Tube has no Washer size list and offers Profile / Inner profile (hiding Sides and Wall when meaningless)", () => {
    const plain = makeShapeFromAsset(tubeAsset(), { x: 0, z: 0, elevation: 0 });
    const panel = mountShape(plain, () => {});
    const labels = selectLabels(panel);
    expect(labels.some((text) => text.startsWith("Washer"))).toBe(false);
    expect(labels).toContain("Profile");
    expect(labels).toContain("Inner profile");

    act(() => root?.unmount());
    container?.remove();

    // Hexagon outer + None inner (solid): hides Sides, Wall, Inner diameter, and Bore cuts as a hole.
    const solidHex = makeShapeFromAsset(tubeAsset(), { x: 0, z: 0, elevation: 0 }, { bentTubeProfile: "hexagon", bentTubeInnerProfile: "none" });
    const panelSolid = mountShape(solidHex, () => {});
    const text = panelSolid.textContent ?? "";
    expect(text).toContain("Width across flats");
    expect(text).not.toContain("Sides");
    expect(text).not.toContain("Wall thickness");
    expect(text).not.toContain("Bore cuts as a hole");
  });
});
