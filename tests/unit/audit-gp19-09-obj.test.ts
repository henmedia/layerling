import { describe, expect, it } from "vitest";
import { importedShapeFromObj } from "@/lib/objImport";

describe("audit gp19-09: foreign OBJ files", () => {
  it("joins backslash line continuations on LF and CRLF", () => {
    const lf = [
      "v 0 0 0", "v 10 0 0", "v 10 10 0", "v 0 10 0",
      "f 1 2 \\",
      "  3 4",
    ].join("\n");
    const lfShape = importedShapeFromObj("lf.obj", lf);
    expect(lfShape.importedMesh?.triangleCount).toBe(2);
    expect(lfShape.width).toBe(10);
    expect(lfShape.height).toBe(10);

    const crlf = "v 0 0 0\r\nv 10 \\\r\n 0 0\r\nv 0 10 0\r\nf 1 2 3\r\n";
    const crlfShape = importedShapeFromObj("crlf.obj", crlf);
    expect(crlfShape.importedMesh?.triangleCount).toBe(1);
    expect(crlfShape.width).toBe(10);
  });

  it("does not treat a trailing backslash inside a comment as a continuation", () => {
    const src = "# comment \\\nv 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3\n";
    const shape = importedShapeFromObj("comment.obj", src);
    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(shape.width).toBe(10);
  });

  it("keeps main parseInt index reading for float/scientific tokens and rejects tokens without a leading digit", () => {
    const triFloat = importedShapeFromObj("float.obj", "v 0 0 0\nv 10 0 0\nv 0 10 0\nf 1.0 2.0 3.0");
    expect(triFloat.importedMesh?.triangleCount).toBe(1);
    expect(triFloat.width).toBe(10);

    const triSci = importedShapeFromObj(
      "sci.obj",
      "v 0 0 0\nv 10 0 0\nv 0 10 0\nf 1.000000000000000000e+00 2.000000000000000000e+00 3.000000000000000000e+00",
    );
    expect(triSci.importedMesh?.triangleCount).toBe(1);
    expect(triSci.width).toBe(10);

    for (const face of ["f abc 2 3", "f .5 2 3", "f + 2 3", "f 0 2 3"]) {
      expect(() => importedShapeFromObj("bad.obj", `v 0 0 0\nv 10 0 0\nv 0 10 0\n${face}`), face).toThrow(/invalid vertex index/i);
    }
  });

  it("does not swallow following statements after trailing backslashes on mtllib, o, or complete v lines", () => {
    const mtllib = "mtllib C:\\models\\\nv 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3\n";
    const mtllibShape = importedShapeFromObj("mtllib.obj", mtllib);
    expect(mtllibShape.importedMesh?.triangleCount).toBe(1);
    expect(mtllibShape.width).toBe(10);

    const objLine = "o part\\\nv 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3\n";
    const objShape = importedShapeFromObj("part.obj", objLine);
    expect(objShape.importedMesh?.triangleCount).toBe(1);
    expect(objShape.width).toBe(10);

    const vLine = "v 0 0 0 \\\nv 10 0 0\nv 0 10 0\nf 1 2 3\n";
    const vShape = importedShapeFromObj("vline.obj", vLine);
    expect(vShape.importedMesh?.triangleCount).toBe(1);
    expect(vShape.width).toBe(10);

    const multi = [
      "v 0 0 0", "v 10 0 0", "v 10 10 0", "v 0 10 0",
      "f 1 \\",
      "  2 \\",
      "  3 \\",
      "  4",
    ].join("\n");
    const multiShape = importedShapeFromObj("multi.obj", multi);
    expect(multiShape.importedMesh?.triangleCount).toBe(2);
  });
});
