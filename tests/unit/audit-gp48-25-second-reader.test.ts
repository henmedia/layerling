// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { importedColourShapesFromSvg, importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { importModelFiles } from "@/lib/modelImport";
import { physicalSvgFactor } from "@/lib/svgScale";

const page = (attributes: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`;

describe("gp48-25, second reader: what the import must leave as it was", () => {
  it.each([
    ["none then red", "fill:none;fill:#f00", 100, 20],
    ["red then none", "fill:#f00;fill:none", 20, 100],
  ])("takes the later of two values in one rule on a fresh import, and the first in a saved design (%s)", (_name, rule, fresh, saved) => {
    const svg = page('width="100" height="50"', `<style>.a{${rule}}</style><rect class="a" width="100" height="50"/><rect width="20" height="20"/>`);
    const now = importedShapeFromSvgWithReport("twice.svg", svg);
    expect(now.shape.width).toBeCloseTo(fresh, 3);
    // Saved with its mesh, so that opening it does not read the rule the old way.
    expect(now.usedModernReading).toBe(true);
    expect(importedShapeFromSvgWithReport("twice.svg", svg, { legacyMarkup: true }).shape.width).toBeCloseTo(saved, 3);
  });

  it.each(["color(display-p3 0.85 0 0)", "color(display-p3 0.85 0 0)!important", "#008000ff", "rgb(0 128 0 / 50%)", "nonsense"])("keeps the readable colour where %s follows it", (second) => {
    const svg = page('width="100" height="50"', `<style>.a{fill:#D90000;fill:${second}}.b{fill:#00ff00}</style><rect class="a" width="40" height="50"/><rect class="b" x="60" width="40" height="50"/>`);
    const colours = importedColourShapesFromSvg("p3.svg", svg, importedShapeFromSvgWithReport("p3.svg", svg));
    expect(colours!.parts.map((part) => part.shape.color.toLowerCase()).sort()).toEqual(["#00ff00", "#d90000"]);
  });

  it.each([
    ["a stroke in pt", '<rect width="100" height="50" stroke-width="1pt"/>'],
    ["an unused rule", '<style>.x{stroke-width:0.5pt}</style><rect width="100" height="50"/>'],
    ["a pattern in mm", '<defs><pattern id="p" width="4mm" height="4mm"><rect width="2mm" height="2mm"/></pattern></defs><rect width="100" height="50"/>'],
    ["a clip in mm", '<clipPath id="c"><rect width="10mm" height="10mm"/></clipPath><rect width="100" height="50"/>'],
    ["words", '<text x="4mm">5 mm</text><rect width="100" height="50"/>'],
  ])("keeps the size of a drawing in px that carries %s", async (_name, body) => {
    for (const root of ["", 'width="100" height="50"', 'width="100px" height="50px"']) {
      const svg = page(root, body);
      expect(physicalSvgFactor(svg)).toBeNull();
      const { shapes } = (await importModelFiles([new File([svg], "px.svg", { type: "image/svg+xml" })]))!;
      expect(shapes[0].width).toBeCloseTo(100, 3);
      expect(shapes[0].depth).toBeCloseTo(50, 3);
    }
  });

  it("still reads a shape in mm at its size, also behind a pattern and an empty text", () => {
    expect(physicalSvgFactor(page("", '<defs><pattern/></defs><text/><title/><rect width="50mm" height="25mm"/>'))).toBeCloseTo(25.4 / 96, 9);
  });

  it("looks through many empty texts at once", () => {
    const started = performance.now();
    expect(physicalSvgFactor(page("", `${"<text/>".repeat(40_000)}<path d="M0 0 1 1" stroke-width="1pt"/>`))).toBeNull();
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
