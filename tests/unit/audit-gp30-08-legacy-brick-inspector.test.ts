// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { BRICK_LEGACY_TYPES, BRICK_PIN_MAX_LENGTH, BRICK_TYPES, type BrickType } from "@/lib/brick";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function brickShape(brickType: BrickType): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: `brick-${brickType}`,
    brickType,
    brickLength: 3,
    brickWidth: 2,
    brickPlates: 3,
  } as WorkplaneShape);
}

function mountInspector(shape: WorkplaneShape) {
  if (root) act(() => root?.unmount());
  container?.remove();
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

function findSelect(panel: HTMLElement, labelText: string): HTMLSelectElement | null {
  for (const label of panel.querySelectorAll<HTMLElement>("label.select-property")) {
    const title = label.querySelector("span")?.textContent?.trim();
    if (title === labelText) return label.querySelector<HTMLSelectElement>("select");
  }
  return null;
}

function findRangeSlider(panel: HTMLElement, labelText: string): HTMLInputElement | null {
  for (const label of panel.querySelectorAll<HTMLElement>("label.range-property")) {
    const title = label.querySelector(".range-property-name")?.textContent?.trim();
    if (title === labelText) return label.querySelector<HTMLInputElement>("input[type='range']");
  }
  return null;
}

describe("Audit gp30-08: legacy brick types stay selectable and guarded in ShapeInspector", () => {
  it.each(BRICK_LEGACY_TYPES)("shows %s as the selected option without offering other legacy types, and keeps one-wide / fixed-height / pin-max guards", (type) => {
    const panel = mountInspector(brickShape(type));
    const typeSelect = findSelect(panel, t("brick.type"));
    expect(typeSelect).not.toBeNull();
    expect(typeSelect!.value).toBe(type);

    const optionValues = Array.from(typeSelect!.options).map((o) => o.value);
    expect(optionValues).toContain(type);
    for (const other of BRICK_LEGACY_TYPES) {
      if (other !== type) expect(optionValues).not.toContain(other);
    }
    const ownOption = Array.from(typeSelect!.options).find((o) => o.value === type)!;
    expect(ownOption.textContent?.trim()).not.toBe("");
    expect(ownOption.textContent?.trim()).not.toBe(`brick.type.${type}`);

    // One-wide guard: axle, pin, beam, crank hide Common size and Width.
    expect(findSelect(panel, t("brick.commonSize"))).toBeNull();
    expect(findRangeSlider(panel, t("brick.width"))).toBeNull();

    // Fixed-height guard: axle, pin, beam hide Plates; crank keeps Plates.
    const plates = findRangeSlider(panel, t("brick.plates"));
    if (type === "crank") expect(plates).not.toBeNull();
    else expect(plates).toBeNull();

    // Pin max length guard: pin caps length slider at BRICK_PIN_MAX_LENGTH (4).
    const length = findRangeSlider(panel, t("brick.length"));
    expect(length).not.toBeNull();
    expect(Number(length!.max)).toBe(type === "pin" ? BRICK_PIN_MAX_LENGTH : 16);
  });

  it("does not offer any legacy type on a standard brick and keeps normal controls", () => {
    const panel = mountInspector(brickShape("block"));
    const typeSelect = findSelect(panel, t("brick.type"))!;
    expect(typeSelect.value).toBe("block");
    const optionValues = Array.from(typeSelect.options).map((o) => o.value);
    expect(optionValues).toEqual([...BRICK_TYPES]);
    for (const legacy of BRICK_LEGACY_TYPES) {
      expect(optionValues).not.toContain(legacy);
    }
    expect(findSelect(panel, t("brick.commonSize"))).not.toBeNull();
    expect(findRangeSlider(panel, t("brick.width"))).not.toBeNull();
    expect(findRangeSlider(panel, t("brick.plates"))).not.toBeNull();
  });
});
