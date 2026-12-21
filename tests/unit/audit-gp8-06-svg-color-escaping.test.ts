import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sectionSvgDocument } from "@/lib/sectionSvg";

describe("Audit gp8-06: section SVG stroke color validation and CSS swatch safety", () => {
  it("replaces unsafe url()/script values in body.color while preserving valid colors and escaping names", () => {
    const loop = {
      closed: true,
      points: [
        { u: 0, v: 0 },
        { u: 10, v: 0 },
        { u: 10, v: 10 },
        { u: 0, v: 10 },
      ],
    };
    const res = sectionSvgDocument(
      [
        { name: '<script>alert(1)</script>', color: 'url(https://evil.example/x#a)', loops: [loop] },
        { name: 'Valid "Part"', color: "#3366cc", loops: [loop] },
      ],
      "x",
      0,
      'Title <img src=x onerror=1>',
    );
    expect(res).not.toBeNull();
    expect(res!.svg).not.toContain("url(");
    expect(res!.svg).not.toContain("<script>");
    expect(res!.svg).toContain('stroke="#0098c7"');
    expect(res!.svg).toContain('stroke="#3366cc"');
    expect(res!.svg).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(res!.svg).toContain("Title &lt;img src=x onerror=1&gt;");
  });

  it("uses backgroundColor instead of CSS shorthand background for untrusted swatch colors", () => {
    const files = [
      "apps/web/src/components/HeightColoursQuestion.tsx",
      "apps/web/src/components/workplane/ShapeContextMenu.tsx",
      "apps/web/src/components/workplane/SplitPanel.tsx",
      "apps/web/src/components/workplane/TopActionPanel.tsx",
    ];
    for (const rel of files) {
      const src = readFileSync(resolve(rel), "utf8");
      expect(src).not.toMatch(/style=\{\{\s*background:\s*(?:color|item\.color)\s*\}\}/);
    }
  });
});
