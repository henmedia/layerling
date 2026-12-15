// @vitest-environment jsdom
import { normalizeScaleForUnits } from "@/lib/measurementUnits";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SelectionInspector, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, nameTagKeyringAlongLimit, textLayerShapes } from "@/lib/textLayers";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

beforeAll(async () => {
  await loadTextFonts();
});

let root: Root | null = null;
let host: HTMLElement | null = null;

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
  return host;
}

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    color: "#3b82f6",
    hole: false,
    ...extra,
  } as WorkplaneShape;
}

function typeInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp4-08a counter-check: inspector cards", () => {
  it("spreads same-side name tag keyrings to the same floored 0.1 mm reach as KeyringAlongProperty", () => {
    const container = mount();
    const onLayerText = vi.fn();
    const layers = DEFAULT_TEXT_LAYERS;
    const source = makeBox("tag-src", {
      kind: "text",
      text: "LAYERLING",
      font: "Sans",
      width: 48.74,
      depth: 12,
      height: 1.2,
      size: 48.74,
    } as Partial<WorkplaneShape>);
    const keyring = { side: "top" as const, diameter: 3 };
    const keyring2 = { side: "left" as const, diameter: 3 };
    const expectedLimit = nameTagKeyringAlongLimit(source, layers, keyring);
    const expectedReach = Math.max(0, Math.floor(expectedLimit * 10) / 10);
    // Ensure the test actually exercises a non-0.1-multiple limit.
    expect(expectedLimit).not.toBeCloseTo(expectedReach, 6);

    const tag = makeBox("tag-1", {
      kind: "box",
      width: 54,
      depth: 18,
      height: 4,
      groupOperation: "bundle",
      groupedShapes: textLayerShapes(source, layers, [], keyring, null, null, keyring2),
    });

    act(() => {
      root!.render(createElement(ShapeInspector, {
        shape: tag,
        textLayerStack: { source, layers, keyring, keyring2, flush: null, back: null },
        snap: "1",
        snapOpen: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onUpdate: vi.fn(),
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
        onLayerText,
        onTextTags: vi.fn(),
      }));
    });

    const sideGroups = Array.from(container.querySelectorAll<HTMLElement>(`.name-tag-sides[aria-label="${t("nameTag.keyringSide")}"]`));
    expect(sideGroups).toHaveLength(2);
    const buttons = Array.from(sideGroups[1].querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
    const topButton = buttons.find((button) => button.textContent === t("nameTag.side.top"))!;
    expect(topButton).toBeDefined();
    act(() => topButton.click());

    expect(onLayerText).toHaveBeenCalledTimes(1);
    const patch = onLayerText.mock.calls[0][0];
    expect(patch.keyring?.along).toBe(-expectedReach);
    expect(patch.keyring2?.along).toBe(expectedReach);
  });

  it("keeps typed calibration distance in ReferenceImageCard when controls rerender with the same measured value", () => {
    const container = mount();
    const shape = makeBox("ref-1", {
      kind: "box",
      imagePlate: { url: "data:image/png;base64,AA==", opacity: 0.7, width: 100, height: 100 },
    } as Partial<WorkplaneShape>);

    const renderWithOpacity = (seeThrough: number) => {
      act(() => {
        root!.render(createElement(ShapeInspector, {
          shape,
          snap: "1",
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: vi.fn(),
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
          referenceImage: {
            seeThrough,
            onSeeThrough: vi.fn(),
            calibration: { step: "distance", measured: 50 },
            onCalibrate: vi.fn(),
            onCalibrateDistance: vi.fn(),
            onCancelCalibration: vi.fn(),
          },
        }));
      });
    };

    renderWithOpacity(30);
    const input = container.querySelector<HTMLInputElement>('[data-testid="reference-image-distance"]')!;
    expect(input.value).toBe("50");
    typeInput(input, "82.5");
    expect(input.value).toBe("82.5");

    // Re-render with a fresh calibration object carrying the same measured value (e.g., after opacity change).
    renderWithOpacity(40);
    expect(input.value).toBe("82.5");
  });

  it("shows and takes the calibration distance in the workspace unit, here inches (Discussion #2739)", () => {
    const container = mount();
    const shape = makeBox("ref-2", {
      kind: "box",
      imagePlate: { url: "data:image/png;base64,AA==", opacity: 0.7, width: 100, height: 100 },
    } as Partial<WorkplaneShape>);
    const onCalibrateDistance = vi.fn();
    const imperial = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: normalizeScaleForUnits("Imperial", DEFAULT_WORKPLANE_WORKSPACE.scale) };
    act(() => {
      root!.render(createElement(ShapeInspector, {
        shape,
        snap: "1",
        snapOpen: false,
        workspace: imperial,
        onUpdate: vi.fn(),
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
        referenceImage: {
          seeThrough: 30,
          onSeeThrough: vi.fn(),
          calibration: { step: "distance", measured: 50.8 },
          onCalibrate: vi.fn(),
          onCalibrateDistance,
          onCancelCalibration: vi.fn(),
        },
      }));
    });
    const input = container.querySelector<HTMLInputElement>('[data-testid="reference-image-distance"]')!;
    // 50.8 mm is exactly 2 inches: the field, its label and the measured text all speak inches.
    expect(input.value).toBe("2");
    expect(container.textContent).toContain("Real distance (in)");
    expect(container.textContent).not.toContain("(mm)");
    typeInput(input, "3");
    act(() => container.querySelector<HTMLButtonElement>(".reference-image-actions button")!.click());
    expect(onCalibrateDistance).toHaveBeenCalledTimes(1);
    expect(onCalibrateDistance.mock.calls[0][0]).toBeCloseTo(76.2, 6);
  });

  it("hides SbcBoardCard upReach when the selected board has no ribbon, GPIO, or camera lens", () => {
    const container = mount();
    const shape = makeBox("sbc-1");

    const renderBoard = (board: "pi5" | "arduinoUno") => {
      act(() => {
        root!.render(createElement(ShapeInspector, {
          shape,
          snap: "1",
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: vi.fn(),
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
          sbcBoard: {
            settings: { board, clearance: 0.4, reach: 5, ribbonUp: true, upReach: 8 },
            onRegenerate: vi.fn(() => Promise.resolve()),
          },
        }));
      });
    };

    renderBoard("pi5");
    expect(container.querySelector(".sbc-board-up-reach")).not.toBeNull();

    // Arduino Uno has no ribbon, GPIO, or camera lens, so upReach must not remain orphaned.
    renderBoard("arduinoUno");
    expect(container.querySelector(".sbc-board-up-reach")).toBeNull();
  });

  it("hides SelectionInspector color card when selected shapes turn into holes or non-solids", () => {
    const container = mount();
    const renderSel = (shapes: WorkplaneShape[]) => {
      act(() => {
        root!.render(createElement(SelectionInspector, {
          shapes,
          onSetHole: vi.fn(),
          onSetColor: vi.fn(),
          onToggleLocked: vi.fn(),
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snap: "1",
          snapOpen: false,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }));
      });
    };

    const a = makeBox("a");
    const b = makeBox("b");
    renderSel([a, b]);
    const solidButton = container.querySelector<HTMLButtonElement>(".solid-choice")!;
    act(() => solidButton.click());
    expect(container.querySelector(".color-card")).not.toBeNull();

    // Switching the selection to holes (e.g. via keyboard shortcut H) hides the color card.
    renderSel([{ ...a, hole: true }, { ...b, hole: true }]);
    expect(container.querySelector(".color-card")).toBeNull();
  });
});
