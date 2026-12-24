// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { importedShapeFromSvg } from "@/lib/svgImport";
import { sketchImportFromSvg, sketchProfileFromSvg } from "@/lib/svgSketch";

/*
 * Decided 24.12.2026: a path without a closing command that is filled is closed on reading, as browsers show it. Only the
 * import into the sketch left it open; the 3D import, and with it every saved design that reads its SVG again, closed it before.
 */
const svg = (body: string, attributes = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${attributes}>${body}</svg>`;
const read = (source: string, options: Parameters<typeof sketchImportFromSvg>[1] = {}) =>
  orderedCadSketchPaths(sketchImportFromSvg(source, options)).map((path) => ({ closed: path.closed, steps: path.steps.length }));
const cup = "M0 0 V20 H30 V0";

describe("filled SVG paths without a closing command in the sketch (gp33-83)", () => {
  it.each([
    ["a fill of its own", `<path d="${cup}" fill="#c00"/>`],
    ["no word of a fill, which is black", `<path d="${cup}"/>`],
    ["a stroke besides, and no word of a fill", `<path d="${cup}" stroke="black"/>`],
    ["the fill in a style", `<path d="${cup}" style="fill:#0a0;stroke:none"/>`],
    ["the fill of the group round it", `<g fill="blue"><path d="${cup}"/></g>`],
    ["a polyline", `<polyline points="0,0 0,20 30,20 30,0"/>`],
  ])("%s: closed", (_name, body) => {
    expect(read(svg(body))).toEqual([{ closed: true, steps: 4 }]);
  });

  it.each([
    ["fill none", `<path d="${cup}" fill="none" stroke="black"/>`, 3],
    ["fill none from the group round it", `<g fill="none" stroke="black"><path d="${cup}"/></g>`, 3],
    ["a fill nobody sees", `<path d="${cup}" fill="#c00" fill-opacity="0" stroke="black"/>`, 3],
    ["a straight line, which has no area", `<path d="M0 0 L20 10 L40 20" stroke="black"/>`, 2],
    ["a line element", `<line x1="0" y1="0" x2="30" y2="7" stroke="black"/>`, 1],
  ])("%s: stays open", (_name, body, steps) => {
    expect(read(svg(body))).toEqual([{ closed: false, steps }]);
  });

  it("each open part of a filled path is closed, those closed already stay as they are", () => {
    expect(read(svg(`<path d="${cup} M40 0 V20 H70 V0 M80 0 H90 V10 Z"/>`)).sort((a, b) => a.steps - b.steps))
      .toEqual([{ closed: true, steps: 3 }, { closed: true, steps: 4 }, { closed: true, steps: 4 }]);
    // A filled one and a stroke that touches its end: the stroke does not go into the outline.
    expect(read(svg(`<path d="${cup}"/><path d="M30 0 H60 V40" fill="none" stroke="black"/>`)).sort((a, b) => a.steps - b.steps))
      .toEqual([{ closed: false, steps: 2 }, { closed: true, steps: 4 }]);
  });

  it("open pieces that make one outline together stay that outline", () => {
    const halves = `<path d="M0 0 H30 V10"/><path d="M30 10 V20 H0 V0"/>`;
    expect(read(svg(halves))).toEqual([{ closed: true, steps: expect.any(Number) }]);
    expect(read(svg(halves))).toEqual(read(svg(halves.replaceAll("/>", ` fill="none" stroke="black"/>`))));
  });

  it("read as construction lines a path for a sweep stays open", () => {
    expect(sketchImportFromSvg(svg(`<path d="${cup}"/>`), { construction: true }).segments).toHaveLength(3);
  });

  it("the 3D import, which saved designs read again, closed it before and gives the same body", () => {
    const open = svg(`<path d="${cup} M40 0 C40 30 70 30 70 0"/>`);
    const closed = svg(`<path d="${cup} Z M40 0 C40 30 70 30 70 0 Z"/>`);
    for (const legacyMarkup of [false, true]) {
      expect(importedShapeFromSvg("a.svg", open, { legacyMarkup }).importedMesh!.positions).toEqual(importedShapeFromSvg("a.svg", closed, { legacyMarkup }).importedMesh!.positions);
    }
    expect(sketchProfileFromSvg(open)).toEqual(sketchProfileFromSvg(closed));
  });
});
