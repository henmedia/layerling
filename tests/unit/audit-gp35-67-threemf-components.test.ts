// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { localizedError } from "@/lib/userErrors";

function zip3mf(xml: string): ArrayBuffer {
  const zipped = zipSync({ "3D/3dmodel.model": strToU8(xml) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

const cubeMesh = (x0: number, y0: number, z0: number, s: number) => {
  const verts = [
    [x0, y0, z0], [x0 + s, y0, z0], [x0 + s, y0 + s, z0], [x0, y0 + s, z0],
    [x0, y0, z0 + s], [x0 + s, y0, z0 + s], [x0 + s, y0 + s, z0 + s], [x0, y0 + s, z0 + s],
  ].map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const tris = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ].map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("");
  return `<mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh>`;
};

const model = (resources: string, build: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${resources}</resources><build>${build}</build></model>`;

describe("Audit gp35-67: 3MF cyclic components and zero-scale transforms", () => {
  it("rejects self-referential, mutual, and fanout cyclic components instead of duplicating geometry", () => {
    const selfCycleWithSibling = model(
      `<object id="1" type="model">${cubeMesh(0, 0, 0, 10)}</object>`
      + `<object id="2" type="model"><components><component objectid="1"/><component objectid="2" transform="1 0 0 0 1 0 0 0 1 20 0 0"/></components></object>`,
      `<item objectid="2"/>`,
    );
    const mutualCycleWithSibling = model(
      `<object id="1" type="model">${cubeMesh(0, 0, 0, 10)}</object>`
      + `<object id="2" type="model"><components><component objectid="1"/><component objectid="3"/></components></object>`
      + `<object id="3" type="model"><components><component objectid="2"/></components></object>`,
      `<item objectid="2"/>`,
    );
    const fanoutCycle = model(
      `<object id="1" type="model"><components><component objectid="1"/><component objectid="1"/></components></object>`,
      `<item objectid="1"/>`,
    );

    for (const [label, xml] of [
      ["selfCycleWithSibling", selfCycleWithSibling],
      ["mutualCycleWithSibling", mutualCycleWithSibling],
      ["fanoutCycle", fanoutCycle],
    ] as const) {
      const started = performance.now();
      let errMsg = "";
      try {
        importedShapesFrom3mf(`${label}.3mf`, zip3mf(xml));
      } catch (e) {
        errMsg = e instanceof Error ? e.message : String(e);
      }
      expect(errMsg, label).toMatch(/^3MF .*cyclic/i);
      expect(localizedError(errMsg), label).not.toBe(errMsg);
      expect(performance.now() - started, label).toBeLessThan(200);
    }
  });

  it("still imports valid shared diamond DAG components identically", () => {
    const diamond = model(
      `<object id="1" type="model">${cubeMesh(0, 0, 0, 10)}</object>`
      + `<object id="2" type="model"><components><component objectid="1"/><component objectid="1" transform="1 0 0 0 1 0 0 0 1 20 0 0"/></components></object>`
      + `<object id="3" type="model"><components><component objectid="2"/><component objectid="2" transform="1 0 0 0 1 0 0 0 1 0 20 0"/></components></object>`,
      `<item objectid="3"/>`,
    );
    const res = importedShapesFrom3mf("diamond.3mf", zip3mf(diamond));
    expect(res.shapes).toHaveLength(1);
    expect(res.shapes[0].importedMesh?.triangleCount).toBe(48);
    expect(res.shapes[0].width).toBeCloseTo(30, 4);
    expect(res.shapes[0].depth).toBeCloseTo(30, 4);
    expect(res.shapes[0].height).toBeCloseTo(10, 4);
  });

  it("ignores a zero-scale or line-collapsed sibling component instead of stretching the bounding box", () => {
    const zeroSibling = model(
      `<object id="1" type="model">${cubeMesh(50, 50, 50, 10)}</object>`
      + `<object id="2" type="model"><components><component objectid="1"/><component objectid="1" transform="0 0 0 0 0 0 0 0 0 0 0 0"/></components></object>`,
      `<item objectid="2"/>`,
    );
    const res = importedShapesFrom3mf("zero-sibling.3mf", zip3mf(zeroSibling));
    expect(res.shapes).toHaveLength(1);
    expect(res.shapes[0].width).toBeCloseTo(10, 4);
    expect(res.shapes[0].depth).toBeCloseTo(10, 4);
    expect(res.shapes[0].height).toBeCloseTo(10, 4);
    expect(res.shapes[0].importedMesh?.triangleCount).toBe(12);

    // A zero-scale component alone still fails cleanly as empty geometry.
    const zeroAlone = model(
      `<object id="1" type="model">${cubeMesh(0, 0, 0, 10)}</object>`
      + `<object id="2" type="model"><components><component objectid="1" transform="0 0 0 0 0 0 0 0 0 0 0 0"/></components></object>`,
      `<item objectid="2"/>`,
    );
    expect(() => importedShapesFrom3mf("zero-alone.3mf", zip3mf(zeroAlone))).toThrow(/no readable geometry/i);

    // A flat 2D projection (rank 2, scale Z=0) still keeps its planar area and imports cleanly.
    const flatSheet = model(
      `<object id="1" type="model">${cubeMesh(0, 0, 0, 10)}</object>`
      + `<object id="2" type="model"><components><component objectid="1" transform="1 0 0 0 1 0 0 0 0 0 0 0"/></components></object>`,
      `<item objectid="2"/>`,
    );
    const flatRes = importedShapesFrom3mf("flat-sheet.3mf", zip3mf(flatSheet));
    expect(flatRes.shapes[0].width).toBeCloseTo(10, 4);
    expect(flatRes.shapes[0].depth).toBeCloseTo(10, 4);
  });
});
