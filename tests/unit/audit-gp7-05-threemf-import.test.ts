// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

function make3mf(modelXml: string): ArrayBuffer {
  const bytes = zipSync({ "3D/3dmodel.model": strToU8(modelXml) });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

describe("audit gp7-05: threemfImport fast mesh block scanner", () => {
  it("reads painted triangles, pid/p1, and falls back cleanly on XML comments inside blocks", () => {
    const baseXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">
  <resources>
    <m:colorgroup id="10"><m:color color="#FF0000"/><m:color color="#00FF00"/></m:colorgroup>
    <object id="1" type="model" name="Box">
      <mesh>
        <vertices>
          <vertex x="0" y="0" z="0"/>
          <vertex x="10" y="0" z="0"/>
          <vertex x="10" y="10" z="0"/>
          <vertex x="0" y="0" z="5"/>
        </vertices>
        <triangles>
          <triangle v1="0" v2="1" v3="2" pid="10" p1="0"/>
          <triangle v1="0" v2="1" v3="3" paint_color="4"/>
          <triangle v1="1" v2="2" v3="3" pid="10" p1="1" paint_color="8"/>
        </triangles>
      </mesh>
    </object>
  </resources>
  <build><item objectid="1"/></build>
</model>`;

    const commentedXml = baseXml.replace("<vertices>", "<vertices><!-- comment -->");
    const fastRes = importedShapesFrom3mf("fast.3mf", make3mf(baseXml));
    const fallbackRes = importedShapesFrom3mf("fallback.3mf", make3mf(commentedXml));

    expect(fastRes.painted).toBe(1);
    expect(fastRes.painted).toBe(fallbackRes.painted);
    expect(fastRes.shapes.length).toBe(fallbackRes.shapes.length);
    for (let i = 0; i < fastRes.shapes.length; i++) {
      expect(fastRes.shapes[i].color).toBe(fallbackRes.shapes[i].color);
      expect(fastRes.shapes[i].importedMesh?.positions).toEqual(fallbackRes.shapes[i].importedMesh?.positions);
    }
  });

  it("still rejects malformed XML inside vertices/triangles via DOMParser fallback", () => {
    const brokenXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter">
  <resources>
    <object id="1" type="model">
      <mesh>
        <vertices><vertex x="0" y="0" z="0" broken></vertices>
        <triangles><triangle v1="0" v2="0" v3="0"/></triangles>
      </mesh>
    </object>
  </resources>
  <build><item objectid="1"/></build>
</model>`;
    expect(() => importedShapesFrom3mf("broken.3mf", make3mf(brokenXml))).toThrow(/3MF XML is invalid/);
  });
});
