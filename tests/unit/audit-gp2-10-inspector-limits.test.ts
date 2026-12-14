// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { WINDOW_FRAME_MAX_BAR, WINDOW_FRAME_MAX_CELLS } from "@/lib/windowFrameLayout";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function makeShape(kind: WorkplaneShape["kind"], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    kind,
    name: kind,
    color: "#3b82f6",
    width: 40,
    depth: 40,
    height: 40,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    ...overrides,
  };
}

function renderInspector(shape: WorkplaneShape, onUpdate = vi.fn()) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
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
  return { container: host, onUpdate };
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

describe("Audit gp2-10: M-Z ShapeInspector limits match generators", () => {
  it("caps screwBossGussetThickness slider max to outer * 0.45 (matching screwBossPlan)", () => {
    const shape = makeShape("screwBoss", {
      width: 20,
      depth: 20,
      height: 15,
      screwBossDiameter: 8,
      screwBossGussets: 4,
    });
    const { container } = renderInspector(shape);
    const field = findFieldById(container, "screwBossGussetThickness");
    expect(Number(field.rangeInput.max)).toBeCloseTo(3.6, 5);
  });

  it("allows typing windowFrame columns/rows up to 30 and border/divider up to 100", () => {
    const shape = makeShape("windowFrame", { width: 200, depth: 200, height: 6 });
    const { container, onUpdate } = renderInspector(shape);

    commitText(findFieldById(container, "windowFrameColumns").textInput, "20");
    expect(onUpdate.mock.calls[0][0].windowFrameColumns).toBe(20);

    onUpdate.mockClear();
    commitText(findFieldById(container, "windowFrameRows").textInput, "99");
    expect(onUpdate.mock.calls[0][0].windowFrameRows).toBe(WINDOW_FRAME_MAX_CELLS);

    onUpdate.mockClear();
    commitText(findFieldById(container, "windowFrameBorder").textInput, "15");
    expect(onUpdate.mock.calls[0][0].windowFrameBorder).toBe(15);

    onUpdate.mockClear();
    commitText(findFieldById(container, "windowFrameDivider").textInput, "200");
    expect(onUpdate.mock.calls[0][0].windowFrameDivider).toBe(WINDOW_FRAME_MAX_BAR);
  });

  it("uses max(width, depth) for starInnerSize and allows typing star fillets above 40 on large stars", () => {
    const shape = makeShape("star", {
      width: 20,
      depth: 100,
      height: 10,
      starPoints: 5,
      starInnerSize: 10,
    });
    const { container, onUpdate } = renderInspector(shape);
    const innerField = findFieldById(container, "starInnerSize");
    expect(Number(innerField.rangeInput.max)).toBeCloseTo(99.9, 5);

    commitText(innerField.textInput, "50");
    expect(onUpdate.mock.calls[0][0].starInnerSize).toBe(50);
  });

  it("sets torusTube slider min to 0.2 mm (matching torusRadii floor)", () => {
    const shape = makeShape("torus", { width: 20, depth: 20, height: 10, torusTubeRatio: 0.25 });
    const { container } = renderInspector(shape);
    const field = findFieldById(container, "torusTube");
    expect(Number(field.rangeInput.min)).toBeCloseTo(0.2, 5);
  });

  it("caps pyramid topWidth/topLength slider max to base * 4 on small pyramids", () => {
    const shape = makeShape("pyramid", { width: 10, depth: 12, height: 20 });
    const { container } = renderInspector(shape);
    expect(Number(findFieldById(container, "topWidth").rangeInput.max)).toBe(40);
    expect(Number(findFieldById(container, "topLength").rangeInput.max)).toBe(48);
  });
});
