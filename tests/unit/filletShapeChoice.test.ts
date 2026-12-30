// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdgeModifierPanel } from "@/components/workplane/EdgeModifierPanel";
import type { CadModifierKind } from "@/lib/cadModifierTypes";
import { activeFilletShape, cadModifierPresetValues, nextFilletShapePatch } from "@/lib/cadModifierRuntime";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type FilletShape = "round" | "concave" | "outward" | "variable" | "uneven";

const SHAPES: FilletShape[] = ["round", "concave", "outward", "variable", "uneven"];
const SHAPE_LABELS: Record<FilletShape, string> = {
  round: "Round",
  concave: "Concave",
  outward: "Outward",
  variable: "Variable radius",
  uneven: "Uneven",
};

describe("fillet shape radio group in EdgeModifierPanel (Issue #3215)", () => {
  let container: HTMLDivElement | null = null;
  beforeEach(async () => {
    await setLanguage("en", false);
  });
  afterEach(() => {
    container?.remove();
    container = null;
  });

  const baseProps = (overrides: Record<string, unknown> = {}) => {
    const noop = () => {};
    return {
      kind: "fillet" as CadModifierKind,
      amount: 2,
      maxAmount: 10,
      chamferAngle: 45,
      quality: "standard" as const,
      sharpAngle: 25,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      tangentChain: true,
      onlyVisibleEdges: false,
      preserveEdgeSize: false,
      targetName: "Box",
      groupedCount: 0,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      selectedCount: 2,
      availableCount: 12,
      busy: false,
      prepared: true,
      error: null,
      concave: false,
      outward: false,
      endAmount: null as number | null,
      sideAmount: null as number | null,
      onConcaveChange: noop,
      onOutwardChange: noop,
      onEndAmountChange: noop,
      onSideAmountChange: noop,
      onSwapEnds: noop,
      onSwapSizes: noop,
      onAmountChange: noop,
      onChamferAngleChange: noop,
      onQualityChange: noop,
      onSharpAngleChange: noop,
      onTangentChainChange: noop,
      onOnlyVisibleEdgesChange: noop,
      onPreserveEdgeSizeChange: noop,
      onSelectAll: noop,
      onClear: noop,
      onRemoveFeature: noop,
      onApply: noop,
      onCancel: noop,
      ...overrides,
    };
  };

  const mount = (overrides: Record<string, unknown> = {}) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(createElement(EdgeModifierPanel, baseProps(overrides)));
    });
    return { container, root };
  };

  const shapeGroup = (root: HTMLElement) =>
    root.querySelector<HTMLElement>('[role="radiogroup"][aria-label="Shape"]');
  const shapeRadios = (root: HTMLElement) =>
    [...(shapeGroup(root)?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])];
  const checkedRadios = (root: HTMLElement) =>
    shapeRadios(root).filter((button) => button.getAttribute("aria-checked") === "true");

  it("shows all five choices in one radiogroup with Round active by default and no mutually-exclusive checkboxes", () => {
    const { container: root } = mount();
    const group = shapeGroup(root);
    expect(group).not.toBeNull();
    const radios = shapeRadios(root);
    expect(radios.map((r) => r.textContent)).toEqual([
      "Round",
      "Concave",
      "Outward",
      "Variable radius",
      "Uneven",
    ]);
    expect(checkedRadios(root).map((r) => r.textContent)).toEqual(["Round"]);
    // Concave keeps its hint card picture and tooltip.
    const concaveRadio = radios.find((r) => r.textContent === "Concave")!;
    expect(concaveRadio.getAttribute("data-help-card-picture")).toBe("edge-concave");
    expect(concaveRadio.getAttribute("data-help-card-text")).toBeTruthy();
    expect(concaveRadio.title).toBeTruthy();
    // Explanation of the chosen shape stands beneath the group.
    expect(group!.querySelector(".shell-openings-summary")?.textContent).toBeTruthy();
    // None of the old four checkboxes are shown for fillet.
    const checks = [...root.querySelectorAll<HTMLLabelElement>("label.edge-modifier-check")].map((l) => l.textContent);
    expect(checks).not.toContain("Concave");
    expect(checks).not.toContain("Outward (negative size)");
    expect(checks).not.toContain("Variable radius");
    expect(checks).not.toContain("Uneven");
  });

  it("offers only shapes whose handler is passed, and hides the group when only Round is left", () => {
    const { container: partial } = mount({
      onConcaveChange: undefined,
      onEndAmountChange: undefined,
      onSideAmountChange: undefined,
    });
    expect(shapeRadios(partial).map((r) => r.textContent)).toEqual(["Round", "Outward"]);
    partial.remove();

    const { container: onlyRound } = mount({
      onConcaveChange: undefined,
      onOutwardChange: undefined,
      onEndAmountChange: undefined,
      onSideAmountChange: undefined,
    });
    expect(shapeGroup(onlyRound)).toBeNull();
  });

  it("switches from every shape to every other shape in one state update, keeping first size and setting starting second size", () => {
    const updates = vi.fn();
    function Harness() {
      const [state, setState] = useState<{
        amount: number;
        concave: boolean;
        outward: boolean;
        endAmount: number | null;
        sideAmount: number | null;
      }>({ amount: 3, concave: false, outward: false, endAmount: null, sideAmount: null });

      const onFilletShapeChange = (shape: FilletShape) => {
        updates(shape);
        setState((cur) => {
          const startingSecond = Math.max(0.001, Math.min(10, cur.amount * 2));
          return {
            ...cur,
            concave: shape === "concave",
            outward: shape === "outward",
            endAmount: shape === "variable" ? startingSecond : null,
            sideAmount: shape === "uneven" ? startingSecond : null,
          };
        });
      };

      return createElement(EdgeModifierPanel, {
        ...baseProps({
          amount: state.amount,
          concave: state.concave,
          outward: state.outward,
          endAmount: state.endAmount,
          sideAmount: state.sideAmount,
          onFilletShapeChange,
        }),
      });
    }

    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    for (const from of SHAPES) {
      // Move to `from` first.
      act(() => {
        shapeRadios(container!).find((r) => r.textContent === SHAPE_LABELS[from])!.click();
      });
      for (const to of SHAPES) {
        if (from === to) continue;
        updates.mockClear();
        act(() => {
          shapeRadios(container!).find((r) => r.textContent === SHAPE_LABELS[to])!.click();
        });
        expect(updates).toHaveBeenCalledTimes(1);
        expect(updates).toHaveBeenCalledWith(to);
        // All five stay visible and exactly `to` is checked.
        expect(shapeRadios(container!)).toHaveLength(5);
        expect(checkedRadios(container!).map((r) => r.textContent)).toEqual([SHAPE_LABELS[to]]);
        // First size is kept (3.00 or -3.00 for outward); second size starts at 2 * 3 = 6.00.
        const inputs = [...container!.querySelectorAll<HTMLInputElement>(".edge-modifier-slider input[type=text]")].map((el) => el.value);
        if (to === "outward") {
          expect(inputs[0]).toBe("-3.00");
        } else if (to === "variable" || to === "uneven") {
          expect(inputs[0]).toBe("3.00");
          expect(inputs[1]).toBe("6.00");
        } else {
          expect(inputs[0]).toBe("3.00");
        }
        // Reset back to `from` for the next pair.
        act(() => {
          shapeRadios(container!).find((r) => r.textContent === SHAPE_LABELS[from])!.click();
        });
      }
    }
  });

  it("switches to Outward on negative size and back to Round on positive size, while Concave/Variable/Uneven stay positive-only", () => {
    const onOutwardChange = vi.fn();
    const onAmountChange = vi.fn();
    const { container: roundRoot } = mount({ onOutwardChange, onAmountChange });
    const range = roundRoot.querySelector<HTMLInputElement>('.edge-modifier-slider input[type="range"]')!;
    expect(Number(range.min)).toBeLessThan(0);

    const field = roundRoot.querySelector<HTMLInputElement>(".edge-modifier-slider input[type=text]")!;
    act(() => field.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "-2.5");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => field.blur());
    expect(onOutwardChange).toHaveBeenLastCalledWith(true);
    expect(onAmountChange).toHaveBeenLastCalledWith(2.5);
    roundRoot.remove();

    for (const extra of [{ concave: true }, { endAmount: 4 }, { sideAmount: 4 }]) {
      const { container: posRoot } = mount(extra);
      const posRange = posRoot.querySelector<HTMLInputElement>('.edge-modifier-slider input[type="range"]')!;
      expect(Number(posRange.min)).toBeGreaterThanOrEqual(0);
      posRoot.remove();
    }
  });

  it("opens with the right shape chosen when editing an existing fillet of every kind", () => {
    const presets: Array<{ shape: FilletShape; preset: { kind: "fillet"; amount: number; chamferAngle: number; endAmount?: number | null; sideAmount?: number | null; concave?: boolean; outward?: boolean; edgeIds: number[] } }> = [
      { shape: "round", preset: { kind: "fillet", amount: 2, chamferAngle: 45, edgeIds: [1] } },
      { shape: "concave", preset: { kind: "fillet", amount: 2, chamferAngle: 45, concave: true, edgeIds: [1] } },
      { shape: "outward", preset: { kind: "fillet", amount: 2, chamferAngle: 45, outward: true, edgeIds: [1] } },
      { shape: "variable", preset: { kind: "fillet", amount: 2, chamferAngle: 45, endAmount: 5, edgeIds: [1] } },
      { shape: "uneven", preset: { kind: "fillet", amount: 2, chamferAngle: 45, sideAmount: 6, edgeIds: [1] } },
    ];
    for (const { shape, preset } of presets) {
      const { values } = cadModifierPresetValues(preset, "fillet", new Set([1]));
      expect(values).not.toBeNull();
      const { container: editRoot } = mount({
        amount: values!.amount,
        concave: values!.concave,
        outward: values!.outward,
        endAmount: values!.endAmount,
        sideAmount: values!.sideAmount,
      });
      expect(checkedRadios(editRoot).map((r) => r.textContent)).toEqual([SHAPE_LABELS[shape]]);
      editRoot.remove();
    }
  });

  it("uses one Tab stop and moves and chooses with arrow keys", () => {
    const onFilletShapeChange = vi.fn();
    function KeyHarness() {
      const [shape, setShape] = useState<FilletShape>("round");
      return createElement(EdgeModifierPanel, baseProps({
        concave: shape === "concave",
        outward: shape === "outward",
        endAmount: shape === "variable" ? 4 : null,
        sideAmount: shape === "uneven" ? 4 : null,
        onFilletShapeChange: (next: FilletShape) => {
          onFilletShapeChange(next);
          setShape(next);
        },
      }));
    }
    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(KeyHarness)));

    const radios = shapeRadios(container);
    // Only the checked radio is in the Tab order.
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1]);

    act(() => radios[0].focus());
    act(() => {
      radios[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(onFilletShapeChange).toHaveBeenLastCalledWith("concave");
    expect(document.activeElement).toBe(radios[1]);
    expect(shapeRadios(container).map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1, -1]);

    act(() => {
      radios[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(onFilletShapeChange).toHaveBeenLastCalledWith("round");
    expect(document.activeElement).toBe(radios[0]);
    expect(shapeRadios(container).map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1]);

    // Wraps around backwards from first to last.
    act(() => {
      radios[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    });
    expect(onFilletShapeChange).toHaveBeenLastCalledWith("uneven");
    expect(document.activeElement).toBe(radios[4]);
    expect(shapeRadios(container).map((r) => r.tabIndex)).toEqual([-1, -1, -1, -1, 0]);
  });

  it("keeps the arrow keys from the editor, which would move the object, and lets them through with a modifier", () => {
    const onFilletShapeChange = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(EdgeModifierPanel, baseProps({ onFilletShapeChange }))));
    const reached: string[] = [];
    const onWindowKey = (event: KeyboardEvent) => { reached.push(event.key); };
    window.addEventListener("keydown", onWindowKey);
    const press = (init: KeyboardEventInit) => act(() => {
      shapeRadios(container!)[0].dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    });
    try {
      for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"]) press({ key });
      expect(reached).toEqual([]);
      expect(onFilletShapeChange).toHaveBeenCalled();
      onFilletShapeChange.mockClear();
      press({ key: "ArrowRight", altKey: true });
      press({ key: "Escape" });
      expect(reached).toEqual(["ArrowRight", "Escape"]);
      expect(onFilletShapeChange).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", onWindowKey);
      act(() => root.unmount());
    }
  });

  it("leaves Chamfer with its single Outward checkbox and Moulding without a shape group", () => {
    const { container: chamferRoot } = mount({ kind: "chamfer", onKindChange: () => {} });
    expect(shapeGroup(chamferRoot)).toBeNull();
    const chamferChecks = [...chamferRoot.querySelectorAll<HTMLLabelElement>("label.edge-modifier-check")].map((l) => l.textContent);
    expect(chamferChecks).toContain("Outward (negative size)");
    chamferRoot.remove();

    const { container: mouldingRoot } = mount({ kind: "moulding" });
    expect(shapeGroup(mouldingRoot)).toBeNull();
    const mouldingChecks = [...mouldingRoot.querySelectorAll<HTMLLabelElement>("label.edge-modifier-check")].map((l) => l.textContent);
    expect(mouldingChecks).not.toContain("Outward (negative size)");
  });

  it("switches Outward back to Round when a positive size is typed on a fillet", () => {
    const onOutwardChange = vi.fn();
    const onAmountChange = vi.fn();
    const { container: outwardRoot } = mount({ outward: true, onOutwardChange, onAmountChange });
    const field = outwardRoot.querySelector<HTMLInputElement>(".edge-modifier-slider input[type=text]")!;
    expect(field.value).toBe("-2.00");
    act(() => field.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "1.5");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => field.blur());
    expect(onOutwardChange).toHaveBeenLastCalledWith(false);
    expect(onAmountChange).toHaveBeenLastCalledWith(1.5);
  });

  it("computes single-update state patches via nextFilletShapePatch and clamps starting second size", () => {
    expect(activeFilletShape({})).toBe("round");
    expect(nextFilletShapePatch({ amount: 3 }, "round", 0.001, 10)).toBeNull();
    expect(nextFilletShapePatch({ amount: 3 }, "variable", 0.001, 10)).toEqual({
      concave: false, outward: false, endAmount: 6, sideAmount: null,
    });
    // Clamps starting second size to maxAmount.
    expect(nextFilletShapePatch({ amount: 8, concave: true }, "uneven", 0.001, 10)).toEqual({
      concave: false, outward: false, endAmount: null, sideAmount: 10,
    });
    // Round clears all four flags.
    expect(nextFilletShapePatch({ amount: 3, endAmount: 6 }, "round", 0.001, 10)).toEqual({
      concave: false, outward: false, endAmount: null, sideAmount: null,
    });
  });
});
