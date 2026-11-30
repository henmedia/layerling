// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector, type TextLayerPatch } from "@/components/workplane/ShapeInspector";
import { layeredTextShape, textLayerStack } from "@/lib/editorTextTags";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SOLID_COLORS } from "@/lib/solidColors";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS } from "@/lib/textLayers";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The colour of a layer of a name tag or an icon tag (Discussion #2210): the square opens the basic colours of the colour
 * card of a shape under its row, one at a time; a basic colour is one change and closes them again, "Custom" is the browser's
 * own picker and leaves them open, and a locked tag opens nothing. Both tags share the layer table, so one panel is shown.
 */
beforeAll(async () => {
  // jsdom lays nothing out; the panel only scrolls itself back to the top.
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  await loadTextFonts();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(fields: Partial<WorkplaneShape> = {}, onLayerText: (patch: TextLayerPatch) => void = () => {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "text")!;
  const text = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), text: "HI" };
  const tag = { ...layeredTextShape(text, DEFAULT_TEXT_LAYERS, [], text.id, { locked: false, hidden: false, name: "HI" }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape: tag,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      textLayerStack: textLayerStack(tag),
      onUpdate: () => {},
      onLayerText,
      onTextTags: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container;
}

const swatch = (panel: HTMLElement, layer: number) => panel.querySelector<HTMLButtonElement>(`.name-tag-layer[data-layer="${layer}"] button.name-tag-swatch`)!;
const picker = (panel: HTMLElement) => panel.querySelector<HTMLElement>(".name-tag-color-pick");
const click = (button: HTMLElement) => act(() => button.click());

describe("the basic colours of a tag layer (Discussion #2210)", () => {
  it("opens under the row of the square pressed, with every basic colour and the custom picker, and one at a time", () => {
    const panel = mount();
    expect(picker(panel)).toBeNull();
    // The square is a button now, not the browser's colour field.
    expect(panel.querySelector(".name-tag-layers input[type=color]")).toBeNull();

    click(swatch(panel, 2));
    const open = picker(panel)!;
    expect(open).not.toBeNull();
    expect(open.previousElementSibling?.getAttribute("data-layer")).toBe("2");
    expect(open.querySelectorAll(".color-grid > button")).toHaveLength(SOLID_COLORS.length);
    expect(open.querySelectorAll("input[type=color]")).toHaveLength(1);
    expect(swatch(panel, 2).getAttribute("aria-expanded")).toBe("true");

    click(swatch(panel, 3));
    expect(panel.querySelectorAll(".name-tag-color-pick")).toHaveLength(1);
    expect(picker(panel)!.previousElementSibling?.getAttribute("data-layer")).toBe("3");

    click(swatch(panel, 3));
    expect(picker(panel)).toBeNull();
  });

  it("marks the basic colour a layer already has", () => {
    const panel = mount();
    click(swatch(panel, 2));
    // The red of the default second layer is one of the basic colours.
    expect(SOLID_COLORS).toContain(DEFAULT_TEXT_LAYERS[1].color);
    const selected = picker(panel)!.querySelectorAll(".color-grid > button.selected");
    expect(selected).toHaveLength(1);
    expect(selected[0].getAttribute("title")).toBe(DEFAULT_TEXT_LAYERS[1].color.toUpperCase());
  });

  it("a basic colour is one change of that layer alone, and closes them", () => {
    const patches: TextLayerPatch[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    click(swatch(panel, 2));
    const blue = SOLID_COLORS.find((color) => !DEFAULT_TEXT_LAYERS.some((layer) => layer.color === color))!;
    click(picker(panel)!.querySelector<HTMLButtonElement>(`.color-grid > button[title="${blue.toUpperCase()}"]`)!);

    expect(patches).toHaveLength(1);
    const layers = patches[0].layers!;
    expect(layers.map((layer) => layer.color)).toEqual([DEFAULT_TEXT_LAYERS[0].color, blue, DEFAULT_TEXT_LAYERS[2].color]);
    // Nothing but the colour moved.
    expect(layers.map(({ color, ...rest }) => rest)).toEqual(DEFAULT_TEXT_LAYERS.map(({ color, ...rest }) => rest));
    expect(picker(panel)).toBeNull();
  });

  it("Custom is the browser's own picker: its colour is one change and the basic colours stay open", () => {
    const patches: TextLayerPatch[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    click(swatch(panel, 1));
    const input = picker(panel)!.querySelector<HTMLInputElement>("input[type=color]")!;
    act(() => input.focus());
    act(() => {
      input.value = "#123456";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    act(() => input.blur());

    expect(patches).toHaveLength(1);
    expect(patches[0].layers![0].color).toBe("#123456");
    expect(picker(panel)).not.toBeNull();
  });

  it("a locked tag opens nothing", () => {
    const panel = mount({ locked: true });
    expect(swatch(panel, 1).disabled).toBe(true);
    click(swatch(panel, 1));
    expect(picker(panel)).toBeNull();
  });
});
