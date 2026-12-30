import { describe, expect, it } from "vitest";
import { exportMeshesToStl } from "@/lib/stlExport";
import { importedShapeFromStl } from "@/lib/stlImport";

function unitBoxStl(headerPrefix: string, trailingBytes = 0, spacePadHeader = false) {
  const vertices: [number, number, number][] = [
    [0, 0, 0], [20, 0, 0], [20, 0, 30], [0, 0, 30],
    [0, 10, 0], [20, 10, 0], [20, 10, 30], [0, 10, 30],
  ];
  const faces: [number, number, number][] = [
    [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
    [0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6],
    [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4],
  ];
  const base = exportMeshesToStl([{ vertices, faces }]);
  const out = new ArrayBuffer(base.byteLength + trailingBytes);
  const bytes = new Uint8Array(out);
  bytes.set(new Uint8Array(base));
  bytes.fill(spacePadHeader ? 0x20 : 0x00, 0, 80);
  const hdr = new TextEncoder().encode(headerPrefix);
  bytes.set(hdr.subarray(0, 80), 0);
  return out;
}

describe("audit gp44-03: binary STL with 'solid' header and trailing bytes", () => {
  it("reads a binary STL whose header starts with 'solid' even when trailing padding bytes are present", () => {
    for (const [header, pad, spacePad] of [
      ["solid exported-binary", 0, false],
      ["solid exported-binary", 4, false],
      ["solid exported-binary", 128, true],
      ["solid layerling\n", 8, false],
    ] as const) {
      const shape = importedShapeFromStl("part.stl", unitBoxStl(header, pad, spacePad));
      expect(shape.width).toBeCloseTo(20, 4);
      expect(shape.height).toBeCloseTo(10, 4);
      expect(shape.depth).toBeCloseTo(30, 4);
      expect(shape.importedMesh?.triangleCount).toBe(12);
    }
  });

  it("still reads normal ASCII STLs starting with 'solid' and rejects truncated binary STLs", () => {
    const ascii = new TextEncoder().encode(
      "solid box\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 20 0\nendloop\nendfacet\nendsolid box\n",
    );
    const shape = importedShapeFromStl("ascii.stl", ascii.buffer.slice(ascii.byteOffset, ascii.byteOffset + ascii.byteLength));
    expect(shape.width).toBeCloseTo(10, 4);
    expect(shape.depth).toBeCloseTo(20, 4);

    const truncated = unitBoxStl("binary", 0).slice(0, 120);
    expect(() => importedShapeFromStl("cut.stl", truncated)).toThrow(/truncated or corrupt/i);
  });
});
