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

  it("rejects trailing garbage characters in OBJ face indices", () => {
    expect(() => importedShapeFromObj("bad.obj", "v 0 0 0\nv 10 0 0\nv 0 10 0\nf 1abc 2 3")).toThrow(/invalid vertex index/i);
  });
});
