import { describe, expect, it } from "vitest";
import { importedShapeFromStl } from "@/lib/stlImport";

function toArrayBuffer(text: string, bom = false): ArrayBuffer {
  const encoded = new TextEncoder().encode(text);
  const bytes = bom ? new Uint8Array(3 + encoded.length) : encoded;
  if (bom) {
    bytes[0] = 0xef;
    bytes[1] = 0xbb;
    bytes[2] = 0xbf;
    bytes.set(encoded, 3);
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

const LOWERCASE_STL = `solid cube
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 20 0
    endloop
  endfacet
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 0 30
    endloop
  endfacet
endsolid cube
`;

describe("Audit gp3-12: stlImport mixed-case ASCII STL", () => {
  it("parses ASCII STL with lowercase solid header and uppercase FACET/VERTEX/ENDSOLID keywords", () => {
    const mixedCase = LOWERCASE_STL
      .replace(/facet/g, "FACET")
      .replace(/normal/g, "NORMAL")
      .replace(/outer loop/g, "OUTER LOOP")
      .replace(/vertex/g, "VERTEX")
      .replace(/endloop/g, "ENDLOOP")
      .replace(/endfacet/g, "ENDFACET")
      .replace(/endsolid/g, "ENDSOLID");

    const baseline = importedShapeFromStl("cube.stl", toArrayBuffer(LOWERCASE_STL));
    const parsed = importedShapeFromStl("cube.stl", toArrayBuffer(mixedCase));

    expect(parsed.importedMesh?.triangleCount).toBe(baseline.importedMesh?.triangleCount);
    expect(parsed.width).toBeCloseTo(baseline.width, 5);
    expect(parsed.depth).toBeCloseTo(baseline.depth, 5);
    expect(parsed.height).toBeCloseTo(baseline.height, 5);
    expect(parsed.importedMesh?.positions).toEqual(baseline.importedMesh?.positions);
  });

  it("matches baseline identically with UTF-8 BOM and leading whitespace without buffer.slice", () => {
    const baseline = importedShapeFromStl("cube.stl", toArrayBuffer(LOWERCASE_STL));
    const withBom = importedShapeFromStl("cube.stl", toArrayBuffer(`\n  \t${LOWERCASE_STL}`, true));

    expect(withBom.importedMesh?.triangleCount).toBe(baseline.importedMesh?.triangleCount);
    expect(withBom.importedMesh?.positions).toEqual(baseline.importedMesh?.positions);
  });
});
