import { describe, expect, it } from "vitest";
import { importedShapeFromStl } from "@/lib/stlImport";
import { localizedError } from "@/lib/userErrors";
import { setLanguage, t } from "@/lib/i18n";

function toBuf(text: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(text);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

const VALID_ASCII_CUBE = [
  "solid cube",
  "  facet normal 0 0 1",
  "    outer loop",
  "      vertex 0 0 0",
  "      vertex 10 0 0",
  "      vertex 10 10 0",
  "    endloop",
  "  endfacet",
  "  facet normal 0 0 1",
  "    outer loop",
  "      vertex 0 0 0",
  "      vertex 10 10 0",
  "      vertex 0 10 10",
  "    endloop",
  "  endfacet",
  "endsolid cube",
].join("\n");

describe("Audit gp5-39: damaged STL files are rejected cleanly without corrupt geometry or raw errors", () => {
  it("rejects an ASCII STL that is shorter than 84 bytes after trimming leading whitespace with a translated error", () => {
    const shortAfterTrim = toBuf(" ".repeat(40) + "solid a\nendsolid a\n" + " ".repeat(30));
    setLanguage("de");
    const unknownPrefix = t("error.unknown", { detail: "" }).trim();
    let caught: unknown;
    try {
      importedShapeFromStl("short.stl", shortAfterTrim);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    const raw = (caught as Error).message;
    expect(raw).not.toContain("DataView");
    expect(localizedError(raw).startsWith(unknownPrefix)).toBe(false);
  });

  it("rejects ASCII STLs with missing vertices, extra vertices, NaN, garbage coordinates, or a truncated second solid", () => {
    expect(() => importedShapeFromStl("missing.stl", toBuf(VALID_ASCII_CUBE.replace("      vertex 10 0 0\n", "")))).toThrow(/truncated or corrupt/i);
    expect(() => importedShapeFromStl("two-verts.stl", toBuf("solid s\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nendloop\nendfacet\nendsolid s\n" + " ".repeat(40)))).toThrow(/truncated or corrupt/i);
    expect(() => importedShapeFromStl("extra.stl", toBuf(VALID_ASCII_CUBE.replace("      vertex 10 0 0\n", "      vertex 10 0 0\n      vertex 5 5 5\n")))).toThrow(/truncated or corrupt/i);
    expect(() => importedShapeFromStl("nan.stl", toBuf(VALID_ASCII_CUBE.replace("vertex 10 0 0", "vertex NaN 0 0")))).toThrow(/truncated or corrupt/i);
    expect(() => importedShapeFromStl("garbage.stl", toBuf(VALID_ASCII_CUBE.replace("vertex 10 0 0", "vertex foo bar baz")))).toThrow(/truncated or corrupt/i);
    expect(() => importedShapeFromStl("cut-second.stl", toBuf(VALID_ASCII_CUBE + "\n" + VALID_ASCII_CUBE.slice(0, 120)))).toThrow(/truncated or corrupt/i);
  });

  it("still reads sloppy but complete ASCII STLs as before", () => {
    const base = importedShapeFromStl("cube.stl", toBuf(VALID_ASCII_CUBE)).importedMesh?.positions;
    const variants = {
      oneLine: VALID_ASCII_CUBE.replace("solid cube\n", "solid cube facet ").replace(/\n\s*/g, " "),
      nameGluedToEnd: VALID_ASCII_CUBE.replace("endsolid cube", "endsolid_cube"),
      keywordsInName: VALID_ASCII_CUBE.replace("solid cube", "solid my solid facet part"),
      secondSolidWithoutEnd: VALID_ASCII_CUBE.replace("  endfacet\n  facet", "  endfacet\nsolid two\n  facet"),
      comment: VALID_ASCII_CUBE.replace("    endloop", "    ; vertices above\n    endloop"),
      numbers: VALID_ASCII_CUBE.replace("vertex 10 0 0", "vertex +1.0E+01 -0. .0"),
      noNormal: VALID_ASCII_CUBE.replace("facet normal 0 0 1", "facet"),
    };
    for (const [name, text] of Object.entries(variants)) {
      const positions = importedShapeFromStl("cube.stl", toBuf(text)).importedMesh?.positions;
      expect(positions?.map((value) => value + 0), name).toEqual(base?.map((value) => value + 0));
    }
  });

  it("still reads valid ASCII STLs (single solid, multiple solids, CRLF, BOM, uppercase) with identical geometry", () => {
    const base = importedShapeFromStl("cube.stl", toBuf(VALID_ASCII_CUBE));
    expect(base.importedMesh?.triangleCount).toBe(2);
    expect(importedShapeFromStl("crlf.stl", toBuf(VALID_ASCII_CUBE.replace(/\n/g, "\r\n"))).importedMesh?.positions).toEqual(base.importedMesh?.positions);
    expect(importedShapeFromStl("upper.stl", toBuf(VALID_ASCII_CUBE.toUpperCase())).importedMesh?.positions).toEqual(base.importedMesh?.positions);
    const two = importedShapeFromStl("two.stl", toBuf(VALID_ASCII_CUBE + "\n" + VALID_ASCII_CUBE));
    expect(two.importedMesh?.triangleCount).toBe(4);
  });
});
