// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { importModelFiles } from "@/lib/modelImport";
import { importedColourShapesFromSvg, importedShapeFromSvgWithReport, resolveSvgStylesAndRects } from "@/lib/svgImport";

describe("gp48-25: SVG CSS combinators, !important, inherit, currentColor, and real-world exports", () => {
  it("matches descendant (g .a) and child (g > path) selectors without matching non-direct children", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40">
      <style>
        g .hide { fill: none; stroke: none; }
        #layer > path { fill: #ff0000; }
        #layer > g > path { fill: #00ff00; }
        #layer rect { fill: #0000ff; }
      </style>
      <g><rect class="hide" x="0" y="0" width="110" height="35"/></g>
      <g id="layer">
        <path d="M0 0 H20 V20 H0 Z"/>
        <g><path d="M30 0 H50 V20 H30 Z"/></g>
        <g><g><rect x="60" y="0" width="20" height="20"/></g></g>
      </g>
    </svg>`;

    const report = importedShapeFromSvgWithReport("combinators.svg", svg);
    expect(report.shape.width).toBeCloseTo(80, 2);
    expect(report.shape.depth).toBeCloseTo(20, 2);
    expect(report.usedModernReading).toBe(true);

    const colours = importedColourShapesFromSvg("combinators.svg", svg, report);
    expect(colours).not.toBeNull();
    expect(colours!.parts.map((p) => p.shape.color).sort()).toEqual(["#0000ff", "#00ff00", "#ff0000"]);

    // Saved designs with legacyMarkup: true ignore combinators and keep the 110x35 box.
    const legacy = importedShapeFromSvgWithReport("combinators.svg", svg, { legacyMarkup: true });
    expect(legacy.shape.width).toBeCloseTo(110, 2);
    expect(legacy.shape.depth).toBeCloseTo(35, 2);
  });

  it("keeps svg > rect working and avoids false g rect matches after physical-unit scaling", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 100 60">
      <style>
        svg > rect.bg { fill: none; stroke: none; }
        g rect { fill: none; stroke: none; }
      </style>
      <rect class="bg" x="0" y="0" width="100" height="60"/>
      <rect x="10" y="10" width="40" height="20" fill="#ff0000"/>
    </svg>`;

    const result = (await importModelFiles([new File([svg], "scaled-child.svg", { type: "image/svg+xml" })]))!;
    expect(result.failures).toEqual([]);
    expect(result.shapes[0].width).toBeCloseTo(20, 2);
    expect(result.shapes[0].depth).toBeCloseTo(10, 2);
  });

  it("honours !important in <style> over higher specificity and normal inline style, while inline !important still wins", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40">
      <style>
        rect { fill: #00ff00 !important; }
        #hero { fill: #ff0000; }
        .hide { display: none !important; }
      </style>
      <rect class="hide" style="display: inline" x="0" y="0" width="95" height="35"/>
      <rect id="hero" style="fill: #888888" x="0" y="0" width="20" height="20"/>
      <rect style="fill: #0000ff !important" x="30" y="0" width="20" height="20"/>
    </svg>`;

    const report = importedShapeFromSvgWithReport("important.svg", svg);
    expect(report.shape.width).toBeCloseTo(50, 2);
    expect(report.shape.depth).toBeCloseTo(20, 2);
    expect(report.usedModernReading).toBe(true);

    const colours = importedColourShapesFromSvg("important.svg", svg, report);
    expect(colours).not.toBeNull();
    expect(colours!.parts.map((p) => p.shape.color).sort()).toEqual(["#0000ff", "#00ff00"]);
  });

  it("resolves inherit for fill, stroke-width, and visibility (both attribute and inline style)", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60">
      <g fill="none">
        <rect fill="inherit" x="0" y="0" width="90" height="50"/>
      </g>
      <g visibility="hidden">
        <rect visibility="inherit" x="0" y="0" width="85" height="45"/>
      </g>
      <g fill="#ff0000">
        <g><rect style="fill: inherit" x="0" y="0" width="20" height="20"/></g>
      </g>
      <g stroke="#0000ff" stroke-width="2" fill="none">
        <rect fill="inherit" stroke="inherit" stroke-width="inherit" x="30" y="0" width="20" height="20"/>
      </g>
    </svg>`;

    const report = importedShapeFromSvgWithReport("inherit.svg", svg);
    expect(report.shape.width).toBeCloseTo(50, 2);
    expect(report.shape.depth).toBeCloseTo(20, 2);
    expect(report.usedModernReading).toBe(true);

    const colours = importedColourShapesFromSvg("inherit.svg", svg, report);
    expect(colours).not.toBeNull();
    expect(colours!.parts.map((p) => p.shape.color).sort()).toEqual(["#0000ff", "#ff0000"]);
  });

  it("resolves currentColor from inherited root/group color (attribute, <style>, and inline style)", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="theme" viewBox="0 0 100 40">
      <style>
        .theme { color: #e11d48; }
        .accent { color: #059669; }
      </style>
      <path fill="currentColor" d="M0 0 H20 V20 H0 Z"/>
      <g class="accent">
        <rect fill="none" stroke="currentColor" stroke-width="1" x="30" y="0" width="20" height="20"/>
      </g>
      <g style="color: #2563eb">
        <rect style="fill: currentColor" x="60" y="0" width="20" height="20"/>
      </g>
    </svg>`;

    const report = importedShapeFromSvgWithReport("current-color.svg", svg);
    expect(report.shape.width).toBeCloseTo(80, 2);
    expect(report.usedModernReading).toBe(true);

    const colours = importedColourShapesFromSvg("current-color.svg", svg, report);
    expect(colours).not.toBeNull();
    expect(colours!.parts.map((p) => p.shape.color).sort()).toEqual(["#059669", "#2563eb", "#e11d48"]);
  });

  it("handles realistic Illustrator, Inkscape, Figma, CorelDRAW, and LightBurn SVG idioms", async () => {
    // CorelDRAW CDATA + mm stroke-width + class combo
    const corel = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="20mm" viewBox="0 0 4000 2000">
      <defs><style type="text/css"><![CDATA[
        .str0 {stroke:#2B2A29;stroke-width:0.2mm;stroke-miterlimit:22.9256}
        .fil0 {fill:none}
        .fil1 {fill:#E31E24}
      ]]></style></defs>
      <polygon class="fil1 str0" points="0,0 4000,0 4000,2000 0,2000"/>
    </svg>`;
    const corelRes = (await importModelFiles([new File([corel], "corel.svg", { type: "image/svg+xml" })]))!;
    expect(corelRes.failures).toEqual([]);
    expect(corelRes.shapes[0].width).toBeCloseTo(40, 2);
    expect(corelRes.shapes[0].depth).toBeCloseTo(20, 2);

    // LightBurn / laser hairline strokes (0.01mm red cut + 0.001in blue score)
    const laser = `<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm">
      <style>
        #cut > rect { fill: none; stroke: #ff0000; stroke-width: 0.01mm; }
        #score > rect { fill: none; stroke: #0000ff; stroke-width: 0.001in; }
      </style>
      <g id="cut"><rect x="0" y="0" width="50mm" height="30mm"/></g>
      <g id="score"><rect x="10mm" y="5mm" width="20mm" height="10mm"/></g>
    </svg>`;
    const laserRes = (await importModelFiles([new File([laser], "laser.svg", { type: "image/svg+xml" })]))!;
    expect(laserRes.failures).toEqual([]);
    expect(laserRes.shapes).toHaveLength(2);
    expect(laserRes.shapes.map((s) => s.color).sort()).toEqual(["#0000ff", "#ff0000"]);
    expect(laserRes.shapes.find((s) => s.color === "#ff0000")!.width).toBeCloseTo(50, 2);
    expect(laserRes.shapes.find((s) => s.color === "#0000ff")!.width).toBeCloseTo(20, 2);
  });

  it("stays linear (no quadratic blowup) on deep trees with hundreds of combinator rules", () => {
    const rules = Array.from({ length: 200 }, (_, i) => `.missing-${i} g > rect.item, .other-${i} g { fill: #${String(i).padStart(6, "0")}; }`).join("\n");
    const open = Array.from({ length: 120 }, () => "<g>").join("");
    const close = Array.from({ length: 120 }, () => "</g>").join("");
    const rects = Array.from({ length: 600 }, (_, i) => `<rect class="item" x="${i}" y="0" width="1" height="1"/>`).join("");
    const heavy = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 10"><style>${rules}</style>${open}${rects}${close}</svg>`;

    const start = performance.now();
    const out = resolveSvgStylesAndRects(heavy);
    const elapsed = performance.now() - start;
    expect(out).toBe(heavy);
    expect(elapsed).toBeLessThan(1000);
  });
});
