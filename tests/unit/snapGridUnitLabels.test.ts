// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { SnapGridControl } from "@/components/workplane/ShapeInspector";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { measurementOptionLabel } from "@/lib/measurementUnits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("unit labels beside the snap grid and in the pointer menu (#2768, #2884)", () => {
  it.each([
    ["Metric (Default)", "1:1 (millimeters)", "mm"],
    ["Metric (Default)", "1:10 (centimeters)", "cm"],
    ["Metric (Default)", "1:1000 (meters)", "m"],
    ["Imperial", "1:1 (inches)", "in"],
    ["Imperial", "1:1 (feet)", "ft"],
    ["Bricks", "1:1 (studs)", "stud"],
  ])("shows %s at %s and sends the unit system when clicked", (units, scale, label) => {
    const onUnitsChange = vi.fn();
    const props = { units, scale, onUnitsChange, snap: "Off" as const, onSnapChange: vi.fn() };
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => root.render([
        createElement(SnapGridControl, { ...props, key: "row", snapOpen: false, onSnapOpenChange: vi.fn() }),
        createElement(SnapGridPointerMenu, { ...props, key: "menu", x: 30, y: 40, onClose: vi.fn() }),
      ]));
      for (const container of [".snap-row", ".snap-menu-at-pointer"]) {
        const active = document.querySelectorAll<HTMLButtonElement>(container + ' .snap-units button[aria-pressed="true"]');
        expect(active).toHaveLength(1);
        expect(active[0].textContent).toBe(label);
        expect(active[0].title).toBe(measurementOptionLabel(scale));
        act(() => active[0].click());
        expect(onUnitsChange).toHaveBeenCalledExactlyOnceWith(units);
        onUnitsChange.mockClear();
      }
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
