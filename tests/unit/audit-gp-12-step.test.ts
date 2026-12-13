import { describe, expect, it } from "vitest";
import { stepBodyColors } from "@/lib/stepColors";
import { stepColorForKernel } from "@/lib/stepExport";

describe("audit gp-12: STEP colors, escapes, formatting, and export color normalization", () => {
  it("decodes ISO 10303-21 escapes (\\X2\\, \\X\\, \\S\\, \\\\) in PRODUCT names", () => {
    const step = [
      "ISO-10303-21;",
      "DATA;",
      "#1=PRODUCT('Geh\\X2\\00E4\\X0\\use','Deckel \\X\\D8 10','',(#2));",
      "#3=PRODUCT_DEFINITION_FORMATION('','',#1);",
      "#4=PRODUCT_DEFINITION('','',#3,#5);",
      "#6=PRODUCT_DEFINITION_SHAPE('','',#4);",
      "#7=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#8),#9);",
      "#10=SHAPE_DEFINITION_REPRESENTATION(#6,#7);",
      "#8=MANIFOLD_SOLID_BREP('Body',#11);",
      "#12=COLOUR_RGB('',0.2,0.4,0.6);",
      "#13=FILL_AREA_STYLE_COLOUR('',#12);",
      "#14=FILL_AREA_STYLE('',(#13));",
      "#15=SURFACE_STYLE_FILL_AREA(#14);",
      "#16=SURFACE_SIDE_STYLE('',(#15));",
      "#17=SURFACE_STYLE_USAGE(.BOTH.,#16);",
      "#18=PRESENTATION_STYLE_ASSIGNMENT((#17));",
      "#19=STYLED_ITEM('',(#18),#8);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");
    const colors = stepBodyColors(step);
    expect(colors.get("Gehäuse")).toEqual(["#336699"]);
    expect(colors.get("Deckel Ø 10")).toEqual(["#336699"]);
  });

  it("handles multiline whitespace, null $ names, and /* ... */ comments with apostrophes", () => {
    const step = [
      "ISO-10303-21;",
      "DATA;",
      "/* Stefan's bracket; not an entity */",
      "#1 = PRODUCT (\r\n  'PartA',\r\n  'Part A',\r\n  '',\r\n  (#2)\r\n);",
      "#3 = PRODUCT_DEFINITION_FORMATION ('','',#1);",
      "#4 = PRODUCT_DEFINITION ('','',#3,#5);",
      "#6 = PRODUCT_DEFINITION_SHAPE ('','',#4);",
      "#7 = ADVANCED_BREP_SHAPE_REPRESENTATION (\r\n  $,\r\n  (#8),\r\n  #9\r\n);",
      "#10 = SHAPE_DEFINITION_REPRESENTATION (#6,#7);",
      "#8 = MANIFOLD_SOLID_BREP ('Body',#11);",
      "#12 = COLOUR_RGB ($, 1.0, 0.5, 0.0);",
      "#18 = PRESENTATION_STYLE_ASSIGNMENT ((#12));",
      "#19 = STYLED_ITEM ($, (#18), #8);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");
    const colors = stepBodyColors(step);
    expect(colors.get("PartA")).toEqual(["#ff8000"]);
    expect(colors.get("Part A")).toEqual(["#ff8000"]);
  });

  it("fast-paths uncolored STEP files without parsing every geometry entity", () => {
    const lines = ["ISO-10303-21;", "DATA;"];
    for (let i = 1; i <= 20_000; i += 1) {
      lines.push(`#${i}=CARTESIAN_POINT('',(${i}.0,0.0,0.0));`);
    }
    lines.push("ENDSEC;", "END-ISO-10303-21;");
    const step = lines.join("\n");
    const t0 = performance.now();
    const colors = stepBodyColors(step);
    const dt = performance.now() - t0;
    expect(colors.size).toBe(0);
    expect(dt).toBeLessThan(100);
  });

  it("normalizes 3-digit, 8-digit, and whitespace-padded hex colors in stepColorForKernel", () => {
    expect(stepColorForKernel("#fff")).toEqual([255, 255, 255, 255]);
    expect(stepColorForKernel("#08f")).toEqual([0, 136, 255, 255]);
    expect(stepColorForKernel("#0098c7ff")).toEqual([0, 152, 199, 255]);
    expect(stepColorForKernel(" #123456 ")).toEqual([18, 52, 86, 255]);
    expect(stepColorForKernel("not-a-color")).toEqual([255, 0, 0, 255]);
  });
});
