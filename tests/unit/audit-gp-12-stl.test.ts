import { describe, expect, it } from "vitest";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { exportMeshesToStl } from "@/lib/stlExport";
import { importedShapeFromStl, importedShapeFromTriangleSoup } from "@/lib/stlImport";

function oldBinaryStlImport(fileName: string, buffer: ArrayBuffer, yUp = false) {
  const loader = new STLLoader();
  const rawGeometry = loader.parse(buffer);
  const geometry = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry;
  const position = geometry.getAttribute("position");
  const rawPositions = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    rawPositions[i * 3] = x;
    rawPositions[i * 3 + 1] = yUp ? y : z;
    rawPositions[i * 3 + 2] = yUp ? z : -y;
  }
  if (geometry !== rawGeometry) geometry.dispose();
  rawGeometry.dispose();
  return importedShapeFromTriangleSoup(fileName, rawPositions, undefined, "stl");
}

function makeBinaryStl(triangles: number, headerText = "Binary STL"): ArrayBuffer {
  const buffer = new ArrayBuffer(84 + triangles * 50);
  const bytes = new Uint8Array(buffer);
  bytes.set(new TextEncoder().encode(headerText).subarray(0, 80));
  const view = new DataView(buffer);
  view.setUint32(80, triangles, true);
  for (let i = 0; i < triangles; i += 1) {
    const start = 84 + i * 50;
    const x = (i % 100) * 0.5;
    const y = Math.floor(i / 100) * 0.5;
    view.setFloat32(start + 12, x, true);
    view.setFloat32(start + 16, y, true);
    view.setFloat32(start + 20, 0, true);
    view.setFloat32(start + 24, x + 0.4, true);
    view.setFloat32(start + 28, y, true);
    view.setFloat32(start + 32, 0, true);
    view.setFloat32(start + 36, x, true);
    view.setFloat32(start + 40, y + 0.4, true);
    view.setFloat32(start + 44, 1.25, true);
  }
  return buffer;
}

describe("audit gp-12: STL import validation & direct binary reader", () => {
  it("rejects empty, short, and truncated/corrupt binary STL buffers cleanly without RangeError or OOM", () => {
    expect(() => importedShapeFromStl("empty.stl", new ArrayBuffer(0))).toThrow(/empty/i);
    expect(() => importedShapeFromStl("short.stl", new ArrayBuffer(20))).toThrow(/empty/i);

    // 100-byte binary file claiming 0xFFFFFFFF faces (would OOM STLLoader.parseBinary)
    const corrupt = new ArrayBuffer(100);
    new DataView(corrupt).setUint32(80, 0xffffffff, true);
    expect(() => importedShapeFromStl("corrupt.stl", corrupt)).toThrow(/truncated or corrupt/i);

    // Binary file claiming 10 faces but only having bytes for 2
    const truncated = new ArrayBuffer(84 + 2 * 50);
    new DataView(truncated).setUint32(80, 10, true);
    expect(() => importedShapeFromStl("truncated.stl", truncated)).toThrow(/truncated or corrupt/i);
  });

  it("matches STLLoader bit-for-bit on binary Z-up and Y-up STLs", () => {
    const stl = exportMeshesToStl([
      {
        vertices: [
          [0, 0, 0], [10, 0, 0], [10, 5, 0], [0, 5, 0],
          [0, 0, 8], [10, 0, 8], [10, 5, 8], [0, 5, 8],
        ],
        faces: [
          [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
          [0, 4, 5], [0, 5, 1], [2, 6, 7], [2, 7, 3],
          [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2],
        ],
      },
    ]);
    for (const yUp of [false, true]) {
      const oldShape = oldBinaryStlImport("box.stl", stl, yUp);
      const newShape = importedShapeFromStl("box.stl", stl, { yUp });
      expect(newShape.width).toBe(oldShape.width);
      expect(newShape.depth).toBe(oldShape.depth);
      expect(newShape.height).toBe(oldShape.height);
      expect(newShape.importedMesh?.triangleCount).toBe(oldShape.importedMesh?.triangleCount);
      expect(newShape.importedMesh?.positions).toEqual(oldShape.importedMesh?.positions);
    }
  });

  it("still reads ASCII STLs with UTF-8 BOM", () => {
    const ascii = "\uFEFFsolid tri\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 5\nendloop\nendfacet\nendsolid tri\n";
    const bytes = new TextEncoder().encode(ascii);
    const shape = importedShapeFromStl("tri.stl", bytes.buffer as ArrayBuffer);
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBe(10);
    expect(shape.depth).toBe(10);
    expect(shape.height).toBe(5);
  });

  it("reads a 100k-triangle binary STL identically to STLLoader", () => {
    const big = makeBinaryStl(100_000);
    const oldShape = oldBinaryStlImport("big.stl", big, false);
    const newShape = importedShapeFromStl("big.stl", big);
    expect(newShape.importedMesh?.triangleCount).toBe(100_000);
    expect(newShape.width).toBe(oldShape.width);
    expect(newShape.depth).toBe(oldShape.depth);
    expect(newShape.height).toBe(oldShape.height);
    expect(newShape.importedMesh?.positions.length).toBe(oldShape.importedMesh?.positions.length);
    for (let i = 0; i < 900; i += 1) {
      expect(newShape.importedMesh?.positions[i]).toBe(oldShape.importedMesh?.positions[i]);
    }
  });
});
