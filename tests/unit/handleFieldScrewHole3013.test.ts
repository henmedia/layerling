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
let texts: string[] = [];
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
    [...document.querySelectorAll(linkedFieldsRule([field]).replace(/\s*\{[^}]*\}\s*$/, ""))].map((row) => {
      texts.push(`${row.textContent!.match(/Length|Width|Height/)?.[0]} ${Number(row.querySelector<HTMLInputElement>('input[type="text"]')!.value)}`);
      return row.getAttribute("data-property");
    }).join(" "));
  act(() => root!.unmount());
  root = null;
  host.remove();
  return rows;
}

/** The name and number of the framed rows, for a body whose rows are named another way than its own measures. */
function framedText(patch: Partial<WorkplaneShape>) {
  texts = [];
  framed(patch);
  return texts;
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

  it("flat spring: its length lies along X, and turned the names follow the direction", () => {
    const spring = { kind: "spring", springForm: "flat", width: 60, depth: 16, height: 4 } as const;
    // By the direction of the handles: along X, along Y, up.
    expect(framedText(spring)).toEqual(["Length 60", "Width 16", "Height 4"]);
    expect(framedText({ ...spring, rotation: 90 })).toEqual(["Width 16", "Length 60", "Height 4"]);
    expect(framedText({ ...spring, rotationX: 90 })).toEqual(["Width 60", "Length 4", "Height 16"]);
  });
});
