// @vitest-environment jsdom
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportMeshesTo3mf, type ThreeMfExportMesh } from "@/lib/threemfExport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

function unitCube(name: string, color = "#ff0000"): ThreeMfExportMesh {
  const corners: [number, number, number][] = [
    [0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0],
    [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10],
  ];
  const quads = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [2, 6, 7, 3], [1, 5, 6, 2], [0, 3, 7, 4]];
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const [a, b, c, d] of quads) {
    for (const tri of [[a, b, c], [a, c, d]]) {
      faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
      tri.forEach((ci) => vertices.push(corners[ci]));
    }
  }
  return { name, color, vertices, faces };
}

describe("audit gp17-05: 3MF XML 1.0 non-character escaping", () => {
  it("strips XML 1.0 disallowed U+FFFE and U+FFFF from object names and title so 3MF parses and re-imports cleanly", () => {
    const bytes = exportMeshesTo3mf(
      [unitCube("Part\uFFFEOne\uFFFF")],
      { title: "Title\uFFFE\uFFFF" },
    );
    const modelXml = strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
    const doc = new DOMParser().parseFromString(modelXml, "application/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(modelXml).toContain('name="PartOne"');
    expect(modelXml).toContain('<metadata name="Title">Title</metadata>');

    const imported = importedShapesFrom3mf("test.3mf", bytes.buffer as ArrayBuffer, { keepPosition: true });
    expect(imported.shapes).toHaveLength(1);
    expect(imported.shapes[0].importedMesh?.triangleCount).toBe(12);
  });

  it("keeps normal XML-special and Unicode names intact", () => {
    const bytes = exportMeshesTo3mf(
      [unitCube(`A & B <C> "D" 日本語 🚀`)],
      { title: `Scene & "1"` },
    );
    const modelXml = strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
    const doc = new DOMParser().parseFromString(modelXml, "application/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.querySelector("object")?.getAttribute("name")).toBe(`A & B <C> "D" 日本語 🚀`);
    expect(doc.querySelector('metadata[name="Title"]')?.textContent).toBe(`Scene & "1"`);
  });
});
