// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { isKeepShapeZone, offersKeepShapeZone } from "@/lib/keepShapeZone";
import { referenceImageShape } from "@/lib/referenceImage";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Thirty-seventh whole-project check, E2.1: a reference image is a box only by its kind. Its properties offered the box's
 * roundings, taper, slope and narrowing, and the keep-shape zone, none of which its picture takes.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollTo ??= () => {};

const image = referenceImageShape({ dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 200, pixelHeight: 100 }, "Plan", "image");
const box = canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("box")!), id: "box" } as WorkplaneShape);

function properties(shape: WorkplaneShape) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  for (let level = 0; level < 3; level += 1) {
    host.querySelectorAll<HTMLButtonElement>('button.property-card-header[aria-expanded="false"]').forEach((button) => act(() => button.click()));
  }
  const fields = [...host.querySelectorAll<HTMLElement>("[data-property]")].map((field) => field.dataset.property!);
  const cards = [...host.querySelectorAll<HTMLElement>("button.property-card-header")].map((card) => card.textContent!.trim());
  act(() => root.unmount());
  host.remove();
  return { fields, cards };
}

describe("the properties of a reference image", () => {
  it("keep its sides and height, and leave out what only a box takes", () => {
    const { fields, cards } = properties(image);
    expect(fields).toEqual(["length", "width", "height", "positionX", "positionY", "positionZ", "pivotX", "pivotY", "pivotZ", "rotateX", "rotateY", "rotateZ"]);
    expect(cards).toHaveLength(3);
    // A box keeps them all.
    const ofBox = properties(box);
    expect(ofBox.fields).toEqual(expect.arrayContaining([...fields, "cornerFillet", "topBottomFillet", "topLength", "extrudeTwist", "slopeEnd", "narrowEnd"]));
  });

  it("offer no keep-shape zone, and one set before counts no more", () => {
    expect([offersKeepShapeZone(image), offersKeepShapeZone(box)]).toEqual([false, true]);
    expect([isKeepShapeZone({ ...image, keepShapeZone: true }), isKeepShapeZone({ ...box, keepShapeZone: true })]).toEqual([false, true]);
  });
});
