import { describe, expect, it } from "vitest";
import { isCompleteBrepText } from "@/lib/cadBrepSafety";

describe("audit gp9-06: isCompleteBrepText guards OCCT fromBREP against truncated/NUL OOM", () => {
  const sampleValid = [
    "DBRep_DrawableShape",
    "",
    "CASCADE Topology V1, (c) Matra-Datavision",
    "Locations 0",
    "Curve2ds 0",
    "Curves 0",
    "Polygon3D 0",
    "PolygonOnTriangulations 0",
    "Surfaces 0",
    "Triangulations 0",
    "",
    "TShapes 2",
    "Ve",
    "1e-07",
    "0 0 0",
    "0 0",
    "",
    "0101101",
    "*",
    "So",
    "",
    "1100000",
    "+2 0 *",
    "",
    "+1 0 ",
  ].join("\n");

  it("accepts complete valid BREP text (LF and CRLF, including empty TShapes 0)", () => {
    expect(isCompleteBrepText(sampleValid)).toBe(true);
    expect(isCompleteBrepText(sampleValid.replace(/\n/g, "\r\n"))).toBe(true);
    expect(isCompleteBrepText("DBRep_DrawableShape\nTShapes 0\n")).toBe(true);
  });

  it("rejects truncated TShapes, NUL bytes, missing TShapes header, or inflated counts", () => {
    expect(isCompleteBrepText("")).toBe(false);
    expect(isCompleteBrepText("not a brep")).toBe(false);
    expect(isCompleteBrepText(sampleValid.slice(0, sampleValid.lastIndexOf("*")))).toBe(false);
    expect(isCompleteBrepText(sampleValid.replace("*", "\0*"))).toBe(false);
    expect(isCompleteBrepText(sampleValid.replace("TShapes 2", "TShapes 999999"))).toBe(false);
  });
});
