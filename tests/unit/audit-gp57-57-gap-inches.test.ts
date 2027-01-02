// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GAP_PROPERTY_IDS, propertyUsesLengthUnit, RangeProperty } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const FRACTIONS: WorkplaneWorkspaceSettings = { ...MM, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const DECIMAL: WorkplaneWorkspaceSettings = { ...FRACTIONS, inchFormat: "decimal" };

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function shownValue(id: string, value: number, step: number, workspace: WorkplaneWorkspaceSettings) {
  act(() => {
    root.render(
      createElement(RangeProperty, {
        id,
        label: id,
        value,
        min: 0,
        max: 2,
        step,
        workspace,
        onChange: () => {},
      } as unknown as ComponentProps<typeof RangeProperty>),
    );
  });
  return host.querySelector<HTMLInputElement>("input[type=text]")!.value;
}

describe("audit gp57-57: uChannelLidPlay (#3353) and screwHoleBridge (#3327) format as narrow gaps in inches", () => {
  it.each([
    ["uChannelLidPlay", 0.01],
    ["screwHoleBridge", 0.05],
  ] as const)("%s is listed in GAP_PROPERTY_IDS and tells 0.15, 0.2 and 0.3 mm apart in inches", (id, step) => {
    expect(propertyUsesLengthUnit(id)).toBe(true);
    expect(GAP_PROPERTY_IDS.has(id)).toBe(true);
    for (const workspace of [FRACTIONS, DECIMAL]) {
      expect([0.15, 0.2, 0.3].map((v) => shownValue(id, v, step, workspace))).toEqual(["0.0059", "0.0079", "0.0118"]);
    }
    expect(shownValue(id, 0.2, step, MM)).toBe("0.20");
  });
});
