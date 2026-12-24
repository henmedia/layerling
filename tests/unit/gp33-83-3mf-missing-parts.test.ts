// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importModelFiles } from "@/lib/modelImport";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import { t } from "@/lib/i18n";

/* A 3MF that refers to a part it does not hold: the part was left out without a word. */
const FACES = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
const corners = [[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0], [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10]];
const mesh = `<mesh><vertices>${corners.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("")}</vertices><triangles>${FACES.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("")}</triangles></mesh>`;
const model = (resources: string, items: string) => `<?xml version="1.0"?>\n<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"><resources>${resources}</resources><build>${items}</build></model>`;
const file = (resources: string, items: string, more: Record<string, string> = {}) =>
  zipSync(Object.fromEntries(Object.entries({ "3D/3dmodel.model": model(resources, items), ...more }).map(([path, text]) => [path, strToU8(text)]))).slice().buffer as ArrayBuffer;
const cube = `<object id="1" type="model">${mesh}</object>`;
const box = `<item objectid="1"/>`;

describe("a 3MF that refers to parts it does not hold (gp33-83)", () => {
  it.each([
    ["an item whose object is missing", file(cube, `${box}<item objectid="7"/>`), 1],
    ["an item whose file is missing", file(cube, `${box}<item objectid="7" p:path="/3D/Objects/lost.model"/>`), 1],
    ["a component whose object is missing", file(`${cube}<object id="2" type="model"><components><component objectid="1"/><component objectid="7"/></components></object>`, `<item objectid="2"/>`), 1],
    ["a component whose file is missing", file(`${cube}<object id="2" type="model"><components><component objectid="1"/><component objectid="7" p:path="/3D/Objects/lost.model"/></components></object>`, `<item objectid="2"/>`), 1],
    ["an object missing in another file of the package", file(cube, `${box}<item objectid="7" p:path="/3D/Objects/a.model"/>`, { "3D/Objects/a.model": model(cube, "") }), 1],
    ["one missing part placed three times, and another", file(cube, `${box}${`<item objectid="7"/>`.repeat(3)}<item objectid="8"/>`), 2],
  ])("%s: counted, and the rest comes in", async (_name, buffer, count) => {
    const read = importedShapesFrom3mf("kit.3mf", buffer);
    expect(read.missingParts).toBe(count);
    expect(read.shapes[0]).toMatchObject({ width: 10, depth: 10, height: 10 });
    const imported = await importModelFiles([new File([buffer], "kit.3mf")]);
    expect(imported?.failures).toEqual([]);
    expect(imported?.shapes).toHaveLength(1);
    expect(imported?.notes).toContain(t("status.import3mfMissingParts", { name: "kit.3mf", count }));
  });

  it("says nothing for a whole file, nor for a support that is left out on purpose", async () => {
    for (const buffer of [file(cube, box), file(`${cube}<object id="2" type="support">${mesh}</object>`, `${box}<item objectid="2"/>`)]) {
      expect(importedShapesFrom3mf("kit.3mf", buffer).missingParts).toBe(0);
      expect((await importModelFiles([new File([buffer], "kit.3mf")]))?.notes).toEqual([]);
    }
  });

  it("a saved design that reads its file again gets the same body", () => {
    expect(importedShapeFrom3mf("kit.3mf", file(cube, `${box}<item objectid="7"/>`)).importedMesh?.positions)
      .toEqual(importedShapeFrom3mf("kit.3mf", file(cube, box)).importedMesh?.positions);
  });
});
