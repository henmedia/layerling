import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { sheetTextWidth } from "@/lib/drawingDimensions";
import { drawingToPdf, generateDrawing } from "@/lib/drawingExport";
import type { DrawingMesh } from "@/lib/drawingProjection";

function box(): DrawingMesh {
  const source = new THREE.BoxGeometry(40, 20, 10).toNonIndexed();
  const positions = source.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.count; i++) vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i)]);
  for (let i = 0; i < positions.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

const utf16 = (value: string) => `<FEFF${[...value].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")).join("")}>`;
const pdfOf = (title: string, language?: string) => new TextDecoder().decode(drawingToPdf(generateDrawing([box()], title), language));

describe("drawing PDF text outside WinAnsi (round 19)", () => {
  it("measures every Hangul range the Korean font writes a full em wide", () => {
    // Compatibility jamo were already wide; vowel and final jamo, extended jamo B and half-width jamo were 0.556 em.
    expect(sheetTextWidth("ㄱㄴㄷ")).toBe(3);
    expect(sheetTextWidth("ᅡᆨ")).toBe(2);
    expect(sheetTextWidth("ힰퟋ")).toBe(2);
    expect(sheetTextWidth("ﾡￂ")).toBe(2);
    // Half-width katakana stay half wide, Latin letters unchanged.
    expect(sheetTextWidth("ｶ")).toBe(0.5);
    expect(sheetTextWidth("A")).toBeCloseTo(0.667, 6);
  });

  it("writes a Cyrillic, Greek or Polish title as UTF-16BE instead of question marks", () => {
    for (const title of ["Крышка корпуса", "Καπάκι", "Pokrywa łożyska"]) {
      expect(pdfOf(title)).toContain(`/Title ${utf16(title)}`);
    }
  });

  it("writes dashes and quotes in the title as UTF-16BE, since PDFDocEncoding puts other letters at their WinAnsi codes", () => {
    expect(pdfOf("Deckel – oben")).toContain(`/Title ${utf16("Deckel – oben")}`);
  });

  it("keeps a Latin-1 title a plain string, as before", () => {
    expect(pdfOf("Gehäuse Größe 2")).toContain("/Title (Geh\\344use Gr\\366\\337e 2)");
    expect(pdfOf("Test part")).toContain("/Title (Test part)");
  });

  it("still writes an East Asian title as UTF-16BE", () => {
    expect(pdfOf("부품", "ko")).toContain(`/Title ${utf16("부품")}`);
  });
});
