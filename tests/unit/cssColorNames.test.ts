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

  it("that are no colour are refused by the MCP bridge, short ones written out (audit gp34-77)", () => {
    for (const color of ["glue", "rgb(1, 2, 3)", "#12", "reddish"]) {
      expect(() => mcpShapeParams("update_object", { id: "a", color })).toThrow(`color must be a colour as #rrggbb or its English name, not "${color}"`);
    }
    expect(mcpShapeParams("create_shape", { color: "#ABC" })).toEqual({ color: "#aabbcc" });
    expect(mcpShapeParams("import_file", { color: "d41721" })).toEqual({ color: "#d41721" });
    // Each command has its own answer to an empty one; left out and null stay as they are.
    for (const params of [{ color: "" }, { color: undefined }, { id: "a" }]) expect(mcpShapeParams("sweep_sketch", params)).toBe(params);
  });
});
