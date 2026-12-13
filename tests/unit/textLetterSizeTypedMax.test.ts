// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import {
  MAX_LETTER_SIZE,
  MIN_LETTER_SIZE,
  NAME_TAG_LAYERS,
  nameTagFinishedWidth,
  textLetterSize,
  textLetterSizePatch,
} from "@/lib/nameTag";
import { loadTextFonts } from "@/lib/textFonts";
import { curvedTextPatch } from "@/lib/textGeometry";
import { textLayerShapes, textLayersOf } from "@/lib/textLayers";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeAll(async () => {
  await loadTextFonts();
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  return { host, root };
}

function makeText(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "text-1",
    kind: "text",
    name: "Text",
    color: "#3b82f6",
    width: 60,
    depth: 20,
    height: 4,
    size: 60,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    text: "A",
    font: "Sans",
    ...overrides,
  };
}

function findFieldById(container: HTMLElement, id: string) {
  const row = container.querySelector<HTMLLabelElement>(`label.range-property[data-property="${id}"]`);
  if (!row) throw new Error(`Field not found: ${id}`);
  const textInput = row.querySelector<HTMLInputElement>('input[type="text"]');
  const rangeInput = row.querySelector<HTMLInputElement>('input[type="range"]');
  if (!textInput || !rangeInput) throw new Error(`Inputs not found for: ${id}`);
  return { textInput, rangeInput };
}

function commitText(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
  });
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.blur();
  });
}

describe("letterSize typedMax up to 400 mm while keeping slider at 60 mm", () => {
  it("sets MAX_LETTER_SIZE to 400 and passes 400 through textLetterSizePatch for straight, curved and blank text", () => {
    expect(MAX_LETTER_SIZE).toBe(400);

    const straight = makeText({ text: "A" });
    const straight400 = { ...straight, ...textLetterSizePatch(straight, 400) };
    expect(textLetterSize(straight400)).toBeCloseTo(400, 1);

    const straightClamped = { ...straight, ...textLetterSizePatch(straight, 600) };
    expect(textLetterSize(straightClamped)).toBeCloseTo(400, 1);

    const curvedBase = makeText({ text: "HI" });
    const curved = { ...curvedBase, ...curvedTextPatch(curvedBase, { textCurved: true, textRadius: 80, textSize: 20 }) } as WorkplaneShape;
    const curvedPatch400 = textLetterSizePatch(curved, 400);
    expect(curvedPatch400.textSize).toBe(400);
    expect(textLetterSize({ ...curved, ...curvedPatch400 })).toBe(400);
    expect(textLetterSizePatch(curved, 600).textSize).toBe(400);

    const blank = makeText({ text: "" });
    expect(textLetterSizePatch(blank, 400).textSize).toBe(400);
  });

  it("keeps the Text letterSize slider at 60 while allowing typed values, arrows and wheel up to 400", () => {
    const base = makeText({ text: "A" });
    const shape = { ...base, ...textLetterSizePatch(base, 120) };
    const onUpdate = vi.fn();
    const { host: container, root: mounted } = mount();
    act(() => {
      mounted.render(
        createElement(ShapeInspector, {
          shape,
          snap: 1,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }),
      );
    });

    const { textInput, rangeInput } = findFieldById(container, "letterSize");
    expect(Number(rangeInput.min)).toBe(MIN_LETTER_SIZE);
    expect(Number(rangeInput.max)).toBe(60);

    // Focus and blur without editing must not snap 120 back to 60.
    act(() => { textInput.focus(); });
    act(() => { textInput.blur(); });
    expect(onUpdate).not.toHaveBeenCalled();

    // Typing 400 passes through without clamping to 60 or 200.
    commitText(textInput, "400");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(textLetterSize({ ...shape, ...onUpdate.mock.calls[0][0] })).toBeCloseTo(400, 1);

    // Typing above 400 clamps to 400.
    onUpdate.mockClear();
    commitText(textInput, "550");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(textLetterSize({ ...shape, ...onUpdate.mock.calls[0][0] })).toBeCloseTo(400, 1);

    // ArrowUp from 120 steps above 60 instead of clamping to 60.
    onUpdate.mockClear();
    act(() => { textInput.focus(); });
    act(() => {
      textInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(textLetterSize({ ...shape, ...onUpdate.mock.calls[0][0] })).toBeGreaterThan(120);

    // Wheel up from 120 also stays above 60.
    onUpdate.mockClear();
    act(() => {
      textInput.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(textLetterSize({ ...shape, ...onUpdate.mock.calls[0][0] })).toBeGreaterThan(120);
  });

  it("allows typing curved text letterSize up to 400 in the inspector", () => {
    const base = makeText({ text: "ARC" });
    const curved = { ...base, ...curvedTextPatch(base, { textCurved: true, textRadius: 100, textSize: 30 }) } as WorkplaneShape;
    const onUpdate = vi.fn();
    const { host: container, root: mounted } = mount();
    act(() => {
      mounted.render(
        createElement(ShapeInspector, {
          shape: curved,
          snap: 1,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }),
      );
    });

    const { textInput, rangeInput } = findFieldById(container, "letterSize");
    expect(Number(rangeInput.max)).toBe(60);

    commitText(textInput, "320");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textSize).toBe(320);

    onUpdate.mockClear();
    commitText(textInput, "450");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0].textSize).toBe(400);
  });

  it("allows typing letterSize and finished width up to 400 mm letters in the Name tag card", () => {
    const base = makeText({ text: "A" });
    const source = { ...base, ...textLetterSizePatch(base, 20) };
    const layerShapes = textLayerShapes(source, NAME_TAG_LAYERS);
    const stack = textLayersOf([...layerShapes].reverse())!;
    const bundle: WorkplaneShape = {
      ...source,
      id: "tag-1",
      kind: "box",
      groupOperation: "bundle",
      layeredText: true,
      groupedShapes: layerShapes,
    };
    const onLayerText = vi.fn();
    const { host: container, root: mounted } = mount();
    act(() => {
      mounted.render(
        createElement(ShapeInspector, {
          shape: bundle,
          snap: 1,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: vi.fn(),
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
          textLayerStack: stack,
          onLayerText,
          onTextTags: vi.fn(),
        }),
      );
    });

    const letterField = findFieldById(container, "letterSize");
    expect(Number(letterField.rangeInput.max)).toBe(60);

    commitText(letterField.textInput, "400");
    expect(onLayerText).toHaveBeenCalledWith({ letterSize: 400 });

    onLayerText.mockClear();
    commitText(letterField.textInput, "500");
    expect(onLayerText).toHaveBeenCalledWith({ letterSize: 400 });

    const widthField = findFieldById(container, "nameTagFinishedWidth");
    const widthAt60 = nameTagFinishedWidth({ ...source, ...textLetterSizePatch(source, 60) }, NAME_TAG_LAYERS)!;
    const widthAt250 = nameTagFinishedWidth({ ...source, ...textLetterSizePatch(source, 250) }, NAME_TAG_LAYERS)!;
    expect(Number(widthField.rangeInput.max)).toBeCloseTo(widthAt60, 1);

    onLayerText.mockClear();
    commitText(widthField.textInput, String(Math.round(widthAt250)));
    expect(onLayerText).toHaveBeenCalledTimes(1);
    expect(onLayerText.mock.calls[0][0].letterSize).toBeCloseTo(250, 0);

    onLayerText.mockClear();
    commitText(widthField.textInput, "99999");
    expect(onLayerText).toHaveBeenCalledTimes(1);
    expect(onLayerText.mock.calls[0][0].letterSize).toBeCloseTo(400, 2);
  });

  it("preserves textSize up to 400 in saved shape defaults and .lyl round-trips", async () => {
    const defaults = normalizeShapeCustomizations({ text: { textSize: 350 } });
    expect(defaults.text?.textSize).toBe(350);
    expect(normalizeShapeCustomizations({ text: { textSize: 600 } }).text?.textSize).toBe(400);

    const straight = { ...makeText({ id: "s1", text: "A" }), ...textLetterSizePatch(makeText({ id: "s1", text: "A" }), 350) };
    const curvedBase = makeText({ id: "c1", text: "B" });
    const curved = { ...curvedBase, ...curvedTextPatch(curvedBase, { textCurved: true, textRadius: 150, textSize: 350 }) } as WorkplaneShape;

    const bytes = await exportLylProject({
      projectName: "Large Letters",
      shapes: [straight, curved],
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: 1,
    });
    const restored = await importLylProject(bytes);
    const restoredStraight = restored.shapes.find((s) => s.id === "s1")!;
    const restoredCurved = restored.shapes.find((s) => s.id === "c1")!;
    expect(textLetterSize(restoredStraight)).toBeCloseTo(350, 1);
    expect(restoredCurved.textSize).toBe(350);
    expect(textLetterSize(restoredCurved)).toBe(350);
  });
});
