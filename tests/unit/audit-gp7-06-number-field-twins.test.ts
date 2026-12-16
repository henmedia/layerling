// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { SketchShapeNumberField } from "@/components/workplane/SecondaryToolbar";
import { MAGNET_POCKET_DEFAULTS } from "@/lib/magnetPocket";
import { normalizePrinterPlay } from "@/lib/printerPlay";
import { CUSTOM_THREAD_INSERT, threadInsertSpec } from "@/lib/threadInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp7-06: twin number fields use parseMeasurementInput consistently", () => {
  it("normalizePrinterPlay accepts Arabic, Persian, full-width digits and formulas", () => {
    expect(normalizePrinterPlay("٠٫٢")).toBe(0.2);
    expect(normalizePrinterPlay("۰٫۱۵")).toBe(0.15);
    expect(normalizePrinterPlay("０．２５")).toBe(0.25);
    expect(normalizePrinterPlay("0.1 + 0.05")).toBe(0.15);
    expect(normalizePrinterPlay("")).toBeNull();
    expect(normalizePrinterPlay("-0.1")).toBeNull();
  });

  it("threadInsertSpec accepts Arabic/full-width digits and formulas for custom insert", () => {
    const ar = threadInsertSpec(CUSTOM_THREAD_INSERT, "٤٫٦", "٥٫٧");
    expect(ar?.d3).toBeCloseTo(4.6, 6);
    expect(ar?.L).toBeCloseTo(5.7, 6);

    const fw = threadInsertSpec(CUSTOM_THREAD_INSERT, "４．６", "３＋２．７");
    expect(fw?.d3).toBeCloseTo(4.6, 6);
    expect(fw?.L).toBeCloseTo(5.7, 6);
  });

  it("MagnetPocketPanel diameter/height/gap accept full-width digits and formulas", () => {
    const onSpec = vi.fn();
    const host = mount(
      createElement(MagnetPocketPanel, {
        targetName: "Box",
        spec: MAGNET_POCKET_DEFAULTS,
        both: false,
        partner: { state: "none" },
        partnerResult: null,
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: null,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        corner: "bl",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onSpec,
        onBoth: () => {},
        onCoordinates: () => {},
        onCorner: () => {},
        onAllCorners: () => {},
        onCenter: () => {},
        onRepick: () => {},
        onApply: () => {},
        onCancel: () => {},
      }),
    );

    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]'));
    expect(inputs.length).toBeGreaterThanOrEqual(3);
    // First decimal input is diameter
    act(() => inputs[0].focus());
    setInput(inputs[0], "８");
    expect(onSpec).toHaveBeenLastCalledWith(expect.objectContaining({ diameter: 8 }));

    setInput(inputs[0], "4*2.5");
    expect(onSpec).toHaveBeenLastCalledWith(expect.objectContaining({ diameter: 10 }));
  });

  it("SketchShapeNumberField accepts Arabic/full-width digits and formulas on commit", () => {
    const onChange = vi.fn();
    const host = mount(
      createElement(SketchShapeNumberField, {
        label: "Sides",
        value: 6,
        min: 3,
        max: 64,
        normalize: (v) => {
          const n = Math.round(Number(v));
          return Number.isFinite(n) ? Math.min(64, Math.max(3, n)) : 6;
        },
        onChange,
      }),
    );
    const input = host.querySelector<HTMLInputElement>("input")!;
    act(() => input.focus());
    setInput(input, "٨");
    act(() => input.blur());
    expect(onChange).toHaveBeenLastCalledWith(8);

    act(() => input.focus());
    setInput(input, "４＋８");
    act(() => input.blur());
    expect(onChange).toHaveBeenLastCalledWith(12);
  });
});
