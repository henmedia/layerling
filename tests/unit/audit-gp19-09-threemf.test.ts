// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

function zip3mf(entries: Record<string, string>): ArrayBuffer {
  const packed: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(entries)) packed[k] = strToU8(v);
  const zipped = zipSync(packed);
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

const cubeVerts = (sx: number, sy: number, sz: number) => [
  [0, 0, 0], [sx, 0, 0], [sx, sy, 0], [0, sy, 0],
  [0, 0, sz], [sx, 0, sz], [sx, sy, sz], [0, sy, sz],
].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");

const cubeTris = () => [
  [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
  [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
  [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
].map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("");

const modelXml = (body: string, unit = "millimeter", extraNs = "") => `<?xml version="1.0" encoding="UTF-8"?>
<model unit="${unit}" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"${extraNs}>
${body}
</model>`;

describe("audit gp19-09: foreign 3MF files", () => {
  it("reads production extension p:path directly on a <build><item>", () => {
    const partModel = modelXml(
      `<resources><object id="5" type="model" name="ExtPart"><mesh><vertices>${cubeVerts(10, 20, 30)}</vertices><triangles>${cubeTris()}</triangles></mesh></object></resources><build/>`,
    );
    const rootModel = modelXml(
      `<resources/><build><item p:path="/3D/Objects/part1.model" objectid="5" transform="1 0 0 0 1 0 0 0 1 100 0 0"/></build>`,
      "millimeter",
      ` xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"`,
    );
    const result = importedShapesFrom3mf(
      "prod.3mf",
      zip3mf({ "3D/3dmodel.model": rootModel, "3D/Objects/part1.model": partModel }),
      { keepPosition: true },
    );
    expect(result.shapes).toHaveLength(1);
    expect(result.shapes[0].width).toBeCloseTo(10, 4);
    expect(result.shapes[0].depth).toBeCloseTo(20, 4);
    expect(result.shapes[0].height).toBeCloseTo(30, 4);
    expect(result.shapes[0].x).toBeCloseTo(105, 4);
  });

  it("finds a non-default root model path declared in _rels/.rels", () => {
    const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/model.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;
    const model = modelXml(
      `<resources><object id="1" type="model"><mesh><vertices>${cubeVerts(10, 10, 10)}</vertices><triangles>${cubeTris()}</triangles></mesh></object></resources><build><item objectid="1"/></build>`,
    );
    const result = importedShapesFrom3mf("rels.3mf", zip3mf({ "_rels/.rels": rels, "3D/model.model": model }));
    expect(result.shapes).toHaveLength(1);
    expect(result.shapes[0].width).toBeCloseTo(10, 4);
  });

  it("resolves relative and percent-encoded p:path references", () => {
    const partModel = modelXml(
      `<resources><object id="5" type="model"><mesh><vertices>${cubeVerts(10, 20, 30)}</vertices><triangles>${cubeTris()}</triangles></mesh></object></resources><build/>`,
    );
    const relRoot = modelXml(
      `<resources><object id="1" type="model"><components><component p:path="Objects/part1.model" objectid="5"/></components></object></resources><build><item objectid="1"/></build>`,
      "millimeter",
      ` xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"`,
    );
    const relResult = importedShapesFrom3mf("rel.3mf", zip3mf({ "3D/3dmodel.model": relRoot, "3D/Objects/part1.model": partModel }));
    expect(relResult.shapes[0].height).toBeCloseTo(30, 4);

    const encRoot = modelXml(
      `<resources><object id="1" type="model"><components><component p:path="/3D/Objects/part%20one.model" objectid="5"/></components></object></resources><build><item objectid="1"/></build>`,
      "millimeter",
      ` xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"`,
    );
    const encResult = importedShapesFrom3mf("enc.3mf", zip3mf({ "3D/3dmodel.model": encRoot, "3D/Objects/part one.model": partModel }));
    expect(encResult.shapes[0].height).toBeCloseTo(30, 4);
  });

  it("scales units case-insensitively and after trimming whitespace", () => {
    for (const unit of ["INCH", " inch ", "Centimeter"]) {
      const expected = unit.trim().toLowerCase() === "inch" ? 25.4 : 10;
      const model = modelXml(
        `<resources><object id="1" type="model"><mesh><vertices>${cubeVerts(1, 1, 1)}</vertices><triangles>${cubeTris()}</triangles></mesh></object></resources><build><item objectid="1"/></build>`,
        unit,
      );
      const result = importedShapesFrom3mf("unit.3mf", zip3mf({ "3D/3dmodel.model": model }));
      expect(result.shapes[0].width).toBeCloseTo(expected, 4);
      expect(result.shapes[0].depth).toBeCloseTo(expected, 4);
      expect(result.shapes[0].height).toBeCloseTo(expected, 4);
    }
  });
});
