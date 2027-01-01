// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { CompactMeasureField, GAP_PROPERTY_IDS, propertyUsesLengthUnit, RangeProperty } from "@/components/workplane/ShapeInspector";
import { formatGapWithUnit, parseLengthInput } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const FRACTIONS: WorkplaneWorkspaceSettings = { ...MM, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const DECIMAL: WorkplaneWorkspaceSettings = { ...FRACTIONS, inchFormat: "decimal" };

let host: HTMLDivElement;
let root: Root;
let values: number[] = [];
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  values = [];
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const onChange = (value: number) => { values.push(value); };
const kinds = {
  window: (value: number, workspace: WorkplaneWorkspaceSettings) => createElement(EdgeModifierSlider, { label: "Play", picture: "clearance", value, min: 0, max: 1, step: 0.05, length: true, workspace, onChange }),
  property: (value: number, workspace: WorkplaneWorkspaceSettings) => createElement(RangeProperty, { id: "wheelPlay", label: "Play", value, min: 0, max: 1, step: 0.05, workspace, onChange } as unknown as ComponentProps<typeof RangeProperty>),
  card: (value: number, workspace: WorkplaneWorkspaceSettings) => createElement(CompactMeasureField, { label: "Play", value, min: 0, max: 1, narrow: true, workspace, onChange }),
};
const shows = (kind: keyof typeof kinds, value: number, workspace: WorkplaneWorkspaceSettings) => {
  act(() => root.render(kinds[kind](value, workspace)));
  return host.querySelector<HTMLInputElement>("input[type=text]")!;
};

describe("plays and narrow gaps in inches", () => {
  it.each(["window", "property", "card"] as const)("tells 0.15, 0.2, 0.3 and 0.35 mm apart in the field (%s)", (kind) => {
    for (const workspace of [DECIMAL, FRACTIONS]) {
      expect([0.15, 0.2, 0.3, 0.35].map((value) => shows(kind, value, workspace).value)).toEqual(["0.0059", "0.0079", "0.0118", "0.0138"]);
    }
  });

  it("keeps a fraction where the gap is one", () => {
    expect(shows("property", 25.4 / 64, FRACTIONS).value).toBe("1/64");
    expect(shows("property", 25.4 / 64, DECIMAL).value).toBe("0.0156");
  });

  it("leaves millimetres and other lengths as they were", () => {
    expect([shows("window", 0.2, MM).value, shows("property", 0.2, MM).value, shows("card", 0.2, MM).value]).toEqual(["0.20", "0.20", "0.20"]);
    act(() => root.render(createElement(EdgeModifierSlider, { label: "Width", value: 5, min: 0, max: 100, step: 0.1, length: true, workspace: DECIMAL, onChange })));
    expect(host.querySelector<HTMLInputElement>("input[type=text]")!.value).toBe("0.20");
  });

  it.each(["window", "property", "card"] as const)("keeps the exact value when the field is only entered and left (%s)", (kind) => {
    for (const workspace of [DECIMAL, FRACTIONS]) {
      const input = shows(kind, 0.2, workspace);
      act(() => input.focus());
      expect(input.value).toBe("0.0079");
      act(() => input.blur());
    }
    expect(values).toEqual([]);
  });

  it("says a gap in a sentence as finely, and in millimetres as before", () => {
    expect(formatGapWithUnit(0.2, DECIMAL)).toBe("0.0079 in");
    expect(formatGapWithUnit(0.2, FRACTIONS)).toBe("0.0079 in");
    expect(formatGapWithUnit(0.2, MM)).toBe("0.2 mm");
    expect(parseLengthInput(formatGapWithUnit(0.0005, DECIMAL), DECIMAL)).toBeGreaterThan(0);
  });

  it("names only lengths as gaps, each of them a row of the properties", () => {
    const source = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8").replace(/^(?:export )?const [A-Z_]+: ReadonlySet<string> = .*$/gm, "");
    for (const id of GAP_PROPERTY_IDS) {
      expect(propertyUsesLengthUnit(id), id).toBe(true);
      const own = id.split(".").at(-1)!;
      expect(source.includes(`"${own}"`) || source.includes(`id: "${id}"`), id).toBe(true);
    }
  });
});
