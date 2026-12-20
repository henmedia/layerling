import { describe, expect, it } from "vitest";
import { colorWithoutName } from "@/lib/cssColorNames";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { sectionSvgDocument } from "@/lib/sectionSvg";
import { toSvgProjection } from "@/lib/svgExport";

describe("colours given by name", () => {
  it("become numbers, anything else stays", () => {
    expect(colorWithoutName(" Red ")).toBe("#ff0000");
    expect(colorWithoutName("navy")).toBe("#000080");
    for (const other of ["#d41721", "rgb(1, 2, 3)", "constructor", "url(#x)", ""]) expect(colorWithoutName(other)).toBe(other);
  });

  it("reach the section and the outline as SVG, and nothing unsafe does", () => {
    const square = [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }, { u: 0, v: 10 }];
    const section = (color: string) => sectionSvgDocument([{ name: "A", color, loops: [{ points: square, closed: true }] }] as never, "y", 0, "T")!.svg;
    expect(section("red")).toContain('stroke="#ff0000"');
    expect(section('red" onload="x')).toContain('stroke="#0098c7"');
    const outline = toSvgProjection([{ name: "A", color: "red", polygons: [[[0, 0], [10, 0], [10, 10]]] }]);
    expect(JSON.stringify(outline)).toContain("#ff0000");
  });

  it("come through the MCP bridge as numbers", () => {
    expect(mcpShapeParams("update_object", { id: "a", color: "red" })).toEqual({ id: "a", color: "#ff0000" });
    const hex = { id: "a", color: "#d41721" };
    expect(mcpShapeParams("update_object", hex)).toBe(hex);
  });
});
