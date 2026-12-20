import { describe, expect, it } from "vitest";
import { stepBodyColors } from "@/lib/stepColors";

const BASE = `ISO-10303-21;
HEADER;
FILE_NAME('part.step','2026-12-19',(''),(''),'','','');
ENDSEC;
DATA;
#1=PRODUCT('id_1','Part','',(#2));
#3=PRODUCT_DEFINITION_FORMATION('','',#1);
#4=PRODUCT_DEFINITION('design','',#3,#5);
#6=PRODUCT_DEFINITION_SHAPE('','',#4);
#7=SHAPE_DEFINITION_REPRESENTATION(#6,#8);
#8=SHAPE_REPRESENTATION('Part',(#9),#10);
#11=MANIFOLD_SURFACE_SHAPE_REPRESENTATION('Part',(#12),#10);
#14=SHAPE_REPRESENTATION_RELATIONSHIP('','',#8,#11);
#12=MANIFOLD_SOLID_BREP('Solid',#20);
#30=STYLED_ITEM('',(#31),#12);
#31=COLOUR_RGB('',1.,0.,0.);
ENDSEC;
END-ISO-10303-21;`;

const FUSION_ASSEMBLY = (withCdsr: boolean) => `ISO-10303-21;
HEADER;
FILE_NAME('asm.step','2026-12-19',(''),(''),'','','');
ENDSEC;
DATA;
#10=PRODUCT('asm','asm','',(#1));
#11=PRODUCT_DEFINITION_FORMATION('','',#10);
#12=PRODUCT_DEFINITION('design','',#11,#2);
#13=PRODUCT_DEFINITION_SHAPE('','',#12);
#14=SHAPE_DEFINITION_REPRESENTATION(#13,#16);
#16=ADVANCED_BREP_SHAPE_REPRESENTATION('asm',(#17),#3);
#17=MANIFOLD_SOLID_BREP('AsmBody',#4);
#18=STYLED_ITEM('',(#19),#17);
#19=COLOUR_RGB('',0.,1.,0.);
#20=PRODUCT('partA','partA','',(#1));
#21=PRODUCT_DEFINITION_FORMATION('','',#20);
#22=PRODUCT_DEFINITION('design','',#21,#2);
#23=PRODUCT_DEFINITION_SHAPE('','',#22);
#24=SHAPE_DEFINITION_REPRESENTATION(#23,#27);
#27=ADVANCED_BREP_SHAPE_REPRESENTATION('partA',(#28),#3);
#28=MANIFOLD_SOLID_BREP('PartBody',#5);
#29=STYLED_ITEM('',(#30),#28);
#30=COLOUR_RGB('',1.,0.,0.);
#51=ITEM_DEFINED_TRANSFORMATION('','',#50,#50);
#52=(REPRESENTATION_RELATIONSHIP('','',#27,#16)REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#51)SHAPE_REPRESENTATION_RELATIONSHIP());
${withCdsr ? "#53=CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(#52,#54);\n" : ""}ENDSEC;
END-ISO-10303-21;`;

describe("audit gp19-09: foreign STEP body colours", () => {
  it("keeps body colours when a comment sits between ENDSEC and DATA after an unescaped header apostrophe", () => {
    const step = BASE
      .replace("part.step", "Bob's part.step")
      .replace("ENDSEC;\nDATA;", "ENDSEC;\n/* comment */\nDATA;");
    expect(stepBodyColors(step).get("id_1")).toEqual(["#ff0000"]);
  });

  it("follows complex SHAPE_REPRESENTATION_RELATIONSHIP entity instances", () => {
    const step = BASE.replace(
      "#14=SHAPE_REPRESENTATION_RELATIONSHIP('','',#8,#11);",
      "#14=(REPRESENTATION_RELATIONSHIP('','',#8,#11) REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#15) SHAPE_REPRESENTATION_RELATIONSHIP());",
    );
    expect(stepBodyColors(step).get("id_1")).toEqual(["#ff0000"]);
  });

  it("does not leak parent or child product colours across assembly complex SRRs", () => {
    for (const withCdsr of [true, false]) {
      const colors = stepBodyColors(FUSION_ASSEMBLY(withCdsr));
      expect(colors.get("partA"), `withCdsr=${withCdsr} partA`).toEqual(["#ff0000"]);
      expect(colors.get("asm"), `withCdsr=${withCdsr} asm`).toEqual(["#00ff00"]);
    }
  });

  it("reads body colours with lowercase STEP keywords", () => {
    expect(stepBodyColors(BASE.toLowerCase()).get("id_1")).toEqual(["#ff0000"]);
  });

  it("reads body colours when PRODUCT id is omitted ($)", () => {
    const step = BASE.replace("#1=PRODUCT('id_1','Part','',(#2));", "#1=PRODUCT($,'Part','',(#2));");
    expect(stepBodyColors(step).get("Part")).toEqual(["#ff0000"]);
  });
});
