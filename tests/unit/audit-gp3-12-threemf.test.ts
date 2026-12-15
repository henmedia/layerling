// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";

const CORE_NS = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const PROD_NS = "http://schemas.microsoft.com/3dmanufacturing/production/2015/06";

const BOX_MESH = `<mesh>
  <vertices>
    <vertex x="0" y="0" z="0"/>
    <vertex x="10" y="0" z="0"/>
    <vertex x="10" y="10" z="0"/>
    <vertex x="0" y="10" z="0"/>
    <vertex x="0" y="0" z="10"/>
    <vertex x="10" y="0" z="10"/>
    <vertex x="10" y="10" z="10"/>
    <vertex x="0" y="10" z="10"/>
  </vertices>
  <triangles>
    <triangle v1="0" v2="2" v3="1"/>
    <triangle v1="0" v2="3" v3="2"/>
    <triangle v1="4" v2="5" v3="6"/>
    <triangle v1="4" v2="6" v3="7"/>
    <triangle v1="0" v2="1" v3="5"/>
    <triangle v1="0" v2="5" v3="4"/>
    <triangle v1="1" v2="2" v3="6"/>
    <triangle v1="1" v2="6" v3="5"/>
    <triangle v1="2" v2="3" v3="7"/>
    <triangle v1="2" v2="7" v3="6"/>
    <triangle v1="3" v2="0" v3="4"/>
    <triangle v1="3" v2="4" v3="7"/>
  </triangles>
</mesh>`;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe("Audit gp3-12: threemfImport backslash and leading-slash ZIP paths", () => {
  it("reads 3MF archives whose ZIP entries use Windows backslashes for model, components, and slicer metadata", () => {
    const mainModel = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="${CORE_NS}" xmlns:p="${PROD_NS}">
  <resources>
    <object id="1" type="model">
      <components>
        <component p:path="/3D/Objects/part_1.model" objectid="2"/>
      </components>
    </object>
  </resources>
  <build><item objectid="1"/></build>
</model>`;
    const partModel = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="${CORE_NS}">
  <resources>
    <object id="2" type="model">${BOX_MESH}</object>
  </resources>
</model>`;
    const modelSettings = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="1">
    <metadata key="name" value="CubeFromWindowsZip"/>
    <metadata key="extruder" value="1"/>
  </object>
</config>`;
    const projectSettings = JSON.stringify({ filament_colour: ["#e03131"] });

    const forwardZip = zipSync({
      "3D/3dmodel.model": strToU8(mainModel),
      "3D/Objects/part_1.model": strToU8(partModel),
      "Metadata/model_settings.config": strToU8(modelSettings),
      "Metadata/project_settings.config": strToU8(projectSettings),
    });
    const backslashZip = zipSync({
      "3D\\3dmodel.model": strToU8(mainModel),
      "3D\\Objects\\part_1.model": strToU8(partModel),
      "Metadata\\model_settings.config": strToU8(modelSettings),
      "Metadata\\project_settings.config": strToU8(projectSettings),
    });

    const expected = importedShapesFrom3mf("box.3mf", toArrayBuffer(forwardZip));
    const actual = importedShapesFrom3mf("box.3mf", toArrayBuffer(backslashZip));

    expect(actual.shapes).toHaveLength(1);
    expect(actual.shapes[0].color).toBe("#e03131");
    expect(actual.shapes[0].width).toBeCloseTo(expected.shapes[0].width, 5);
    expect(actual.shapes[0].height).toBeCloseTo(expected.shapes[0].height, 5);
    expect(actual.shapes[0].depth).toBeCloseTo(expected.shapes[0].depth, 5);
    expect(actual.shapes[0].importedMesh?.triangleCount).toBe(12);
  });

  it("reads 3MF archives whose ZIP entries carry a leading slash", () => {
    const mainModel = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="${CORE_NS}">
  <resources>
    <object id="1" type="model">${BOX_MESH}</object>
  </resources>
  <build><item objectid="1"/></build>
</model>`;
    const leadingSlashZip = zipSync({
      "/3D/3dmodel.model": strToU8(mainModel),
    });
    const shape = importedShapeFrom3mf("box.3mf", toArrayBuffer(leadingSlashZip));
    expect(shape.importedMesh?.triangleCount).toBe(12);
    expect(shape.width).toBeCloseTo(10, 5);
  });
});
