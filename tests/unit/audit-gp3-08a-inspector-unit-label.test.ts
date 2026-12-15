// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GroupHolesCard } from "@/components/workplane/ShapeInspector";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
  vi.restoreAllMocks();
});

function makeCircleHolesGroup(): WorkplaneShape {
  const hole = (id: string, x: number, z: number): WorkplaneShape => ({
    id,
    kind: "cylinder",
    name: id,
    x,
    z,
    elevation: 0,
    size: 5,
    width: 5,
    depth: 5,
    height: 10,
    color: "#3b82f6",
    rotation: 0,
    hole: true,
  });
  return {
    id: "group-flange",
    kind: "box",
    name: "Flange",
    x: 0,
    z: 0,
    elevation: 0,
    size: 60,
    width: 60,
    depth: 60,
    height: 10,
    color: "#3b82f6",
    rotation: 0,
    groupedShapes: [
      { id: "plate", kind: "cylinder", name: "Plate", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 60, height: 10, color: "#3b82f6", rotation: 0 },
      hole("h1", 20, 0),
      hole("h2", -20, 0),
      hole("h3", 0, 20),
      hole("h4", 0, -20),
    ],
  };
}

describe("Audit gp3-08a: GroupHolesCard uses workspace unit label rather than global lengthUnit", () => {
  it("shows cm unit label matching workspace even when global lengthUnit is still mm", () => {
    setLengthUnit({ units: "Metric (Default)", scale: "1:1 (millimeters)" });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const cmWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)" };
    act(() => {
      root!.render(createElement(GroupHolesCard, {
        shape: makeCircleHolesGroup(),
        workspace: cmWorkspace,
        disabled: false,
        onChange: vi.fn(),
      }));
    });

    const hints = [...host.querySelectorAll(".property-hint")].map((el) => el.textContent ?? "");
    expect(hints.some((text) => text.includes("0.5") && text.includes("cm"))).toBe(true);
    expect(hints.some((text) => text.includes("0.5") && text.includes("mm"))).toBe(false);
  });
});
