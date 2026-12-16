import { describe, expect, it } from "vitest";
import { stepBodyColors } from "@/lib/stepColors";

describe("Audit gp5-39: cyclic STEP style references do not hang stepBodyColors", () => {
  it("resolves cyclic multi-referenced style entities in linear time instead of exponential recursion", () => {
    const cyclic = [
      "ISO-10303-21;",
      "DATA;",
      "#1=MANIFOLD_SOLID_BREP('Body',#2);",
      "#10=PRESENTATION_STYLE_ASSIGNMENT((#10,#10,#10,#10,#10));",
      "#11=STYLED_ITEM('',(#10),#1);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");
    const t0 = performance.now();
    const colors = stepBodyColors(cyclic);
    const elapsedMs = performance.now() - t0;
    expect(colors.size).toBe(0);
    expect(elapsedMs).toBeLessThan(100);
  });

  it("still reads valid colors when a sibling style entity is cyclic", () => {
    const step = [
      "ISO-10303-21;",
      "DATA;",
      "#1=PRODUCT('P','P','',(#2));",
      "#3=PRODUCT_DEFINITION_FORMATION('','',#1);",
      "#4=PRODUCT_DEFINITION('','',#3,#5);",
      "#6=PRODUCT_DEFINITION_SHAPE('','',#4);",
      "#7=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#8),#9);",
      "#8=MANIFOLD_SOLID_BREP('B',#99);",
      "#10=SHAPE_DEFINITION_REPRESENTATION(#6,#7);",
      "#20=PRESENTATION_STYLE_ASSIGNMENT((#20,#20,#20,#20,#20));",
      "#21=COLOUR_RGB('',1.0,0.0,0.0);",
      "#22=STYLED_ITEM('',(#20,#21),#8);",
      "ENDSEC;",
      "END-ISO-10303-21;",
    ].join("\n");
    const t0 = performance.now();
    const colors = stepBodyColors(step);
    const elapsedMs = performance.now() - t0;
    expect(colors.get("P")).toEqual(["#ff0000"]);
    expect(elapsedMs).toBeLessThan(100);
  });
});
