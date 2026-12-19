import { describe, expect, it } from "vitest";
import { stepBodyColors } from "@/lib/stepColors";

describe("audit gp17-05: stepBodyColors header apostrophe with comments", () => {
  it("reads body colours when HEADER has an unescaped apostrophe and DATA has block comments", () => {
    const step = `ISO-10303-21;
HEADER;
FILE_NAME('Bob's part.step','2026-12-19',(''),(''),'','','');
ENDSEC;
DATA;
#1 = PRODUCT('id_1', 'Part /* literal */', '', (#2));
#10 = PRODUCT_DEFINITION_FORMATION('', '', #1);
#11 = PRODUCT_DEFINITION('design', '', #10, #12);
#13 = PRODUCT_DEFINITION_SHAPE('', '', #11);
#14 = MANIFOLD_SOLID_BREP('solid1', #15);
#16 = ADVANCED_BREP_SHAPE_REPRESENTATION('rep1', (#14), #17);
#18 = SHAPE_DEFINITION_REPRESENTATION(#13, #16);
/* comment with ' single quote */
#20 = COLOUR_RGB('', 1.0, 0.0, 0.0);
#21 = PRESENTATION_STYLE_ASSIGNMENT((#20));
#22 = STYLED_ITEM('', (#21), #14);
ENDSEC;
END-ISO-10303-21;`;

    const colors = stepBodyColors(step);
    expect(colors.get("id_1")).toEqual(["#ff0000"]);
    expect(colors.get("Part /* literal */")).toEqual(["#ff0000"]);
  });

  it("still reads body colours from files without HEADER or with comments in DATA", () => {
    const step = `DATA;
/* leading comment with ' quote */
#1 = PRODUCT('p1', 'Body', '', ());
#2 = PRODUCT_DEFINITION_FORMATION('', '', #1);
#3 = PRODUCT_DEFINITION('', '', #2, #9);
#4 = PRODUCT_DEFINITION_SHAPE('', '', #3);
#5 = MANIFOLD_SOLID_BREP('s', #10);
#6 = ADVANCED_BREP_SHAPE_REPRESENTATION('', (#5), #11);
#7 = SHAPE_DEFINITION_REPRESENTATION(#4, #6);
#8 = COLOUR_RGB('', 0.0, 1.0, 0.0);
#9 = STYLED_ITEM('', (#8), #5);
ENDSEC;`;

    expect(stepBodyColors(step).get("p1")).toEqual(["#00ff00"]);
  });
});
