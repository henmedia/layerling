// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { SnapGridControl } from "@/components/workplane/ShapeInspector";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { hasBrickShape, shouldShowStudUnit } from "@/components/workplane/UnitsSwitch";
import { measurementOptionLabel } from "@/lib/measurementUnits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("unit labels beside the snap grid and in the pointer menu (#2768, #2884)", () => {
  it.each([
    ["Metric (Default)", "1:1 (millimeters)", "mm"],
    ["Metric (Default)", "1:10 (centimeters)", "cm"],
    ["Metric (Default)", "1:1000 (meters)", "m"],
    ["Imperial", "1:1 (inches)", "in"],
    ["Imperial", "1:1 (feet)", "ft"],
    ["Bricks", "1:1 (studs)", ""],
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
        expect(active[0].textContent).toBe(label); // building bricks show a small brick, no word
        expect(Boolean(active[0].querySelector("svg"))).toBe(units === "Bricks");
        expect(active[0].title).toBe(units === "Bricks" ? "Building bricks: measures in studs (1 stud = 8 mm)" : measurementOptionLabel(scale));
        act(() => active[0].click());
        expect(onUnitsChange).toHaveBeenCalledExactlyOnceWith(units);
        onUnitsChange.mockClear();
      }
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("offers the stud button only when Bricks units are active or a building brick is in the design or selection (#2902)", () => {
    expect(hasBrickShape([])).toBe(false);
    expect(hasBrickShape([{ kind: "box" }, { kind: "cylinder" }])).toBe(false);
    expect(hasBrickShape([{ kind: "brick" }])).toBe(true);
    expect(hasBrickShape([{ kind: "group", groupedShapes: [{ kind: "box" }, { kind: "brick" }] }])).toBe(true);

    expect(shouldShowStudUnit("Metric (Default)", [{ kind: "box" }])).toBe(false);
    expect(shouldShowStudUnit("Imperial", [{ kind: "box" }])).toBe(false);
    // Never traps the user in stud units even if the design has no bricks.
    expect(shouldShowStudUnit("Bricks", [])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [{ kind: "brick" }])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [{ kind: "box" }], [{ kind: "brick" }])).toBe(true);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const labels = (container: string) =>
      [...document.querySelectorAll<HTMLButtonElement>(`${container} .snap-units button`)].map((button) => button.textContent || button.getAttribute("aria-label"));
    try {
      // Without bricks and in Metric: only mm | in.
      act(() => root.render([
        createElement(SnapGridControl, { key: "row", units: "Metric (Default)", scale: "1:1 (millimeters)", onUnitsChange: vi.fn(), snap: "Off", snapOpen: false, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() }),
        createElement(SnapGridPointerMenu, { key: "menu", units: "Metric (Default)", scale: "1:1 (millimeters)", onUnitsChange: vi.fn(), snap: "Off", x: 30, y: 40, onSnapChange: vi.fn(), onClose: vi.fn() }),
      ]));
      expect(labels(".snap-row")).toEqual(["mm", "in"]);
      expect(labels(".snap-menu-at-pointer")).toEqual(["mm", "in"]);

      // With showStuds (e.g. brick in design): mm | in | stud.
      act(() => root.render([
        createElement(SnapGridControl, { key: "row", units: "Metric (Default)", scale: "1:1 (millimeters)", showStuds: true, onUnitsChange: vi.fn(), snap: "Off", snapOpen: false, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() }),
        createElement(SnapGridPointerMenu, { key: "menu", units: "Metric (Default)", scale: "1:1 (millimeters)", showStuds: true, onUnitsChange: vi.fn(), snap: "Off", x: 30, y: 40, onSnapChange: vi.fn(), onClose: vi.fn() }),
      ]));
      expect(labels(".snap-row")).toEqual(["mm", "in", "Building bricks: measures in studs (1 stud = 8 mm)"]);
      expect(labels(".snap-menu-at-pointer")).toEqual(["mm", "in", "Building bricks: measures in studs (1 stud = 8 mm)"]);

      // In Bricks units with showStuds=false: stud stays visible so the user can always see it and switch away.
      act(() => root.render([
        createElement(SnapGridControl, { key: "row", units: "Bricks", scale: "1:1 (studs)", showStuds: false, onUnitsChange: vi.fn(), snap: "Off", snapOpen: false, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() }),
        createElement(SnapGridPointerMenu, { key: "menu", units: "Bricks", scale: "1:1 (studs)", showStuds: false, onUnitsChange: vi.fn(), snap: "Off", x: 30, y: 40, onSnapChange: vi.fn(), onClose: vi.fn() }),
      ]));
      expect(labels(".snap-row")).toEqual(["mm", "in", "Building bricks: measures in studs (1 stud = 8 mm)"]);
      expect(labels(".snap-menu-at-pointer")).toEqual(["mm", "in", "Building bricks: measures in studs (1 stud = 8 mm)"]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
