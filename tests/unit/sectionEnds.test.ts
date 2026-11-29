import { describe, expect, it } from "vitest";
import { getSectionBounds, getSectionExtent, SECTION_EDGE_INSET, sectionOffsetAtEnd } from "@/lib/sectionView";
import type { WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "b", name: "Box", kind: "box", x: 0, z: 0, elevation: 0, width: 20, height: 10, depth: 30, rotation: 0, color: "#f00", ...overrides };
}

// The Top and Bottom buttons of the section view (Discussion #2123): the cut just inside one end of the selection.
describe("section view: Top and Bottom", () => {
  it("puts the cut just under the top and just over the bottom of a shade", () => {
    const shade = box({ elevation: 0.24, height: 123 });
    expect(sectionOffsetAtEnd([shade], "y", "high")).toBeCloseTo(123.24 - SECTION_EDGE_INSET, 6);
    expect(sectionOffsetAtEnd([shade], "y", "low")).toBeCloseTo(0.24 + SECTION_EDGE_INSET, 6);
  });

  it("reaches over all the shapes given, and leaves out hidden ones", () => {
    const shapes = [box({ id: "a", height: 10 }), box({ id: "b", elevation: 20, height: 5 }), box({ id: "c", elevation: 100, height: 5, hidden: true })];
    expect(sectionOffsetAtEnd(shapes, "y", "high")).toBeCloseTo(25 - SECTION_EDGE_INSET, 6);
  });

  it("goes by the number in the field: for Y the higher number is the lower offset", () => {
    const part = box({ z: 5, depth: 30 });
    // Y shows the offset turned round, so its high end is the offset's low end.
    expect(sectionOffsetAtEnd([part], "z", "high")).toBeCloseTo(-10 + SECTION_EDGE_INSET, 6);
    expect(sectionOffsetAtEnd([part], "z", "low")).toBeCloseTo(20 - SECTION_EDGE_INSET, 6);
    expect(sectionOffsetAtEnd([part], "x", "high")).toBeCloseTo(10 - SECTION_EDGE_INSET, 6);
  });

  it("follows a turned part", () => {
    const tipped = box({ width: 40, height: 2, depth: 2, rotationZ: 90 } as Partial<WorkplaneShape>);
    const extent = getSectionExtent([tipped], "y")!;
    expect(extent.max - extent.min).toBeGreaterThan(30);
  });

  it("cuts a body thinner than the inset through its middle, and gives nothing without shapes", () => {
    expect(sectionOffsetAtEnd([box({ height: 0.004 })], "y", "high")).toBeCloseTo(0.002, 6);
    expect(sectionOffsetAtEnd([], "y", "high")).toBeNull();
  });

  it("keeps the slider's range as it was", () => {
    const bounds = getSectionBounds([box()], "y");
    expect(bounds).toEqual({ min: -1, max: 11, center: 5, step: 0.5 });
  });
});
