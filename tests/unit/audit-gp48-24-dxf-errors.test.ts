import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sketchProfileFromDxf } from "@/lib/dxfImport";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { localizedError, localizedThrownError } from "@/lib/userErrors";

describe("userErrors localizes real DxfImportError messages", () => {
  beforeEach(() => setLanguage("de"));
  afterEach(() => setLanguage("en"));

  it("localizes binary DXF error thrown by sketchProfileFromDxf", () => {
    let caught: unknown;
    try {
      sketchProfileFromDxf("AutoCAD Binary DXF\r\n\x1a\0");
    } catch (error) {
      caught = error;
    }
    expect(localizedThrownError(caught)).toBe(MESSAGES_DE["status.importDxfBinary"]);
  });

  it("localizes too-complex DXF error thrown by sketchProfileFromDxf", () => {
    const dxf = `0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n2\nB\n10\n0\n20\n0\n0\nLINE\n10\n0\n20\n0\n11\n1\n21\n0\n0\nENDBLK\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nINSERT\n2\nB\n10\n0\n20\n0\n70\n1000\n71\n1000\n44\n5\n45\n5\n0\nENDSEC\n0\nEOF\n`;
    let caught: unknown;
    try {
      sketchProfileFromDxf(dxf);
    } catch (error) {
      caught = error;
    }
    expect(localizedThrownError(caught)).toBe(MESSAGES_DE["status.importDxfTooComplex"]);
  });

  it("localizes coordinates-too-large DXF error and keeps existing strings localized", () => {
    expect(localizedError("The DXF holds coordinates too large to read")).toBe(MESSAGES_DE["status.importUnreadable"]);
    expect(localizedError("Binary DXF files are not supported")).toBe(MESSAGES_DE["status.importDxfBinary"]);
    expect(localizedError("The DXF file is too complex")).toBe(MESSAGES_DE["status.importDxfTooComplex"]);
  });
});
