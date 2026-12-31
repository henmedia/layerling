// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdgeModifierPanel } from "@/components/workplane/EdgeModifierPanel";
import { cadModifierPresetValues, cadModifierPreviewKey, cadModifierSizeRefusal, cadModifierUserErrorMessage, cadPreviewSettings } from "@/lib/cadModifierRuntime";
import { stretchAlong, unevenFilletAxis } from "@/lib/cadUnevenFillet";
import { UNEVEN_FILLET_FAILED_MESSAGE, UNEVEN_FILLET_FLAT_FACE_MESSAGE } from "@/lib/cadUnevenFilletMessages";
import { edgeHistoryLabel } from "@/lib/edgeHistoryLabel";
import { setLanguage } from "@/lib/i18n";
import { mcpEdgeTreatmentUnchanged } from "@/lib/layerlingMcpProtocol";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/* A fillet that reaches further along one face than along the other (Issue #198). */
describe("an uneven fillet in the edge panel", () => {
  let container: HTMLDivElement | null = null;
  beforeEach(async () => {
    await setLanguage("en", false);
  });
  afterEach(() => {
    container?.remove();
    container = null;
  });

  const mount = (extra: Record<string, unknown> = {}) => {
    const noop = () => {};
    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(createElement(EdgeModifierPanel, {
        kind: "fillet", amount: 2, maxAmount: 10, chamferAngle: 45, quality: "standard", sharpAngle: 25, workspace: DEFAULT_WORKPLANE_WORKSPACE,
        tangentChain: true, onlyVisibleEdges: false, preserveEdgeSize: false, targetName: "Box", groupedCount: 0, appliedFeatureCount: 0,
        reversibleFeatureCount: 0, historyOptions: [], selectedCount: 4, availableCount: 12, busy: false, prepared: true, error: null,
        onOutwardChange: noop, onConcaveChange: noop, onEndAmountChange: noop, onSideAmountChange: noop, onSwapSizes: noop,
        onAmountChange: noop, onChamferAngleChange: noop, onQualityChange: noop, onSharpAngleChange: noop, onTangentChainChange: noop,
        onOnlyVisibleEdgesChange: noop, onPreserveEdgeSizeChange: noop, onSelectAll: noop, onClear: noop, onRemoveFeature: noop,
        onApply: noop, onCancel: noop,
        ...extra,
      }));
    });
    return container;
  };
  const shapeRadios = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('[role="radiogroup"][aria-label="Shape"] [role="radio"]')];
  const checkedShape = (root: HTMLElement) => shapeRadios(root).filter((button) => button.getAttribute("aria-checked") === "true").map((button) => button.textContent);
  const names = (root: HTMLElement) => [...root.querySelectorAll(".range-property-name")].map((name) => name.textContent);

  it("offers a second size with its own name, and swaps the two", () => {
    const onSwapSizes = vi.fn();
    const root = mount({ sideAmount: 6, onSwapSizes });
    expect(names(root)).toEqual(expect.arrayContaining(["Along the flat face", "Along the other faces"]));
    const fields = [...root.querySelectorAll<HTMLInputElement>(".edge-modifier-slider input[type=text]")].map((field) => field.value);
    expect(fields.slice(0, 2)).toEqual(["2.00", "6.00"]);
    act(() => [...root.querySelectorAll("button")].find((button) => button.textContent === "Swap sizes")!.click());
    expect(onSwapSizes).toHaveBeenCalledOnce();
    // Only Uneven is active in the shape radio group.
    expect(checkedShape(root)).toEqual(["Uneven"]);
  });

  it("is chosen from the shape radio group, and not offered for chamfer", () => {
    const onSideAmountChange = vi.fn();
    const root = mount({ onSideAmountChange });
    expect(names(root)).toContain("Radius");
    act(() => shapeRadios(root).find((button) => button.textContent === "Uneven")!.click());
    expect(onSideAmountChange).toHaveBeenLastCalledWith(Number.NaN);
    // In other fillet shapes, Uneven stays visible as an unchecked choice; Chamfer has no shape radio group.
    for (const extra of [{ concave: true }, { outward: true }, { endAmount: 4 }]) {
      const other = mount(extra);
      expect(shapeRadios(other).find((button) => button.textContent === "Uneven")?.getAttribute("aria-checked")).toBe("false");
    }
    expect(shapeRadios(mount({ kind: "chamfer" }))).toEqual([]);
  });
});

describe("an uneven fillet outside the panel", () => {
  beforeEach(async () => {
    await setLanguage("en", false);
  });

  it("is named with both sizes, comes back with Edit and is asked for with both", () => {
    expect(edgeHistoryLabel({ kind: "fillet", amount: 2, sideAmount: 6, edgeCount: 4 })).toBe("Fillet (2 × 6 mm, 4 edges)");
    const preset = { kind: "fillet" as const, amount: 2, chamferAngle: 45, sideAmount: 6, edgeIds: [1] };
    expect(cadModifierPresetValues(preset, "fillet", new Set([1])).values?.sideAmount).toBe(6);
    const session = { kind: "fillet", selectedEdgeIds: [1], amount: 2, quality: "standard", chamferAngle: 45 };
    expect(cadModifierPreviewKey({ ...session, sideAmount: 6 })).not.toBe(cadModifierPreviewKey(session));
    expect(cadPreviewSettings({ ...session, sideAmount: 6 })).toMatchObject({ amount: 2, sideAmount: 6 });
    expect(cadPreviewSettings({ ...session, kind: "chamfer", sideAmount: 6 })).not.toHaveProperty("sideAmount");
  });

  it("is only unchanged over MCP with the same second size", () => {
    const feature = { kind: "fillet", amount: 2, sideAmount: 6 };
    expect(mcpEdgeTreatmentUnchanged(feature, { amount: 2 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged(feature, { sideAmount: 5 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged(feature, { sideAmount: 0 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2 }, { sideAmount: 0 })).toBe(true);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2 }, { sideAmount: 6 })).toBe(false);
    // Invalid sideAmount combinations must not short-circuit as unchanged.
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2, concave: true }, { sideAmount: 6 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2, outward: true }, { sideAmount: 6 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "chamfer", amount: 2 }, { sideAmount: 6 })).toBe(false);
    expect(mcpEdgeTreatmentUnchanged({ kind: "fillet", amount: 2, sideAmount: 0.001 }, { sideAmount: -3 })).toBe(false);
  });

  it("says in plain words why it could not be built, and offers the size search only where a size helps", () => {
    for (const message of [UNEVEN_FILLET_FLAT_FACE_MESSAGE, UNEVEN_FILLET_FAILED_MESSAGE]) {
      expect(cadModifierUserErrorMessage(message)).toBe(localizedError(message));
      expect(cadModifierUserErrorMessage(message)).not.toBe(message);
    }
    expect(cadModifierSizeRefusal(UNEVEN_FILLET_FAILED_MESSAGE)).toBe(true);
    expect(cadModifierSizeRefusal(UNEVEN_FILLET_FLAT_FACE_MESSAGE)).toBe(false);
  });

  it("measures on the level face where the edges have one, and stretches square to it only", () => {
    const x = { x: 1, y: 0, z: 0 }, y = { x: 0, y: 1, z: 0 }, z = { x: 0, y: 0, z: 1 }, middle = { x: 0, y: 0, z: 0 };
    const topEdge = { middle, normals: [y, z], along: x }, upright = { middle, normals: [x, z], along: y };
    expect(unevenFilletAxis([topEdge])).toEqual(y);
    // The face all of them lie on comes before a more level one that only some have: a front face's top and upright edge.
    expect(unevenFilletAxis([topEdge, upright])).toEqual(z);
    // Two upright edges of the front: the front, not the two sides that are only parallel.
    const left = { middle: { x: -5, y: 0, z: 0 }, normals: [{ x: -1, y: 0, z: 0 }, z], along: y };
    const right = { middle: { x: 5, y: 0, z: 0 }, normals: [x, z], along: y };
    expect(unevenFilletAxis([left, right])).toEqual(z);
    // With an edge that has no such face, as an upright one at the back, the level face is left.
    const back = { middle: { x: 0, y: 0, z: -9 }, normals: [x, { x: 0, y: 0, z: -1 }], along: y };
    const topSide = { middle: { x: 5, y: 0, z: -4 }, normals: [y, x], along: z };
    expect(unevenFilletAxis([topEdge, topSide, back])).toEqual(y);
    // A curved rim beside nothing flat, and edges that have no direction in common.
    expect(unevenFilletAxis([{ middle, normals: [], along: null }])).toBeNull();
    expect(unevenFilletAxis([{ middle, normals: [y], along: null }, { middle, normals: [x], along: null }])).toBeNull();
    const [a, b, c, tx, d, e, f, ty, g, h, i, tz] = stretchAlong(y, { x: 3, y: 5, z: 7 }, 2);
    const at = (p: { x: number; y: number; z: number }) => [a * p.x + b * p.y + c * p.z + tx, d * p.x + e * p.y + f * p.z + ty, g * p.x + h * p.y + i * p.z + tz];
    expect(at({ x: 3, y: 5, z: 7 })).toEqual([3, 5, 7]);
    expect(at({ x: 1, y: 6, z: 2 })).toEqual([1, 7, 2]);
  });
});
