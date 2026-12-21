import { describe, expect, it } from "vitest";
import { stepBodyColors } from "@/lib/stepColors";

function productGraphStep(n: number) {
  const lines: string[] = [
    "ISO-10303-21;",
    "HEADER;",
    "ENDSEC;",
    "DATA;",
    "#1=PRODUCT('part-id','Part Name','',());",
    "#500=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#501),#502);",
    "#501=MANIFOLD_SOLID_BREP('',#503);",
    "#504=STYLED_ITEM('',(#505),#501);",
    "#505=COLOUR_RGB('',1.0,0.0,0.0);",
  ];
  const ids = (base: number) => Array.from({ length: n }, (_, i) => `#${base + i}`).join(",");
  for (let i = 0; i < n; i += 1) lines.push(`#${10 + i}=PRODUCT_DEFINITION_FORMATION('','',#1);`);
  for (let i = 0; i < n; i += 1) lines.push(`#${100 + i}=PRODUCT_DEFINITION('','',(${ids(10)}));`);
  for (let i = 0; i < n; i += 1) lines.push(`#${200 + i}=PRODUCT_DEFINITION_SHAPE('','',(${ids(100)}));`);
  for (let i = 0; i < n; i += 1) lines.push(`#${300 + i}=SHAPE_DEFINITION_REPRESENTATION((${ids(200)}),#500);`);
  lines.push("ENDSEC;", "END-ISO-10303-21;");
  return lines.join("\n");
}

function uncoloredStyleDagStep(styledCount: number, depth: number, fanout: number) {
  const lines: string[] = [
    "ISO-10303-21;",
    "HEADER;",
    "ENDSEC;",
    "DATA;",
    "#1=MANIFOLD_SOLID_BREP('',#2);",
  ];
  // Build a DAG of depth layers with no COLOUR_RGB, referenced by many STYLED_ITEMs.
  for (let layer = 0; layer < depth; layer += 1) {
    const base = 100 + layer * fanout;
    const nextBase = 100 + (layer + 1) * fanout;
    const refs = layer + 1 < depth
      ? Array.from({ length: fanout }, (_, j) => `#${nextBase + j}`).join(",")
      : "";
    for (let j = 0; j < fanout; j += 1) {
      lines.push(`#${base + j}=PRESENTATION_STYLE_ASSIGNMENT((${refs}));`);
    }
  }
  const topRefs = Array.from({ length: fanout }, (_, j) => `#${100 + j}`).join(",");
  for (let i = 0; i < styledCount; i += 1) {
    lines.push(`#${2000 + i}=STYLED_ITEM('',(${topRefs}),#1);`);
  }
  lines.push("ENDSEC;", "END-ISO-10303-21;");
  return lines.join("\n");
}

describe("Audit gp24-13: stepBodyColors avoids quartic product-graph and repeated style-DAG walks", () => {
  it("resolves a highly connected product-to-representation graph in milliseconds instead of O(N^4)", () => {
    const step = productGraphStep(25);
    const started = performance.now();
    const colors = stepBodyColors(step);
    const elapsed = performance.now() - started;

    expect(colors.get("part-id")).toEqual(["#ff0000"]);
    expect(colors.get("Part Name")).toEqual(["#ff0000"]);
    expect(elapsed).toBeLessThan(100);
  });

  it("caches style lookups across many STYLED_ITEMs sharing an uncolored DAG", () => {
    const step = uncoloredStyleDagStep(400, 7, 12);
    const started = performance.now();
    const colors = stepBodyColors(step);
    const elapsed = performance.now() - started;

    expect(colors.size).toBe(0);
    expect(elapsed).toBeLessThan(100);
  });
});
