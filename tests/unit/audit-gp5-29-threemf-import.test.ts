// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";

const VALID_3MF_XML = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <resources>
    <object id="1" type="model">
      <mesh>
        <vertices>
          <vertex x="0" y="0" z="0"/>
          <vertex x="10" y="0" z="0"/>
          <vertex x="0" y="10" z="0"/>
          <vertex x="0" y="0" z="10"/>
        </vertices>
        <triangles>
          <triangle v1="0" v2="1" v3="2"/>
          <triangle v1="0" v2="2" v3="3"/>
          <triangle v1="0" v2="3" v3="1"/>
          <triangle v1="1" v2="3" v3="2"/>
        </triangles>
      </mesh>
    </object>
  </resources>
  <build><item objectid="1"/></build>
</model>`;

function zip3mf(xml: string, extra: Record<string, Uint8Array> = {}): ArrayBuffer {
  const zipped = zipSync({ "3D/3dmodel.model": strToU8(xml), ...extra });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

describe("audit gp5-29: threemfImport missing required attributes", () => {
  it("rejects a vertex missing a coordinate attribute instead of treating it as 0", () => {
    const damaged = VALID_3MF_XML.replace('z="10"', "");
    expect(() => importedShapesFrom3mf("missing-z.3mf", zip3mf(damaged))).toThrow(/non-finite vertex/i);
  });

  it("rejects a triangle missing a vertex index attribute instead of treating it as 0", () => {
    const damaged = VALID_3MF_XML.replace('v3="2"', "");
    expect(() => importedShapesFrom3mf("missing-v3.3mf", zip3mf(damaged))).toThrow(/out-of-range vertex/i);
  });

  it("still reads such a file kept in a saved design as it was imported", () => {
    const damaged = zip3mf(VALID_3MF_XML.replace('<vertex x="0" y="10"', '<vertex y="10"'));
    expect(() => importedShapeFrom3mf("kept.3mf", damaged)).toThrow(/non-finite vertex/i);
    expect(importedShapeFrom3mf("kept.3mf", damaged, { saved: true }).importedMesh?.positions)
      .toEqual(importedShapeFrom3mf("kept.3mf", zip3mf(VALID_3MF_XML)).importedMesh?.positions);
  });

  it("ignores a PrusaSlicer modifier volume missing firstid/lastid instead of skipping triangle 0", () => {
    const prusaConfig = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="1">
    <volume>
      <metadata type="volume" key="modifier" value="1"/>
    </volume>
  </object>
</config>`;
    const result = importedShapesFrom3mf("bad-volume.3mf", zip3mf(VALID_3MF_XML, {
      "Metadata/Slic3r_PE_model.config": strToU8(prusaConfig),
    }));
    expect(result.shapes[0].importedMesh?.triangleCount).toBe(4);
  });
});
