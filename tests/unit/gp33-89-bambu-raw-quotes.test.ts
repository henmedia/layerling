// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

/*
 * Bambu Studio 02.09.02.62 wrote these lines itself (its command line, with a printer's presets and --orient): the names
 * of printers in a setting of an object, quotes and all, inside the quotes of the attribute. That is no XML, and the
 * names, filaments and colour changes of all objects were lost with it.
 */
const RAW = [
  '<metadata key="compatible_printers" value=""Bambu Lab X1 Carbon 0.4 nozzle";"Bambu Lab X1 0.4 nozzle";"Bambu Lab P1S 0.4 nozzle";"Bambu Lab X1E 0.4 nozzle""/>',
  '<metadata key="compatible_printers_condition" value=""/>',
  '<metadata key="print_extruder_variant" value=""Direct Drive Standard";"Direct Drive High Flow""/>',
].join("\n    ");

const tetra = (x: number) => `<mesh><vertices><vertex x="${x}" y="0" z="0"/><vertex x="${x + 10}" y="0" z="0"/><vertex x="${x}" y="10" z="0"/><vertex x="${x}" y="0" z="10"/></vertices><triangles><triangle v1="0" v2="2" v3="1"/><triangle v1="0" v2="1" v3="3"/><triangle v1="1" v2="2" v3="3"/><triangle v1="0" v2="3" v3="2"/></triangles></mesh>`;

function project(inFirst: string, inName = "touching.stl", ofSecond: number | null = 1, atEnd = "") {
  const object = (id: number, name: string, extruder: number | null, more: string) => `  <object id="${id}">
    <metadata key="name" value="${name}"/>
    ${more}
    ${extruder === null ? "" : `<metadata key="extruder" value="${extruder}"/>`}
    <metadata face_count="4"/>
    <part id="1" subtype="normal_part">
      <metadata key="name" value="${name}"/>
    </part>
  </object>`;
  return zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="2" type="model">${tetra(0)}</object><object id="4" type="model">${tetra(30)}</object></resources><build><item objectid="2"/><item objectid="4"/></build></model>`),
    "Metadata/project_settings.config": strToU8(JSON.stringify({ filament_colour: ["#FF0000", "#0000FF"] })),
    "Metadata/custom_gcode_per_layer.xml": strToU8('<?xml version="1.0" encoding="utf-8"?><custom_gcodes_per_layer><plate><plate_info id="1"/><layer top_z="4" type="2" extruder="1" color="#FF0000" extra="" gcode="tool_change"/></plate></custom_gcodes_per_layer>'),
    "Metadata/model_settings.config": strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<config>
${object(4, inName, inFirst.includes('key="extruder"') ? null : 2, inFirst)}
${object(2, "below &amp; beyond.stl", ofSecond, "")}
  <plate>
    <metadata key="plater_id" value="1"/>
    <model_instance>
      <metadata key="object_id" value="4"/>
    </model_instance>
  </plate>
</config>${atEnd}`),
  });
}

const read = (bytes: Uint8Array) => {
  const result = importedShapesFrom3mf("project.3mf", bytes.slice().buffer as ArrayBuffer);
  return { bodies: result.shapes.map((shape) => [shape.name, shape.color]), heights: [...result.heightChanges] };
};
const EXPECTED = {
  bodies: [["project below & beyond", "#ff0000"], ["project touching", "#0000ff"]],
  heights: [[1, { changes: [{ height: 4, color: "#ff0000" }] }]],
};

describe("a Bambu Studio project with raw quotes in its settings (package 89)", () => {
  it("keeps the names, the filaments and the colour changes of all objects", () => {
    expect(read(project(RAW))).toEqual(EXPECTED);
  });

  it("is read as the same project without those lines", () => {
    expect(read(project(""))).toEqual(EXPECTED);
  });

  it("copes with a raw & and < too, and leaves what is written right as it is", () => {
    const { bodies } = read(project('<metadata key="notes" value="a "b" & c &lt; d < e"/>', "R&amp;D &#8211; 1"));
    expect(bodies).toEqual([["project below & beyond", "#ff0000"], ["project R&D – 1", "#0000ff"]]);
  });

  it("gives an object that names no filament the first one, as the slicer prints it", () => {
    // --orient leaves the filament out (the same version).
    expect(read(project("", undefined, null))).toEqual(EXPECTED);
  });

  it("gives up soon on a long file whose values never end", () => {
    // Each of them was looked for to the end of the file: twice the length took four times as long.
    const started = performance.now();
    expect(read(project("", undefined, 1, '<metadata key="a" value="'.repeat(40_000))).bodies).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(3000);
  }, 120_000);

  it("does not take what looks like an attribute in a value for one", () => {
    for (const value of ['width="10" height="20"', 'say "hi" name="bob"', '"PLA" nozzle="0.4"']) {
      expect(read(project(`<metadata key="notes" value="${value}"/>`)).bodies).toEqual(EXPECTED.bodies);
    }
  });

  it("still brings the bodies in when the settings are beyond help", () => {
    expect(read(project("</object>")).bodies).toHaveLength(2);
  });

  it("puts right only the value itself: attributes after it and closing tags stay", () => {
    const more = '<metadata key="a" value="1"></metadata>\n<metadata value="2" key="extruder"/>';
    expect(read(project(`${RAW}\n${more}`, undefined, 1)).bodies).toEqual(EXPECTED.bodies);
    // Raw quotes in the value of such a line as well, and nothing but these lines names the filament.
    const bytes = project(`<metadata value=""x";"y"" key="notes"/>\n<metadata key="b" value=""x"" ></metadata>\n${more}`, undefined, null);
    expect(read(bytes).bodies).toEqual(EXPECTED.bodies);
  });
});
