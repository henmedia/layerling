// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { readImportSvgWidth, setImportSvgWidth, takeImportSvgWidth } from "@/lib/importPreferences";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect x="0" y="0" width="10" height="10"/><circle cx="5" cy="5" r="2"/></svg>';

describe("an SVG scaled to a width typed at the import (#448)", () => {
  it("wraps everything in one scaling group and keeps the root", () => {
    const scaled = scaleSvgText(SVG, 2.5);
    const root = new DOMParser().parseFromString(scaled, "image/svg+xml").documentElement;
    expect(root.localName).toBe("svg");
    expect(root.children).toHaveLength(1);
    const group = root.children[0];
    expect(group.localName).toBe("g");
    expect(group.getAttribute("transform")).toBe("scale(2.5)");
    expect(group.querySelector("rect")).not.toBeNull();
    expect(group.querySelector("circle")).not.toBeNull();
  });

  it("leaves the text alone for a factor of one, or one that makes no sense", () => {
    expect(scaleSvgText(SVG, 1)).toBe(SVG);
    expect(scaleSvgText(SVG, 0)).toBe(SVG);
    expect(scaleSvgText(SVG, Number.NaN)).toBe(SVG);
    expect(scaleSvgText("not an svg", 2)).toBe("not an svg");
  });
});

describe("a scaled SVG that keeps its place on the page (#258)", () => {
  const RECT = '<rect x="60" y="40" width="20" height="10"/>';
  const svg = (attributes: string) => `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${RECT}</svg>`;
  /** The size of the drawing and how far it lies from where a centred one lies, read by the import itself. */
  const placed = (text: string) => {
    const centred = importedShapeFromSvgWithReport("a.svg", text).shape;
    const kept = importedShapeFromSvgWithReport("a.svg", text, { keepPagePosition: true });
    return { width: kept.shape.width, depth: kept.shape.depth, dx: kept.shape.x - centred.x, dz: kept.shape.z - centred.z, pageKept: kept.pageKept };
  };

  it.each([
    ["a viewBox", 'viewBox="0 0 100 100"'],
    ["a width and a height without a unit", 'width="100" height="100"'],
    ["a width and a height in pixels", 'width="100px" height="100px"'],
    ["a viewBox and a size in millimetres", 'width="50mm" height="50mm" viewBox="0 0 100 100"'],
    ["a viewBox and a width of 100 %", 'width="100%" height="100%" viewBox="0 0 100 100"'],
    ["a viewBox and its own way to fit it", 'x="5" y="5" preserveAspectRatio="xMinYMin meet" width="200" height="100" viewBox="0 0 100 100"'],
  ])("grows the page with the drawing: %s", (_name, attributes) => {
    const before = placed(svg(attributes));
    expect([before.width, before.depth, before.dx, before.dz]).toEqual([20, 10, 20, -5]);
    const after = placed(scaleSvgText(svg(attributes), 2));
    // Twice the size, once, and twice as far from the middle of the page; it used to land at 90 and 40.
    expect(after.width).toBeCloseTo(40, 6);
    expect(after.depth).toBeCloseTo(20, 6);
    expect(after.dx).toBeCloseTo(40, 6);
    expect(after.dz).toBeCloseTo(-10, 6);
    expect(after.pageKept).toBe(true);
  });

  it("scales a page that does not start at zero from its own corner", () => {
    const before = placed(svg('viewBox="20 10 100 100"'));
    const scaled = scaleSvgText(svg('viewBox="20 10 100 100"'), 1.5);
    expect(scaled).toContain('viewBox="30 15 150 150"');
    const after = placed(scaled);
    expect(after.dx).toBeCloseTo(before.dx * 1.5, 6);
    expect(after.dz).toBeCloseTo(before.dz * 1.5, 6);
  });

  it("keeps the unit of a size and leaves a share of the window alone", () => {
    expect(scaleSvgText(svg('width="50mm" height="2.5in"'), 2)).toContain('width="100mm" height="5in"');
    expect(scaleSvgText(svg('width="100%" height="auto"'), 2)).toContain('width="100%" height="auto"');
    // A drawing without a page has none afterwards either, and is still drawn larger.
    const bare = placed(scaleSvgText(svg('width="100%"'), 2));
    expect([bare.width, bare.depth, bare.dx, bare.dz, bare.pageKept]).toEqual([40, 20, 0, 0, false]);
  });

  it("still reads a drawing whose document type declares entities", () => {
    const source = `<?xml version="1.0"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [
<!ENTITY ns_ai "http://ns.adobe.com/AdobeIllustrator/10.0/">
]>
<svg xmlns:i="&ns_ai;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${RECT}</svg>`;
    const scaled = scaleSvgText(source, 2);
    expect(scaled).not.toBe(source);
    const after = placed(scaled);
    expect([after.width, after.depth, after.dx, after.dz]).toEqual([40, 20, 40, -10]);
  });
});

describe("the width typed in the import window counts once", () => {
  it("is taken by the import and gone afterwards", () => {
    setImportSvgWidth(60);
    expect(readImportSvgWidth()).toBe(60);
    expect(takeImportSvgWidth()).toBe(60);
    expect(takeImportSvgWidth()).toBeNull();
  });

  it("ignores nonsense", () => {
    setImportSvgWidth(-5);
    expect(readImportSvgWidth()).toBeNull();
    setImportSvgWidth(Number.NaN);
    expect(readImportSvgWidth()).toBeNull();
    setImportSvgWidth(null);
    expect(takeImportSvgWidth()).toBeNull();
  });
});

describe("an SVG that states its size in physical units (#2694)", () => {
  const page = (attributes: string) => `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect x="0" y="0" width="229.78" height="1229.31"/></svg>`;

  it("takes the factor from width and viewBox, for mm, cm, in and pt", () => {
    expect(physicalSvgFactor(page('width="14.9906mm" height="80.2mm" viewBox="0 0 229.78 1229.31"'))).toBeCloseTo(14.9906 / 229.78, 9);
    expect(physicalSvgFactor(page('width="2cm" height="3cm" viewBox="0 0 100 150"'))).toBeCloseTo(0.2, 9);
    expect(physicalSvgFactor(page('width="1in" viewBox="0 0 100 100"'))).toBeCloseTo(0.254, 9);
    expect(physicalSvgFactor(page('width="72pt" viewBox="0 0 100 100"'))).toBeCloseTo(0.254, 9);
    expect(physicalSvgFactor(page('height="10mm" viewBox="0 0 50 100"'))).toBeCloseTo(0.1, 9);
  });

  it("leaves a file alone that states no physical size", () => {
    expect(physicalSvgFactor(page('width="800" height="600" viewBox="0 0 800 600"'))).toBeNull();
    expect(physicalSvgFactor(page('width="800px" viewBox="0 0 400 300"'))).toBeNull();
    expect(physicalSvgFactor(page('width="100%" viewBox="0 0 400 300"'))).toBeNull();
    expect(physicalSvgFactor(page('viewBox="0 0 400 300"'))).toBeNull();
    expect(physicalSvgFactor(page('width="210mm" height="297mm" viewBox="0 0 210 297"'))).toBeNull();
  });

  it("uses 96 DPI (25.4 / 96) when physical units are used without a viewBox", () => {
    expect(physicalSvgFactor(page('width="50mm"'))).toBeCloseTo(25.4 / 96, 9);
    expect(physicalSvgFactor('<svg xmlns="http://www.w3.org/2000/svg"><rect width="50mm" height="30mm"/></svg>')).toBeCloseTo(25.4 / 96, 9);
  });

  it("scales to that size and keeps the page size, so a second import changes nothing", () => {
    const text = page('width="14.9906mm" height="80.2mm" viewBox="0 0 229.78 1229.31"');
    const factor = physicalSvgFactor(text)!;
    const scaled = scaleSvgText(text, factor, true);
    const root = new DOMParser().parseFromString(scaled, "image/svg+xml").documentElement;
    expect(root.getAttribute("width")).toBe("14.9906mm");
    expect(root.getAttribute("height")).toBe("80.2mm");
    expect(Number(root.getAttribute("viewBox")!.split(" ")[2])).toBeCloseTo(14.9906, 4);
    expect(physicalSvgFactor(scaled)).toBeNull();
    const shape = importedShapeFromSvgWithReport("a.svg", scaled, { keepPagePosition: false }).shape;
    expect(shape.width).toBeCloseTo(14.9906, 2);
    expect(shape.depth).toBeCloseTo(80.2, 1);
  });

  it("ignores a comment that holds an svg tag and reads scientific notation", () => {
    const text = '<!-- from <svg width="999mm" viewBox="0 0 1 1"> --><svg xmlns="http://www.w3.org/2000/svg" width="14.9906mm" viewBox="0 0 229.78 1229.31"><rect width="1" height="1"/></svg>';
    expect(physicalSvgFactor(text)).toBeCloseTo(14.9906 / 229.78, 9);
    expect(physicalSvgFactor(page('width="1.5e2mm" viewBox="0 0 1500 1000"'))).toBeCloseTo(0.1, 9);
  });

  it("brings a file into the sketch editor at its stated size", async () => {
    const { sketchImportFromSvg } = await import("@/lib/svgSketch");
    const text = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 188.97638 113.38583"><path d="M0 0 L188.97638 0 L188.97638 113.38583 L0 113.38583 Z"/></svg>';
    const { points } = sketchImportFromSvg(text);
    const xs = points.map((point) => point.x);
    const zs = points.map((point) => point.z);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(50, 2);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(30, 2);
  });
});
