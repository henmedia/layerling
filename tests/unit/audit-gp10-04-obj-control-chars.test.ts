import { describe, expect, it } from "vitest";
import { exportMeshesToObj, exportMeshesToObjBytes, type ObjExportMesh } from "@/lib/objExport";

function unitTri(name: string): ObjExportMesh {
  return {
    name,
    color: "#336699",
    vertices: [[0, 0, 0], [10, 0, 0], [0, 10, 0]],
    faces: [[0, 1, 2]],
  };
}

describe("audit-gp10-04: OBJ object name control characters", () => {
  it("strips NUL and other C0/DEL control characters from object names", () => {
    const obj = exportMeshesToObj([unitTri("box\x00\x01\x07\x0b\x0c\x1f\x7f\tname\r\nline2")]);
    const oLine = obj.split("\n").find((l) => l.startsWith("o ")) ?? "";
    expect(oLine).toBe("o box name line2");
    expect(/[\u0000-\u001f\u007f]/.test(oLine)).toBe(false);
    expect(new TextDecoder().decode(exportMeshesToObjBytes([unitTri("box\x00\x01\x07\x0b\x0c\x1f\x7f\tname\r\nline2")]))).toBe(obj);
  });

  it("falls back to shape when name contains only control characters", () => {
    const obj = exportMeshesToObj([unitTri("\x00\x01\x07\x1f\x7f")]);
    const oLine = obj.split("\n").find((l) => l.startsWith("o ")) ?? "";
    expect(oLine).toBe("o shape");
  });

  it("keeps ordinary names byte-for-byte identical", () => {
    const obj = exportMeshesToObj([unitTri("Bracket (left) ÄÖÜ")]);
    const oLine = obj.split("\n").find((l) => l.startsWith("o ")) ?? "";
    expect(oLine).toBe("o Bracket (left) ÄÖÜ");
  });
});
