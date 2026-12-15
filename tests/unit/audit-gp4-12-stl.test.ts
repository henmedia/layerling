import { afterEach, describe, expect, it, vi } from "vitest";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { importedShapeFromStl } from "@/lib/stlImport";

function toArrayBuffer(text: string, bom = false): ArrayBuffer {
  const encoded = new TextEncoder().encode(text);
  const bytes = new Uint8Array((bom ? 3 : 0) + encoded.length);
  if (bom) bytes.set([0xef, 0xbb, 0xbf]);
  bytes.set(encoded, bom ? 3 : 0);
  return bytes.buffer;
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

/** As CAD programs write it: a capital in the name, numbers with an exponent's E. */
const NAMED_STL = `solid Part1
  facet normal 0.000000E+00 0.000000E+00 1.000000E+00
    outer loop
      vertex 0.000000E+00 0.000000E+00 0.000000E+00
      vertex 1.000000E+01 0.000000E+00 0.000000E+00
      vertex 0.000000E+00 2.000000E+01 0.000000E+00
    endloop
  endfacet
  facet normal 0.000000E+00 0.000000E+00 1.000000E+00
    outer loop
      vertex 0.000000E+00 0.000000E+00 0.000000E+00
      vertex 1.000000E+01 0.000000E+00 0.000000E+00
      vertex 0.000000E+00 0.000000E+00 3.000000E+01
    endloop
  endfacet
endsolid Part1
`;

const MIXED_STL = LOWERCASE_STL.replace(/facet normal/g, "Facet Normal").replace(/vertex/g, "VERTEX").replace(/endfacet/g, "EndFacet");

afterEach(() => vi.restoreAllMocks());

describe("Audit gp4-12: an ASCII STL is handed to STLLoader as bytes, lowered only where a keyword needs it", () => {
  it("reads the same triangles as the all-lower-case file (old against new)", () => {
    const baseline = importedShapeFromStl("cube.stl", toArrayBuffer(LOWERCASE_STL)).importedMesh?.positions;
    expect(baseline?.length).toBe(18);
    for (const text of [NAMED_STL, MIXED_STL, `  \n${MIXED_STL}`, LOWERCASE_STL.replace("solid cube", "SOLID cube")]) {
      expect(importedShapeFromStl("cube.stl", toArrayBuffer(text)).importedMesh?.positions).toEqual(baseline);
      expect(importedShapeFromStl("cube.stl", toArrayBuffer(text, true)).importedMesh?.positions).toEqual(baseline);
    }
  });

  it("passes no text to STLLoader (it would copy a text into bytes once more), and a lower-case file's own buffer", () => {
    const parse = vi.spyOn(STLLoader.prototype, "parse");
    const named = toArrayBuffer(NAMED_STL);
    importedShapeFromStl("part.stl", named);
    importedShapeFromStl("part.stl", toArrayBuffer(MIXED_STL));
    expect(parse).toHaveBeenCalledTimes(2);
    expect(parse.mock.calls.every(([input]) => typeof input !== "string")).toBe(true);
    // A capital only in the name or an exponent lowers nothing: the file's buffer goes in as it is.
    expect(parse.mock.calls[0][0]).toBe(named);
  });
});
