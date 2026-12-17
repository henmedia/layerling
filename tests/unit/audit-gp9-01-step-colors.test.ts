import { describe, it, expect } from "vitest";
import { stepBodyColors } from "@/lib/stepColors";

describe("Audit gp9-01: stepBodyColors quote handling in header/strings", () => {
  it("does not desync on #id = inside a single-quoted STEP header string", () => {
    const step = [
      "ISO-10303-21;",
      "HEADER;",
      "FILE_DESCRIPTION(('Part #1 = left; fixture'),'2;1');",
      "FILE_NAME('Bracket #2 = top','2026-12-17',(''),(''),'','','');",
      "ENDSEC;",
      "DATA;",
      "#10 = COLOUR_RGB('Red',1.0,0.0,0.0);",
      "#11 = FILL_AREA_STYLE_COLOUR('',#10);",
      "#12 = FILL_AREA_STYLE('',(#11));",
      "#13 = SURFACE_STYLE_FILL_AREA(#12);",
      "#14 = SURFACE_SIDE_STYLE('',(#13));",
      "#15 = SURFACE_STYLE_USAGE(.BOTH.,#14);",
      "#16 = PRESENTATION_STYLE_ASSIGNMENT((#15));",
      "#20 = ADVANCED_FACE('',(),#21,.T.);",
      "#22 = CLOSED_SHELL('',(#20));",
      "#23 = MANIFOLD_SOLID_BREP('Body',#22);",
      "#24 = PRODUCT('Bracket','Bracket','',(#25));",
      "#26 = PRODUCT_DEFINITION_FORMATION('','',#24);",
      "#27 = PRODUCT_DEFINITION('','',#26,#28);",
      "#29 = PRODUCT_DEFINITION_SHAPE('','',#27);",
      "#30 = ADVANCED_BREP_SHAPE_REPRESENTATION('Bracket',(#23),#31);",
      "#32 = SHAPE_DEFINITION_REPRESENTATION(#29,#30);",
      "#40 = STYLED_ITEM('color',(#16),#23);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");

    const colors = stepBodyColors(step);
    expect(colors.get("Bracket")).toEqual(["#ff0000"]);
  });

  it("handles escaped single quotes ('') before #id = in a header string", () => {
    const step = [
      "ISO-10303-21;",
      "HEADER;",
      "FILE_NAME('It''s part #9 = right','2026-12-17',(''),(''),'','','');",
      "ENDSEC;",
      "DATA;",
      "#10 = COLOUR_RGB('Blue',0.0,0.0,1.0);",
      "#11 = FILL_AREA_STYLE_COLOUR('',#10);",
      "#12 = FILL_AREA_STYLE('',(#11));",
      "#13 = SURFACE_STYLE_FILL_AREA(#12);",
      "#14 = SURFACE_SIDE_STYLE('',(#13));",
      "#15 = SURFACE_STYLE_USAGE(.BOTH.,#14);",
      "#16 = PRESENTATION_STYLE_ASSIGNMENT((#15));",
      "#23 = MANIFOLD_SOLID_BREP('Body',#22);",
      "#24 = PRODUCT('Clip','Clip','',(#25));",
      "#26 = PRODUCT_DEFINITION_FORMATION('','',#24);",
      "#27 = PRODUCT_DEFINITION('','',#26,#28);",
      "#29 = PRODUCT_DEFINITION_SHAPE('','',#27);",
      "#30 = ADVANCED_BREP_SHAPE_REPRESENTATION('Clip',(#23),#31);",
      "#32 = SHAPE_DEFINITION_REPRESENTATION(#29,#30);",
      "#40 = STYLED_ITEM('color',(#16),#23);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");

    const colors = stepBodyColors(step);
    expect(colors.get("Clip")).toEqual(["#0000ff"]);
  });

  it("reads the colours behind a header name whose apostrophe is not doubled (review of gp9-01)", () => {
    const step = [
      "ISO-10303-21;",
      "HEADER;",
      "FILE_NAME('Bob's part','2026-12-17',(''),(''),'','','');",
      "ENDSEC;",
      "DATA;",
      "#10 = COLOUR_RGB('Blue',0.0,0.0,1.0);",
      "#11 = FILL_AREA_STYLE_COLOUR('',#10);",
      "#12 = FILL_AREA_STYLE('',(#11));",
      "#13 = SURFACE_STYLE_FILL_AREA(#12);",
      "#14 = SURFACE_SIDE_STYLE('',(#13));",
      "#15 = SURFACE_STYLE_USAGE(.BOTH.,#14);",
      "#16 = PRESENTATION_STYLE_ASSIGNMENT((#15));",
      "#23 = MANIFOLD_SOLID_BREP('Body',#22);",
      "#24 = PRODUCT('Hook','Hook','',(#25));",
      "#26 = PRODUCT_DEFINITION_FORMATION('','',#24);",
      "#27 = PRODUCT_DEFINITION('','',#26,#28);",
      "#29 = PRODUCT_DEFINITION_SHAPE('','',#27);",
      "#30 = ADVANCED_BREP_SHAPE_REPRESENTATION('Hook',(#23),#31);",
      "#32 = SHAPE_DEFINITION_REPRESENTATION(#29,#30);",
      "#40 = STYLED_ITEM('color',(#16),#23);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");

    const colors = stepBodyColors(step);
    expect(colors.get("Hook")).toEqual(["#0000ff"]);
  });
});
