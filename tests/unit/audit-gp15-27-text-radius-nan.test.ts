import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry, curvedRadius, curvedTextFootprint } from "@/lib/textGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function textShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "audit-text",
    name: "Text",
    kind: "text",
    color: "#ff0000",
    x: 0,
    z: 0,
    size: 40,
    width: 40,
    depth: 20,
    height: 4,
    rotation: 0,
    text: "HI",
    ...overrides,
  });
}

describe("Audit gp15-27: textGeometry non-finite guards", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("falls back to the default radius when textRadius is NaN instead of producing NaN vertices", () => {
    const shape = textShape({ textCurved: true, textRadius: Number.NaN, textSize: 8 });
    expect(curvedRadius(shape)).toBe(30);
    const footprint = curvedTextFootprint(shape);
    expect(Number.isFinite(footprint.width)).toBe(true);
    expect(Number.isFinite(footprint.depth)).toBe(true);
    const geometry = createTextGeometry({ ...shape, ...footprint });
    const pos = geometry.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i += 1) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    geometry.dispose();
  });

  it("preserves curvedRadius for valid finite values and guards non-finite bevel/segments", () => {
    expect(curvedRadius(textShape({ textRadius: 2 }))).toBe(5);
    expect(curvedRadius(textShape({ textRadius: 42 }))).toBe(42);
    expect(curvedRadius(textShape({ textRadius: 900 }))).toBe(900);
    expect(curvedRadius(textShape({ textRadius: 5000 }))).toBe(5000);
    expect(curvedRadius(textShape({ textRadius: 6000 }))).toBe(5000);
    expect(curvedRadius(textShape({ textRadius: undefined }))).toBe(30);

    const shape = textShape({ bevel: Number.NaN, segments: Number.NaN });
    const geometry = createTextGeometry(shape);
    const pos = geometry.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i += 1) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    geometry.dispose();
  });
});
