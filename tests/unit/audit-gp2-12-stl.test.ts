import { describe, expect, it } from "vitest";
import { importedShapeFromStl } from "@/lib/stlImport";

const ASCII_TRIANGLE = `solid tri
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 20 5
    endloop
  endfacet
endsolid tri
`;

function toArrayBuffer(text: string, prefixBytes: number[] = []): ArrayBuffer {
  const encoded = new TextEncoder().encode(text);
  const out = new Uint8Array(prefixBytes.length + encoded.byteLength);
  out.set(prefixBytes, 0);
  out.set(encoded, prefixBytes.length);
  return out.buffer;
}

describe("audit gp2-12: ASCII STL leading whitespace/BOM and uppercase keywords", () => {
  it("reads an ASCII STL preceded by more than 4 whitespace characters", () => {
    const baseline = importedShapeFromStl("tri.stl", toArrayBuffer(ASCII_TRIANGLE));
    const padded = importedShapeFromStl("tri.stl", toArrayBuffer(`        \n\t${ASCII_TRIANGLE}`));
    expect(padded.width).toBeCloseTo(baseline.width, 6);
    expect(padded.depth).toBeCloseTo(baseline.depth, 6);
    expect(padded.height).toBeCloseTo(baseline.height, 6);
    expect(padded.importedMesh?.triangleCount).toBe(1);
  });

  it("reads an ASCII STL preceded by UTF-8 BOM and whitespace", () => {
    const shape = importedShapeFromStl("tri.stl", toArrayBuffer(`   ${ASCII_TRIANGLE}`, [0xef, 0xbb, 0xbf]));
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBeCloseTo(10, 6);
  });

  it("reads an ASCII STL written with uppercase keywords", () => {
    const upper = ASCII_TRIANGLE.toUpperCase();
    const shape = importedShapeFromStl("upper.stl", toArrayBuffer(upper));
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBeCloseTo(10, 6);
    expect(shape.depth).toBeCloseTo(20, 6);
    expect(shape.height).toBeCloseTo(5, 6);
  });

  it("still rejects a truncated binary STL that does not start with solid", () => {
    const buf = new ArrayBuffer(84);
    const view = new DataView(buf);
    view.setUint32(80, 10, true);
    expect(() => importedShapeFromStl("bad.stl", buf)).toThrow(/truncated or corrupt/i);
  });
});
