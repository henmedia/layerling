import { describe, expect, it } from "vitest";
import { importedShapeFromStl } from "@/lib/stlImport";

function toBuf(text: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(text);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe("audit gp19-09: foreign STL files", () => {
  it("lowercases uppercase ENDSOLID glued to a name even when solid starts lowercase", () => {
    const stl = [
      "solid part",
      "  facet normal 0 0 1",
      "    outer loop",
      "      vertex 0 0 0",
      "      vertex 10 0 0",
      "      vertex 0 10 5",
      "    endloop",
      "  endfacet",
      "ENDSOLIDPART",
      "",
    ].join("\n");
    const shape = importedShapeFromStl("glued.stl", toBuf(stl));
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBe(10);
    expect(shape.depth).toBe(10);
    expect(shape.height).toBe(5);
  });
});
