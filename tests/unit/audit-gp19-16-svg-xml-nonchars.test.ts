// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { toSvgProjection, toSvgTopEdges, toSvgViewEdges } from "@/lib/svgExport";
import { sectionSvgDocument } from "@/lib/sectionSvg";
import { DRAWING_LABELS_EN, drawingToSvg, generateDrawing } from "@/lib/drawingExport";
import type { DrawingMesh } from "@/lib/drawingProjection";

const boxMesh: DrawingMesh = {
  vertices: [
    [0, 0, 0], [10, 0, 0], [10, 0, 10], [0, 0, 10],
    [0, 10, 0], [10, 10, 0], [10, 10, 10], [0, 10, 10],
  ],
  faces: [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3],
    [1, 2, 6], [1, 6, 5],
  ],
};

function assertValidXml(svg: string, label: string) {
  const doc = new DOMParser().parseFromString(svg, "application/xml");
  expect(doc.querySelector("parsererror")?.textContent ?? null, label).toBeNull();
  expect(svg, label).not.toMatch(/[\uFFFE\uFFFF]/);
  return doc;
}

describe("audit gp19-16: SVG XML 1.0 non-character escaping", () => {
  const badName = "Part\uFFFEOne\uFFFF";
  const badTitle = "Title\uFFFE\uFFFF";
  const validName = `Gehäuse ÖÄÜß & <C> "D" 'E' 日本語 🚀`;
  const validTitle = `Scene & "1" — ÖÄÜ`;
  const fixedDate = new Date("2026-12-19T12:00:00Z");

  it("strips U+FFFE and U+FFFF in toSvgProjection, toSvgTopEdges, toSvgViewEdges, sectionSvgDocument, and drawingToSvg", () => {
    const proj = toSvgProjection([{ name: badName, color: "#ff0000", polygons: [[[0, 0], [10, 0], [10, 10], [0, 10]]] }], badTitle);
    const projDoc = assertValidXml(proj, "toSvgProjection");
    expect(projDoc.querySelector("title")?.textContent).toBe("Title");
    expect(projDoc.querySelector("path")?.getAttribute("data-name")).toBe("PartOne");

    const top = toSvgTopEdges([{ name: badName, color: "#3366cc", mesh: boxMesh }], badTitle);
    const topDoc = assertValidXml(top, "toSvgTopEdges");
    expect(topDoc.querySelector("title")?.textContent).toBe("Title");
    expect(topDoc.querySelector("path")?.getAttribute("data-name")).toBe("PartOne");

    const view = toSvgViewEdges([{ name: badName, color: "#3366cc", mesh: boxMesh }], [0, 0, 0, 1], "edges", badTitle);
    const viewDoc = assertValidXml(view, "toSvgViewEdges");
    expect(viewDoc.querySelector("title")?.textContent).toBe("Title");
    expect(viewDoc.querySelector("path")?.getAttribute("data-name")).toBe("PartOne");

    const sec = sectionSvgDocument(
      [{ name: badName, color: "#3366cc", loops: [{ points: [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }], closed: true }] }],
      "y",
      5,
      badTitle,
    );
    expect(sec).not.toBeNull();
    const secDoc = assertValidXml(sec!.svg, "sectionSvgDocument");
    expect(secDoc.querySelector("svg > title")?.textContent).toBe("Title");
    expect(secDoc.querySelector("path > title")?.textContent).toBe("PartOne");

    const drawing = generateDrawing([boxMesh], badTitle, DRAWING_LABELS_EN, { number: "N\uFFFE1", revision: "R\uFFFF", drawnBy: "A\uFFFEB" }, fixedDate, "A4");
    const drawSvg = drawingToSvg(drawing);
    const drawDoc = assertValidXml(drawSvg, "drawingToSvg");
    expect(drawDoc.querySelector("title")?.textContent).toBe("Title");
  });

  it("keeps valid Unicode, umlauts, CJK, emoji, and XML special characters unchanged", () => {
    const proj = toSvgProjection([{ name: validName, color: "#ff0000", polygons: [[[0, 0], [10, 0], [10, 10], [0, 10]]] }], validTitle);
    const projDoc = assertValidXml(proj, "valid toSvgProjection");
    expect(projDoc.querySelector("title")?.textContent).toBe(validTitle);
    expect(projDoc.querySelector("path")?.getAttribute("data-name")).toBe(validName);

    const sec = sectionSvgDocument(
      [{ name: validName, color: "#3366cc", loops: [{ points: [{ u: 0, v: 0 }, { u: 10, v: 0 }, { u: 10, v: 10 }], closed: true }] }],
      "y",
      5,
      validTitle,
    );
    const secDoc = assertValidXml(sec!.svg, "valid sectionSvgDocument");
    expect(secDoc.querySelector("svg > title")?.textContent).toBe(validTitle);
    expect(secDoc.querySelector("path > title")?.textContent).toBe(validName);

    const drawing = generateDrawing([boxMesh], validTitle, DRAWING_LABELS_EN, { drawnBy: validName }, fixedDate, "A4");
    const drawDoc = assertValidXml(drawingToSvg(drawing), "valid drawingToSvg");
    expect(drawDoc.querySelector("title")?.textContent).toBe(validTitle);
  });
});
