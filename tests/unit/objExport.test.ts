import { describe, expect, it } from "vitest";
import { exportMeshesToObj, exportMeshesToObjBytes, type ObjExportMesh } from "@/lib/objExport";

function duplicatedTetrahedron(): ObjExportMesh {
  const a: [number, number, number] = [0, 0, 0];
  const b: [number, number, number] = [10, 0, 0];
  const c: [number, number, number] = [0, 10, 0];
  const d: [number, number, number] = [0, 0, 10];
  return {
    name: "closed_tetrahedron",
    vertices: [a, c, b, a, b, d, b, c, d, c, a, d],
    faces: [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]],
  };
}

describe("OBJ export", () => {
  it("writes Z-up coordinates, as slicers read an OBJ, and says so in the header (#541)", () => {
    const obj = exportMeshesToObj([duplicatedTetrahedron()]);
    const vertices = obj.split("\n").filter((line) => line.startsWith("v "));

    // The editor's point (0, 0, 10) lies 10 mm to the front; in Z up that is Y = -10, and the
    // editor's height (0, 10, 0) becomes Z.
    expect(vertices).toContain("v 0 -10 0");
    expect(vertices).toContain("v 0 0 10");
    expect(obj).toContain("# Z-up");
    expect(obj).not.toContain("# Y-up");
  });

  it("ends the file with a line break, or Bambu Studio drops the last triangle (Issue #2435)", () => {
    const obj = exportMeshesToObj([duplicatedTetrahedron()]);
    expect(obj).toMatch(/\nf \d+ \d+ \d+\n$/);
    expect(new TextDecoder().decode(exportMeshesToObjBytes([duplicatedTetrahedron()]))).toBe(obj);
  });

  it("welds coincident triangle vertices so a closed mesh has no boundary edges", () => {
    const obj = exportMeshesToObj([duplicatedTetrahedron()]);
    const vertices = obj.split("\n").filter((line) => line.startsWith("v "));
    const faces = obj.split("\n").filter((line) => line.startsWith("f "));
    const edgeUse = new Map<string, number>();

    faces.forEach((line) => {
      const [a, b, c] = line.slice(2).trim().split(/\s+/).map(Number);
      [[a, b], [b, c], [c, a]].forEach(([start, end]) => {
        const key = start < end ? `${start}:${end}` : `${end}:${start}`;
        edgeUse.set(key, (edgeUse.get(key) ?? 0) + 1);
      });
    });

    expect(vertices).toHaveLength(4);
    expect(faces).toHaveLength(4);
    expect([...edgeUse.values()].every((count) => count === 2)).toBe(true);
  });

  it("writes the body colour as a vertex colour", () => {
    // Discussion #79: OrcaSlicer und Bambu Studio lesen `v x y z r g b`.
    const obj = exportMeshesToObj([
      { ...duplicatedTetrahedron(), name: "Platte", color: "#ff8000" },
      { ...duplicatedTetrahedron(), name: "Ohne", color: "orange" },
    ]);
    const lines = obj.split("\n");
    const first = lines.slice(lines.indexOf("o Platte") + 1).find((line) => line.startsWith("v "));
    const second = lines.slice(lines.indexOf("o Ohne") + 1).find((line) => line.startsWith("v "));
    expect(first?.split(" ").slice(4)).toEqual(["1", "0.502", "0"]);
    expect(second?.split(" ")).toHaveLength(4);
    expect(obj).not.toMatch(/mtllib|usemtl/);
  });
});

describe("OBJ export with a colour per face (#153)", () => {
  it("colours each point after a face that uses it", () => {
    const mesh = duplicatedTetrahedron();
    const obj = exportMeshesToObj([{ ...mesh, color: "#00ff00", faceColors: ["#ff0000", "#ff0000", "#0000ff", "#0000ff"] }]);
    const colours = obj.split("\n").filter((line) => line.startsWith("v ")).map((line) => line.split(" ").slice(4).join(" "));
    expect(colours).toContain("1 0 0");
    expect(colours.every((colour) => colour === "1 0 0" || colour === "0 0 1")).toBe(true);
  });
});
