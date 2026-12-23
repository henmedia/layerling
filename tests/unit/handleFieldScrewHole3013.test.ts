// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { linkedFieldsRule } from "@/lib/linkedInspectorFields";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

// A screw hole's head diameter, its slot length and a finishing washer's diameter are framed by the handles that change
// them, though their rows are not called Width or Length (Discussion #3013).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

/** The rows of the panel the handles along width, length and height frame. */
function framed(patch: Partial<WorkplaneShape>) {
  const shape = { id: "hole", kind: "countersink", name: "Hole", color: "#3b82f6", width: 10, depth: 10, height: 12, x: 0, z: 0, elevation: 0, rotation: 0, ...patch } as WorkplaneShape;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const onUpdate = vi.fn();
  act(() => root!.render(
    createElement(ShapeInspector, {
      shape,
      snap: 1,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate,
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
    }),
  ));
  const rows = (["width", "length", "height"] as const).map((field) =>
    [...document.querySelectorAll(linkedFieldsRule([field]).replace(/\s*\{[^}]*\}\s*$/, ""))].map((row) => row.getAttribute("data-property")).join(" "));
  act(() => root!.unmount());
  root = null;
  host.remove();
  return rows;
}

describe("the rows of a screw hole follow its handles (Discussion #3013)", () => {
  for (const kind of ["countersink", "counterbore", "doubleCountersink"] as const) {
    it(`${kind}: the head from every side, the slot from its ends`, () => {
      expect(framed({ kind })).toEqual(["width", "width", "height"]);
      expect(framed({ kind, screwHoleSlot: true, width: 20 })).toEqual(["screwHoleSlotLength", "width", "height"]);
      expect(framed({ kind, screwHoleSlot: true, depth: 20 })).toEqual(["width", "screwHoleSlotLength", "height"]);
      // Turned by 90° about the upright the slot runs the other way.
      expect(framed({ kind, screwHoleSlot: true, width: 20, rotation: 90 })).toEqual(["width", "screwHoleSlotLength", "height"]);
      // Lying, the head stands upright and across.
      expect(framed({ kind, rotationX: 90 })).toEqual(["width", "height", "width"]);
    });
  }

  it("finishing washer: the diameter from every side", () => {
    expect(framed({ kind: "finishingWasher", width: 20, depth: 20, height: 5 })).toEqual(["width", "width", "height"]);
  });
});
