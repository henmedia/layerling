// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdgeModifierPanel } from "@/components/workplane/EdgeModifierPanel";
import type { CadModifierKind } from "@/lib/cadModifierTypes";
import { OUTWARD_EDGE_FAILED_MESSAGE, OUTWARD_EDGE_FLAT_FACE_MESSAGE, effectiveEdgeChamferAngle } from "@/lib/cadOutwardEdge";
import { cadModifierPresetValues, cadModifierPreviewKey, cadModifierSizeRefusal, cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { edgeHistoryLabel } from "@/lib/edgeHistoryLabel";
import { setLanguage } from "@/lib/i18n";
import { mcpEdgeTreatmentUnchanged } from "@/lib/layerlingMcpProtocol";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * Negative sizes for the fillet and the chamfer (Discussion #2775): the edge runs out into a foot instead of being cut
 * back. The panel shows the size with a minus, a typed minus switches it on, and the history names it with one.
 */
describe("an outward fillet or chamfer in the edge panel", () => {
  let container: HTMLDivElement | null = null;
  beforeEach(async () => {
    await setLanguage("en", false);
  });
  afterEach(() => {
    container?.remove();
    container = null;
  });

  const mount = (kind: CadModifierKind, outward: boolean, handlers: { onAmountChange?: (value: number) => void; onOutwardChange?: (value: boolean) => void } = {}, extra: Record<string, unknown> = {}) => {
    const noop = () => {};
    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(createElement(EdgeModifierPanel, {
        kind,
        amount: 2,
        maxAmount: 10,
        chamferAngle: 45,
        quality: "standard",
        sharpAngle: 25,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        tangentChain: true,
        onlyVisibleEdges: false,
        plateOverhang: { angle: 45, degrees: 74.9 },
        preserveEdgeSize: false,
        targetName: "Box",
        groupedCount: 0,
        appliedFeatureCount: 0,
        reversibleFeatureCount: 0,
        historyOptions: [],
        selectedCount: 4,
        availableCount: 12,
        busy: false,
        prepared: true,
        error: null,
        outward,
        onOutwardChange: handlers.onOutwardChange ?? noop,
        onAmountChange: handlers.onAmountChange ?? noop,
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
        ...extra,
      }));
    });
    return container;
  };
  const sizeField = (root: HTMLElement) => root.querySelector<HTMLInputElement>(".edge-modifier-slider input[type=text]")!;
  const outwardBox = (root: HTMLElement) => [...root.querySelectorAll<HTMLLabelElement>("label.edge-modifier-check")].find((label) => label.textContent === "Outward (negative size)")?.querySelector("input") ?? null;
  const outwardRadio = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('[role="radiogroup"][aria-label="Shape"] [role="radio"]')].find((button) => button.textContent === "Outward") ?? null;

  it("shows the size of an outward fillet with a minus, the shape chosen, and no overhang warning for the foot", () => {
    const root = mount("fillet", true);
    expect(sizeField(root).value).toBe("-2.00");
    expect(outwardRadio(root)?.getAttribute("aria-checked")).toBe("true");
    expect(root.querySelector("[data-testid=edge-plate-overhang]")).toBeNull();
    // The plain fillet keeps its positive size and its warning.
    const plain = mount("fillet", false);
    expect(sizeField(plain).value).toBe("2.00");
    expect(outwardRadio(plain)?.getAttribute("aria-checked")).toBe("false");
    expect(plain.querySelector("[data-testid=edge-plate-overhang]")).not.toBeNull();
  });

  it("switches it on when a negative size is typed, and off again for a positive one", () => {
    const onAmountChange = vi.fn();
    const onOutwardChange = vi.fn();
    const field = sizeField(mount("chamfer", false, { onAmountChange, onOutwardChange }));
    const type = (text: string) => {
      act(() => field.focus());
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => field.blur());
    };
    type("-3");
    expect(onOutwardChange).toHaveBeenLastCalledWith(true);
    expect(onAmountChange).toHaveBeenLastCalledWith(3);
    onOutwardChange.mockClear();
    const outwardField = sizeField(mount("chamfer", true, { onAmountChange, onOutwardChange }));
    act(() => outwardField.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(outwardField, "1.5");
      outwardField.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => outwardField.blur());
    expect(onOutwardChange).toHaveBeenLastCalledWith(false);
    expect(onAmountChange).toHaveBeenLastCalledWith(1.5);
  });

  it("shows the chamfer's angle for outward chamfers, hides it for outward fillets, and offers no negative size where it has no meaning", () => {
    const outwardChamfer = mount("chamfer", true);
    expect([...outwardChamfer.querySelectorAll(".range-property-name")].map((name) => name.textContent)).toContain("Angle");
    const outwardFillet = mount("fillet", true);
    expect([...outwardFillet.querySelectorAll(".range-property-name")].map((name) => name.textContent)).not.toContain("Angle");
    // A chamfillet, a scooped fillet and a variable radius have no outward form: the field stays positive.
    for (const [kind, extra] of [["chamfillet", {}], ["fillet", { concave: true }], ["fillet", { endAmount: 3, onEndAmountChange: () => {} }]] as const) {
      const root = mount(kind, true, {}, extra);
      expect(outwardBox(root)).toBeNull();
      if (kind === "fillet") expect(outwardRadio(root)?.getAttribute("aria-checked")).toBe("false");
      expect(sizeField(root).value).toBe("2.00");
    }
  });
});

describe("an outward fillet or chamfer outside the panel", () => {
  beforeEach(async () => {
    await setLanguage("en", false);
  });

  it("is named with its negative size in the history", () => {
    expect(edgeHistoryLabel({ kind: "fillet", amount: 2, outward: true, edgeCount: 4 })).toBe("Fillet (-2 mm, 4 edges)");
    expect(edgeHistoryLabel({ kind: "chamfer", amount: 1.5, outward: true, edgeCount: 1 })).toBe("Chamfer (-1.5 mm, 1 edge)");
    expect(edgeHistoryLabel({ kind: "fillet", amount: 2, edgeCount: 4 })).toBe("Fillet (2 mm, 4 edges)");
  });

  it("comes back with Edit and Apply, and a crashed preview of it is not mistaken for the plain one", () => {
    const preset = { kind: "fillet" as const, amount: 2, chamferAngle: 45, outward: true, edgeIds: [1, 2] };
    expect(cadModifierPresetValues(preset, "fillet", new Set([1, 2])).values?.outward).toBe(true);
    const session = { kind: "fillet", selectedEdgeIds: [1], amount: 2, quality: "standard", chamferAngle: 45 };
    expect(cadModifierPreviewKey({ ...session, outward: true })).not.toBe(cadModifierPreviewKey(session));
  });

  it("says in plain words why it could not be built", () => {
    expect(cadModifierUserErrorMessage(OUTWARD_EDGE_FLAT_FACE_MESSAGE)).toContain("needs a flat face beside each picked edge");
    expect(cadModifierUserErrorMessage(OUTWARD_EDGE_FAILED_MESSAGE)).toContain("cannot be run out at this size");
    expect(localizedError(OUTWARD_EDGE_FAILED_MESSAGE)).toContain("cannot be run out at this size");
    // A size too large for the wall offers the search for the largest one that fits; a missing flat face does not.
    expect(cadModifierSizeRefusal(OUTWARD_EDGE_FAILED_MESSAGE)).toBe(true);
    expect(cadModifierSizeRefusal(OUTWARD_EDGE_FLAT_FACE_MESSAGE)).toBe(false);
  });

  it("keeps legacy outward chamfers at 45 degrees while newly applied ones use their chamferAngle (Discussion #3214)", () => {
    // Saved before Discussion #3214: carried a non-45 chamferAngle from the panel, but was built at 45°.
    const legacy = { kind: "chamfer" as const, amount: 2, outward: true, chamferAngle: 30 };
    expect(effectiveEdgeChamferAngle(legacy)).toBe(45);
    // Asking MCP to keep the same size without a new angle sees it as unchanged (still 45°).
    expect(mcpEdgeTreatmentUnchanged(legacy, { amount: -2 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged(legacy, { amount: -2, chamferAngle: 45 })).toBe(true);
    // Explicitly asking for 30° on a legacy 45° outward chamfer triggers a rebuild!
    expect(mcpEdgeTreatmentUnchanged(legacy, { chamferAngle: 30 })).toBe(false);

    // Newly applied or edited outward chamfer carries outwardAngle: true and uses its chamferAngle.
    const modern = { kind: "chamfer" as const, amount: 2, outward: true, chamferAngle: 30, outwardAngle: true as const };
    expect(effectiveEdgeChamferAngle(modern)).toBe(30);
    expect(mcpEdgeTreatmentUnchanged(modern, { amount: -2 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged(modern, { chamferAngle: 30 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged(modern, { chamferAngle: 60 })).toBe(false);

    // Inward chamfers always use their chamferAngle regardless of outwardAngle.
    expect(effectiveEdgeChamferAngle({ kind: "chamfer", chamferAngle: 60 })).toBe(60);
  });
});
