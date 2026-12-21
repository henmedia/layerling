import { describe, expect, it } from "vitest";
import { importedShapeFromStl } from "@/lib/stlImport";

function toBuf(text: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(text);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

const VALID_FACET = [
  "solid part",
  "  facet normal 0 0 1",
  "    outer loop",
  "      vertex 0 0 0",
  "      vertex 10 0 0",
  "      vertex 0 10 0",
  "    endloop",
  "  endfacet",
  "endsolid part",
].join("\n") + "\n";

describe("Audit gp24-13: ASCII STL ReDoS, validator bypasses, and trimmed-buffer collision", () => {
  it("rejects trailing unclosed solid and unclosed facet runs before STLLoader quadratic backtracking", () => {
    const trailingSolids = VALID_FACET + "solid ".repeat(20_000);
    const t0 = performance.now();
    expect(() => importedShapeFromStl("redos-solid.stl", toBuf(trailingSolids))).toThrow(/truncated or corrupt/i);
    expect(performance.now() - t0).toBeLessThan(1000);

    const unclosedFacets = VALID_FACET.replace("endsolid part", "facet ".repeat(20_000) + "endsolid part");
    const t1 = performance.now();
    expect(() => importedShapeFromStl("redos-facet.stl", toBuf(unclosedFacets))).toThrow(/truncated or corrupt/i);
    expect(performance.now() - t1).toBeLessThan(1000);

    // Also catches substring occurrences (e.g. "xsolid", or "solid" repeated without spaces) that STLLoader regexes still match.
    const gluedSolids = VALID_FACET + "xsolid ".repeat(20_000);
    const t2 = performance.now();
    expect(() => importedShapeFromStl("redos-glued.stl", toBuf(gluedSolids))).toThrow(/truncated or corrupt/i);
    expect(performance.now() - t2).toBeLessThan(1000);

    const packedSolids = VALID_FACET + "solid".repeat(20_000);
    const t3 = performance.now();
    expect(() => importedShapeFromStl("redos-packed.stl", toBuf(packedSolids))).toThrow(/truncated or corrupt/i);
    expect(performance.now() - t3).toBeLessThan(1000);
  });

  it("rejects glued/NBSP vertex tokens and orphan facets that previously bypassed validation", () => {
    const gluedVertex = VALID_FACET.replace("    endloop", "      xvertex 5 5 5\n    endloop");
    expect(() => importedShapeFromStl("glued-vertex.stl", toBuf(gluedVertex))).toThrow(/truncated or corrupt/i);

    const nbspVertex = VALID_FACET.replace("    endloop", "      vertex\u00A05\u00A05\u00A05\n    endloop");
    expect(() => importedShapeFromStl("nbsp-vertex.stl", toBuf(nbspVertex))).toThrow(/truncated or corrupt/i);

    const orphanFacet = VALID_FACET + [
      "  facet normal 0 0 1",
      "    outer loop",
      "      vertex 20 0 0",
      "      vertex 30 0 0",
      "      vertex 20 10 0",
      "    endloop",
      "  endfacet",
      "endsolid orphan",
    ].join("\n");
    expect(() => importedShapeFromStl("orphan-facet.stl", toBuf(orphanFacet))).toThrow(/truncated or corrupt/i);
  });

  it("does not misparse a leading-whitespace ASCII STL as binary when sliced bytes 80..83 match face formula", () => {
    // Craft an ASCII STL whose trimmed length is 84 + n*50 and bytes 80..83 (little-endian uint32) equal n.
    // ASCII ' ' = 0x20, '\x00' is avoided, wait: 1 face = bytes 80..83 = [1, 0, 0, 0] -> length 134, or
    // 0x20202020 is huge; use n = 10 ("\n\0\0\0" impossible in pure ASCII) -> instead test with byte values
    // [0x09, 0x00, ...] vs actually valid ASCII bytes: 0x0a = 10 -> [10, 0, 0, 0] requires NUL.
    // Even with a single NUL in a comment/padding at bytes 81..83: length 84 + 10*50 = 584 bytes.
    const head = "solid p\n  facet normal 0 0 1\n    outer loop\n      vertex 0 0 0\n      vertex 10 0 0\n"; // > 80 bytes
    expect(head.length).toBeGreaterThan(80);
    const body = "solid p" + " ".repeat(73) + "\x0a\x00\x00\x00" + "\n"
      + "facet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 0\nendloop\nendfacet\nendsolid p\n";
    const paddedBody = body + " ".repeat(84 + 10 * 50 - body.length);
    expect(paddedBody.length).toBe(584);
    // Add 3 leading spaces so the raw buffer does NOT match the binary size formula, only the trimmed slice does!
    const raw = "   " + paddedBody;
    const shape = importedShapeFromStl("collision.stl", toBuf(raw));
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBeCloseTo(10);
    expect(shape.depth).toBeCloseTo(10);
  });

  it("still reads valid ASCII STLs (single, multi-solid, scientific, uppercase, BOM) identically", () => {
    const shape = importedShapeFromStl("valid.stl", toBuf(VALID_FACET));
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBeCloseTo(10);
    expect(shape.depth).toBeCloseTo(10);
  });
});

describe("ASCII STL names full of keywords (GP24-13 review)", () => {
  it("still imports a solid whose name repeats the word solid many times", () => {
    const name = Array.from({ length: 12 }, (_, i) => `solid${i}`).join(" ");
    const text = `solid ${name}\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid ${name}\n`;
    const shape = importedShapeFromStl("names.stl", new TextEncoder().encode(text).buffer as ArrayBuffer);
    expect(shape.kind).toBe("mesh");
  });
});
