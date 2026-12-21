import { describe, expect, it } from "vitest";
import { encodeStepNonAsciiStrings, sanitizeStepPartName } from "@/lib/stepExport";
import { stepBodyColors } from "@/lib/stepColors";

describe("audit-gp10-04: STEP Part 21 string encoding unit tests", () => {
  it("leaves pure ASCII STEP text untouched (reference-identical)", () => {
    const ascii = "ISO-10303-21;\nDATA;\n#1 = PRODUCT('O''Brien''s Bracket','Bracket','',(#2));\nENDSEC;\nEND-ISO-10303-21;\n";
    expect(encodeStepNonAsciiStrings(ascii)).toBe(ascii);
  });

  it("encodes BMP with \\X2\\ and astral emoji with \\X4\\ and round-trips through stepBodyColors", () => {
    const raw = [
      "ISO-10303-21;",
      "DATA;",
      "#1=PRODUCT('Gehäuse 🔧','Gehäuse 🔧','',(#2));",
      "#3=PRODUCT_DEFINITION_FORMATION('','',#1);",
      "#4=PRODUCT_DEFINITION('design','',#3,#5);",
      "#6=PRODUCT_DEFINITION_SHAPE('','',#4);",
      "#7=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#8),#9);",
      "#10=SHAPE_DEFINITION_REPRESENTATION(#6,#7);",
      "#8=MANIFOLD_SOLID_BREP('Body',#11);",
      "#12=COLOUR_RGB('',0.9,0.2,0.1);",
      "#13=SURFACE_STYLE_FILL_AREA(#14);",
      "#14=FILL_AREA_STYLE('',(#15));",
      "#15=FILL_AREA_STYLE_COLOUR('',#12);",
      "#16=SURFACE_SIDE_STYLE('',(#13));",
      "#17=SURFACE_STYLE_USAGE(.BOTH.,#16);",
      "#18=PRESENTATION_STYLE_ASSIGNMENT((#17));",
      "#19=STYLED_ITEM('color',(#18),#8);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");
    const encoded = encodeStepNonAsciiStrings(raw);
    expect(/^[\n\r\x20-\x7e]*$/.test(encoded)).toBe(true);
    expect(encoded).toContain("PRODUCT('Geh\\X2\\00E4\\X0\\use \\X4\\0001F527\\X0\\'");
    expect(stepBodyColors(encoded).get("Gehäuse 🔧")).toEqual(["#e6331a"]);
  });

  it("skips block comments containing apostrophes", () => {
    const raw = "/* O'Brien's comment */\n#1=PRODUCT('Straße','Straße','',(#2));";
    const encoded = encodeStepNonAsciiStrings(raw);
    expect(encoded).toBe("/* O'Brien's comment */\n#1=PRODUCT('Stra\\X2\\00DF\\X0\\e','Stra\\X2\\00DF\\X0\\e','',(#2));");
  });

  it("sanitizes C0 and DEL control chars in part names", () => {
    expect(sanitizeStepPartName("part\x00\x01\x07\x1f\x7f\r\nline2\tmore")).toBe("part line2 more");
    expect(sanitizeStepPartName("Plain Part")).toBe("Plain Part");
  });
});
