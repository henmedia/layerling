import { describe, expect, it } from "vitest";
import { exportMeshesToObj, exportMeshesToObjBytes } from "@/lib/objExport";
import { exportMeshesToStl, exportTriangleSoupsToStl } from "@/lib/stlExport";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { localizedError } from "@/lib/userErrors";
import { setLanguage } from "@/lib/i18n";

const UNIT_TRIANGLE = {
  name: "Tri",
  vertices: [[0, 0, 0], [10, 0, 0], [0, 10, 0]] as [number, number, number][],
  faces: [[0, 1, 2]] as [number, number, number][],
};

describe("audit gp19-30: empty STL and OBJ exports refuse cleanly", () => {
  it("refuses empty STL meshes and triangle soups", () => {
    expect(() => exportMeshesToStl([])).toThrow(/STL export needs at least one body/i);
    expect(() => exportMeshesToStl([{ vertices: [], faces: [] }])).toThrow(/STL export needs at least one body/i);
    expect(() => exportTriangleSoupsToStl([])).toThrow(/STL export needs at least one body/i);
    expect(() => exportTriangleSoupsToStl([{ positions: new Float64Array(0) }])).toThrow(/STL export needs at least one body/i);
  });

  it("refuses empty or degenerate OBJ exports", () => {
    expect(() => exportMeshesToObj([])).toThrow(/OBJ export needs at least one body/i);
    expect(() => exportMeshesToObjBytes([])).toThrow(/OBJ export needs at least one body/i);
    expect(() => exportMeshesToObj([{ name: "Empty", vertices: [], faces: [] }])).toThrow(/OBJ export needs at least one body/i);
    expect(() => exportMeshesToObjBytes([{ name: "Empty", vertices: [], faces: [] }])).toThrow(/OBJ export needs at least one body/i);
    // Degenerate triangle (collapsed vertices) welds to 0 faces
    expect(() => exportMeshesToObj([{ name: "Degenerate", vertices: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], faces: [[0, 1, 2]] }])).toThrow(/OBJ export needs at least one body/i);
  });

  it("localizes empty STL, OBJ and 3MF export errors", () => {
    setLanguage("de");
    try {
      expect(localizedError("STL export needs at least one body with triangles")).toBe("Für den STL-Export braucht es mindestens einen Körper mit Dreiecken.");
      expect(localizedError("OBJ export needs at least one body with triangles")).toBe("Für den OBJ-Export braucht es mindestens einen Körper mit Dreiecken.");
      expect(localizedError("3MF export needs at least one body with triangles")).toBe("Für den 3MF-Export braucht es mindestens einen Körper mit Dreiecken.");
    } finally {
      setLanguage("en");
    }
    expect(localizedError("STL export needs at least one body with triangles")).toBe("STL export needs at least one body with triangles.");
    expect(localizedError("OBJ export needs at least one body with triangles")).toBe("OBJ export needs at least one body with triangles.");
  });

  it("keeps non-empty STL, OBJ and 3MF exports working", () => {
    const stl = exportMeshesToStl([UNIT_TRIANGLE]);
    expect(stl.byteLength).toBe(84 + 50);
    const obj = exportMeshesToObj([UNIT_TRIANGLE]);
    expect(obj).toContain("o Tri\n");
    expect(obj).toContain("f 1 2 3\n");
    expect(new TextDecoder().decode(exportMeshesToObjBytes([UNIT_TRIANGLE]))).toBe(obj);
    expect(exportMeshesTo3mf([UNIT_TRIANGLE]).byteLength).toBeGreaterThan(0);
  });
});
