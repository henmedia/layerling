// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";

function zip3mf(files: Record<string, string>): ArrayBuffer {
  const packed = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
  return packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer;
}

describe("Audit gp24-13: 3MF hostile inputs (Prusa volumes, sparse vertices, fast-block spoofing)", () => {
  it("resolves overlapping PrusaSlicer volumes in linear time with exact first-volume-wins semantics", () => {
    const verts = '<vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="0" y="0" z="10"/>';
    const triCount = 20_000;
    const tris = '<triangle v1="0" v2="1" v3="2"/>'.repeat(triCount - 1) + '<triangle v1="0" v2="1" v3="3"/>';
    const items = '<item objectid="1"/>'.repeat(10);
    const model = `<?xml version="1.0"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1"><mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh></object></resources><build>${items}</build></model>`;
    // First volume assigns extruder 2 to triangles 0..10, followed by 1000 overlapping volumes covering 0..19999 on extruder 1.
    // Old O(V * T) loop did 10 * 1000 * 20,000 = 200M writes; DSU does O(V + T) = ~210k writes.
    const vols = '<volume firstid="0" lastid="10"><metadata key="extruder" value="2"/></volume>'
      + '<volume firstid="0" lastid="19999"><metadata key="extruder" value="1"/></volume>'.repeat(1_000);
    const prusaModel = `<?xml version="1.0"?><config><object id="1">${vols}</object></config>`;
    const prusaConfig = "; filament_colour = #ff0000;#00ff00\n";
    const buf = zip3mf({
      "3D/3dmodel.model": model,
      "Metadata/Slic3r_PE_model.config": prusaModel,
      "Metadata/Slic3r_PE.config": prusaConfig,
    });

    const started = performance.now();
    const res = importedShapesFrom3mf("prusa-volumes.3mf", buf);
    const elapsed = performance.now() - started;

    // 10 items x 2 colors = 20 shapes; each item has 11 green tris and 19,989 red tris.
    expect(res.shapes).toHaveLength(20);
    const greenTris = res.shapes.filter((s) => s.color === "#00ff00").reduce((sum, s) => sum + (s.importedMesh?.triangleCount ?? 0), 0);
    const redTris = res.shapes.filter((s) => s.color === "#ff0000").reduce((sum, s) => sum + (s.importedMesh?.triangleCount ?? 0), 0);
    expect(greenTris).toBe(110);
    expect(redTris).toBe(199_890);
    expect(elapsed).toBeLessThan(1500);
  });

  it("does not re-transform thousands of unreferenced vertices on every item instance", () => {
    const manyVerts = '<vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/>'
      + '<vertex x="1" y="1" z="1"/>'.repeat(15_000);
    const items = Array.from({ length: 3_000 }, (_, i) => `<item objectid="1" transform="1 0 0 0 1 0 0 0 1 ${i * 0.01} 0 0"/>`).join("");
    const model = `<?xml version="1.0"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1"><mesh><vertices>${manyVerts}</vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources><build>${items}</build></model>`;
    const buf = zip3mf({ "3D/3dmodel.model": model });

    const started = performance.now();
    const shape = importedShapeFrom3mf("sparse-verts.3mf", buf);
    const elapsed = performance.now() - started;

    expect(shape.importedMesh?.triangleCount).toBe(3_000);
    expect(shape.width).toBeCloseTo(10 + 2999 * 0.01, 3);
    expect(elapsed).toBeLessThan(1000);
  });

  it("prevents crafted data-lyl-v / data-lyl-t attributes from hijacking another object's fast mesh blocks", () => {
    const model = `<?xml version="1.0"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>
      <object id="1"><mesh><vertices data-lyl-v="1"/><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object>
      <object id="2"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="50" y="0" z="0"/><vertex x="0" y="50" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object>
    </resources><build><item objectid="1"/></build></model>`;
    const buf = zip3mf({ "3D/3dmodel.model": model });

    expect(() => importedShapeFrom3mf("spoof-v.3mf", buf)).toThrow(/out-of-range vertex/i);

    const spoofT = `<?xml version="1.0"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>
      <object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/></vertices><triangles data-lyl-t="2"/></mesh></object>
      <object id="2"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="50" y="0" z="0"/><vertex x="0" y="50" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object>
    </resources><build><item objectid="1"/></build></model>`;
    expect(() => importedShapeFrom3mf("spoof-t.3mf", zip3mf({ "3D/3dmodel.model": spoofT }))).toThrow(/no readable geometry/i);
  });

  it("still rejects non-finite unreferenced vertices and reads normal transformed 3MFs identically", () => {
    const badVert = `<?xml version="1.0"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="NaN" y="0" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
    expect(() => importedShapeFrom3mf("bad-unreferenced.3mf", zip3mf({ "3D/3dmodel.model": badVert }))).toThrow(/non-finite vertex/i);

    const normal = `<?xml version="1.0"?><model unit="centimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="2" y="0" z="0"/><vertex x="0" y="3" z="0"/><vertex x="0" y="0" z="4"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/><triangle v1="0" v2="2" v3="3"/><triangle v1="0" v2="3" v3="1"/><triangle v1="1" v2="3" v3="2"/></triangles></mesh></object></resources><build><item objectid="1" transform="-1 0 0 0 1 0 0 0 1 1 2 3"/></build></model>`;
    const shape = importedShapeFrom3mf("mirrored-cm.3mf", zip3mf({ "3D/3dmodel.model": normal }));
    expect(shape.width).toBeCloseTo(20);
    expect(shape.depth).toBeCloseTo(30);
    expect(shape.height).toBeCloseTo(40);
    expect(shape.importedMesh?.triangleCount).toBe(4);
  });
});
