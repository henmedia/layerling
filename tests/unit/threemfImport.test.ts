// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { importedShapeFrom3mf, importedShapesFrom3mf, MAX_3MF_COLOR_PARTS } from "@/lib/threemfImport";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const PRODUCTION = "http://schemas.microsoft.com/3dmanufacturing/production/2015/06";

/** Ein Wuerfel der Kante `size` ab dem Ursprung, als 3MF-Netz (12 Dreiecke). */
function cubeMesh(size: number, offsetX = 0) {
  const vertices: string[] = [];
  for (const x of [0, size]) for (const y of [0, size]) for (const z of [0, size]) vertices.push(`<vertex x="${x + offsetX}" y="${y}" z="${z}"/>`);
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  const triangles = quads.flatMap(([a, b, c, d]) => [`<triangle v1="${a}" v2="${b}" v3="${c}"/>`, `<triangle v1="${a}" v2="${c}" v3="${d}"/>`]);
  return { vertices: vertices.join(""), triangles: triangles.join("") };
}

function meshXml(...cubes: Array<ReturnType<typeof cubeMesh>>) {
  // Mehrere Wuerfel in einem Netz: die Indizes der spaeteren verschieben sich.
  let vertices = "";
  let triangles = "";
  cubes.forEach((cube, index) => {
    vertices += cube.vertices;
    triangles += cube.triangles.replace(/v(\d)="(\d+)"/g, (_, n, i) => `v${n}="${Number(i) + index * 8}"`);
  });
  return `<mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh>`;
}

function model(body: string, unit = "millimeter") {
  return `<?xml version="1.0" encoding="UTF-8"?><model unit="${unit}" xmlns="${CORE}" xmlns:p="${PRODUCTION}">${body}</model>`;
}

function package3mf(files: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** So schreibt Bambu Studio ein Projekt: Teile in eigenen Modelldateien, Modifier als type="other". */
const BAMBU_TWO_OBJECTS = package3mf({
  "3D/3dmodel.model": model(`
    <resources>
      <object id="3" type="model"><components>
        <component p:path="/3D/Objects/object_1.model" objectid="1"/>
        <component p:path="/3D/Objects/object_1.model" objectid="2" transform="1 0 0 0 1 0 0 0 1 100 0 0"/>
      </components></object>
      <object id="6" type="model"><components>
        <component p:path="/3D/Objects/object_2.model" objectid="4"/>
      </components></object>
    </resources>
    <build>
      <item objectid="3"/>
      <item objectid="6" transform="1 0 0 0 1 0 0 0 1 50 0 0"/>
    </build>`),
  "3D/Objects/object_1.model": model(`<resources>
    <object id="1" type="model">${meshXml(cubeMesh(10))}</object>
    <object id="2" type="other">${meshXml(cubeMesh(10))}</object>
  </resources><build/>`),
  "3D/Objects/object_2.model": model(`<resources><object id="4" type="model">${meshXml(cubeMesh(20))}</object></resources><build/>`),
  "Metadata/model_settings.config": `<?xml version="1.0" encoding="UTF-8"?><config>
    <object id="3"><metadata key="name" value="small.step"/><metadata key="extruder" value="1"/>
      <part id="1" subtype="normal_part"/><part id="2" subtype="modifier_part"><metadata key="extruder" value="0"/></part></object>
    <object id="6"><metadata key="name" value="large.step"/><metadata key="extruder" value="1"/>
      <part id="4" subtype="normal_part"/></object>
  </config>`,
  "Metadata/project_settings.config": JSON.stringify({ filament_colour: ["#E8DBB7"] }),
});

describe("importedShapesFrom3mf", () => {
  it("calls a file of 0 bytes empty, not damaged (#2510)", () => {
    expect(() => importedShapesFrom3mf("roof.3mf", new ArrayBuffer(0))).toThrow("3MF file is empty (0 bytes)");
  });

  it("brings each object of the build in as its own body, even in one colour", () => {
    const result = importedShapesFrom3mf("trays.3mf", BAMBU_TWO_OBJECTS);
    expect(result.split).toBe(true);
    expect(result.objects).toBe(2);
    const [small, large] = result.shapes;
    expect(small.name).toBe("trays small");
    expect(large.name).toBe("trays large");
    expect(small.color).toBe("#e8dbb7");
    expect(large.color).toBe("#e8dbb7");
    expect(small.width).toBeCloseTo(10);
    expect(large.width).toBeCloseTo(20);
    // Beide an ihrem Platz zueinander: Mitte 5 gegen Mitte 50 + 10.
    expect(large.x - small.x).toBeCloseTo(55);
  });

  it("leaves out modifier parts, which do not print", () => {
    const [small] = importedShapesFrom3mf("trays.3mf", BAMBU_TWO_OBJECTS).shapes;
    expect(small.importedMesh?.triangleCount).toBe(12);
    expect(small.width).toBeCloseTo(10);
  });

  it("keeps a single object with a modifier as one body", () => {
    const buffer = package3mf({
      "3D/3dmodel.model": model(`<resources>
        <object id="1" type="model">${meshXml(cubeMesh(10))}</object>
        <object id="2" type="other">${meshXml(cubeMesh(10))}</object>
        <object id="3" type="model"><components>
          <component objectid="1"/>
          <component objectid="2" transform="1 0 0 0 1 0 0 0 1 100 0 0"/>
        </components></object>
      </resources><build><item objectid="3"/></build>`),
    });
    const result = importedShapesFrom3mf("part.3mf", buffer);
    expect(result.split).toBe(false);
    expect(result.shapes).toHaveLength(1);
    expect(result.shapes[0].importedMesh?.triangleCount).toBe(12);
    expect(result.shapes[0].width).toBeCloseTo(10);
  });

  it("leaves out a PrusaSlicer modifier volume inside the object's mesh", () => {
    const buffer = package3mf({
      "3D/3dmodel.model": model(`<resources>
        <object id="1" type="model">${meshXml(cubeMesh(10), cubeMesh(10, 100))}</object>
      </resources><build><item objectid="1"/></build>`),
      "Metadata/Slic3r_PE_model.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="1">
        <volume firstid="0" lastid="11"><metadata type="volume" key="volume_type" value="ModelPart"/></volume>
        <volume firstid="12" lastid="23"><metadata type="volume" key="modifier" value="1"/><metadata type="volume" key="volume_type" value="ParameterModifier"/></volume>
      </object></config>`,
    });
    const result = importedShapesFrom3mf("part.3mf", buffer);
    expect(result.shapes).toHaveLength(1);
    expect(result.shapes[0].importedMesh?.triangleCount).toBe(12);
    expect(result.shapes[0].width).toBeCloseTo(10);
  });

  it("numbers the filaments of one object when the build has several", () => {
    const buffer = package3mf({
      "3D/3dmodel.model": model(`<resources>
        <object id="1" type="model">${meshXml(cubeMesh(10))}</object>
        <object id="2" type="model">${meshXml(cubeMesh(10, 10))}</object>
        <object id="3" type="model"><components><component objectid="1"/><component objectid="2"/></components></object>
        <object id="4" type="model">${meshXml(cubeMesh(10))}</object>
      </resources><build><item objectid="3"/><item objectid="4" transform="1 0 0 0 1 0 0 0 1 50 0 0"/></build>`),
      "Metadata/model_settings.config": `<?xml version="1.0" encoding="UTF-8"?><config>
        <object id="3"><metadata key="name" value="base"/><metadata key="extruder" value="1"/>
          <part id="1"/><part id="2"><metadata key="extruder" value="2"/></part></object>
        <object id="4"><metadata key="name" value="lid"/><metadata key="extruder" value="1"/></object>
      </config>`,
      "Metadata/project_settings.config": JSON.stringify({ filament_colour: ["#E8DBB7", "#7D6556"] }),
    });
    const result = importedShapesFrom3mf("box.3mf", buffer);
    expect(result.shapes.map((shape) => [shape.name, shape.color])).toEqual([
      ["box base 1", "#e8dbb7"],
      ["box base 2", "#7d6556"],
      ["box lid", "#e8dbb7"],
    ]);
  });

  it("still splits one object by colour", () => {
    const buffer = package3mf({
      "3D/3dmodel.model": model(`<resources>
        <basematerials id="9"><base name="Red" displaycolor="#FF0000"/><base name="Blue" displaycolor="#0000FF"/></basematerials>
        <object id="1" type="model" pid="9" pindex="0">${meshXml(cubeMesh(10))}</object>
        <object id="2" type="model" pid="9" pindex="1">${meshXml(cubeMesh(10, 10))}</object>
        <object id="3" type="model"><components><component objectid="1"/><component objectid="2"/></components></object>
      </resources><build><item objectid="3"/></build>`),
    });
    const result = importedShapesFrom3mf("two.3mf", buffer);
    expect(result.split).toBe(true);
    expect(result.objects).toBe(1);
    expect(result.shapes.map((shape) => [shape.name, shape.color])).toEqual([["two Red", "#ff0000"], ["two Blue", "#0000ff"]]);
  });

  it("does not call its own painted export painted in the slicer, but a painting without a colour of the triangle's own", () => {
    const vertices: Array<[number, number, number]> = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]];
    const faces: Array<[number, number, number]> = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
    const exported = exportMeshesTo3mf([{ name: "Bin", color: "#4f7fa8", vertices, faces, faceColors: ["#f2c200", "#4f7fa8", "#4f7fa8", "#4f7fa8"] }]);
    const own = importedShapesFrom3mf("bin.3mf", exported.buffer.slice(exported.byteOffset, exported.byteOffset + exported.byteLength) as ArrayBuffer);
    expect(own.painted).toBe(0);
    // Closed as a whole, it is one body again, its second colour as paint.
    expect(own.shapes.map((shape) => [shape.color, shape.paint?.map((stroke) => stroke.color)])).toEqual([["#4f7fa8", ["#f2c200"]]]);
    const painted = (attributes: string) => importedShapesFrom3mf("painted.3mf", package3mf({
      "3D/3dmodel.model": model(`<resources>
        <basematerials id="9"><base name="Red" displaycolor="#FF0000"/></basematerials>
        <object id="1" type="model" pid="9" pindex="0">${meshXml(cubeMesh(10)).replace('<triangle v1="0"', `<triangle ${attributes} v1="0"`)}</object>
      </resources><build><item objectid="1"/></build>`),
    })).painted;
    expect(painted('paint_color="8"')).toBe(1);
    // A colour group the file does not have gives the triangle no colour of its own.
    expect(painted('pid="77" p1="0" paint_color="8"')).toBe(1);
  });
});

const MATERIAL = "http://schemas.microsoft.com/3dmanufacturing/material/2015/02";

/** Ein Objekt aus einzelnen Dreiecken, jedes in einer eigenen Farbe der Farbgruppe 2 - so schreibt eine Scanner-Software ihren Farbverlauf. */
function gradientObject(id: number, triangles: number, firstColor = 0) {
  let vertices = "";
  let faces = "";
  for (let index = 0; index < triangles; index += 1) {
    vertices += `<vertex x="${index}" y="0" z="0"/><vertex x="${index}" y="1" z="0"/><vertex x="${index}" y="0" z="1"/>`;
    const color = firstColor + index;
    faces += `<triangle v1="${index * 3}" v2="${index * 3 + 1}" v3="${index * 3 + 2}" pid="2" p1="${color}" p2="${color}" p3="${color}"/>`;
  }
  return `<object id="${id}" type="model"><mesh><vertices>${vertices}</vertices><triangles>${faces}</triangles></mesh></object>`;
}

function gradientPackage(colors: number, objects: string, build: string) {
  const group = Array.from({ length: colors }, (_, index) => `<m:color color="#${index.toString(16).padStart(6, "0")}ff"/>`).join("");
  return package3mf({
    "3D/3dmodel.model": `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}" xmlns:m="${MATERIAL}"><resources><m:colorgroup id="2">${group}</m:colorgroup>${objects}</resources><build>${build}</build></model>`,
  });
}

describe("3MF with a colour on almost every point (#1867)", () => {
  it("comes in as one body instead of one body per colour", () => {
    const result = importedShapesFrom3mf("scan.3mf", gradientPackage(600, gradientObject(3, 600), '<item objectid="3"/>'));
    expect(result.droppedColors).toBe(true);
    expect(result.split).toBe(false);
    expect(result.shapes).toHaveLength(1);
    expect(result.shapes[0].importedMesh?.triangleCount).toBe(600);
    expect(result.shapes[0].importedMesh?.sourceFormat).toBe("3mf");
  });

  it("still splits at the limit itself", () => {
    const result = importedShapesFrom3mf("limit.3mf", gradientPackage(MAX_3MF_COLOR_PARTS, gradientObject(3, MAX_3MF_COLOR_PARTS), '<item objectid="3"/>'));
    expect(result.droppedColors).toBe(false);
    expect(result.split).toBe(true);
    expect(result.shapes).toHaveLength(MAX_3MF_COLOR_PARTS);
  });

  it("keeps the colours of the other objects in the file", () => {
    // The second object has two colours of its own; only the scan beside it loses its gradient.
    const objects = gradientObject(3, 200) + gradientObject(4, 2, 300);
    const result = importedShapesFrom3mf("both.3mf", gradientPackage(302, objects, '<item objectid="3"/><item objectid="4"/>'));
    expect(result.droppedColors).toBe(true);
    expect(result.objects).toBe(2);
    expect(result.shapes).toHaveLength(3);
    expect(result.shapes.map((shape) => shape.importedMesh?.triangleCount)).toEqual([200, 1, 1]);
    expect(result.shapes.slice(1).map((shape) => shape.color)).toEqual(["#00012c", "#00012d"]);
  });
  it("asks a file in one colour for its colours by name, without walking every vertex and triangle", () => {
    // No colorgroup and no basematerials, as in most files: none found is the answer. Looking again by walking every
    // element (getElementsByTagName("*")) went through all the vertices and triangles twice.
    const walked: string[] = [];
    const spies = [Document.prototype, Element.prototype].map((prototype) => {
      const original = prototype.getElementsByTagName;
      prototype.getElementsByTagName = function spy(this: Document | Element, name: string) {
        walked.push(name);
        return original.call(this, name);
      } as typeof prototype.getElementsByTagName;
      return () => { prototype.getElementsByTagName = original; };
    });
    try {
      const plain = package3mf({ "3D/3dmodel.model": model(`<resources><object id="1" type="model">${meshXml(cubeMesh(10))}</object></resources><build><item objectid="1"/></build>`) });
      const result = importedShapesFrom3mf("plain.3mf", plain);
      expect(result.shapes).toHaveLength(1);
      expect(result.shapes[0].importedMesh?.triangleCount).toBe(12);
      expect(importedShapesFrom3mf("trays.3mf", BAMBU_TWO_OBJECTS).shapes).toHaveLength(2);
    } finally {
      spies.forEach((restore) => restore());
    }
    expect(walked.filter((name) => name === "*")).toEqual([]);
  });

  it("finds colours written with a prefix and without one", () => {
    const MATERIAL = "http://schemas.microsoft.com/3dmanufacturing/material/2015/02";
    const triangles = cubeMesh(10).triangles.replace(/<triangle /g, '<triangle pid="5" p1="0" ');
    const prefixed = package3mf({ "3D/3dmodel.model": `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}" xmlns:m="${MATERIAL}"><resources>
      <m:colorgroup id="5"><m:color color="#112233"/></m:colorgroup>
      <object id="1" type="model"><mesh><vertices>${cubeMesh(10).vertices}</vertices><triangles>${triangles}</triangles></mesh></object>
    </resources><build><item objectid="1"/></build></model>` });
    expect(importedShapesFrom3mf("prefixed.3mf", prefixed).shapes.map((shape) => shape.color)).toEqual(["#112233"]);
    const plain = package3mf({ "3D/3dmodel.model": model(`<resources>
      <basematerials id="5"><base name="red" displaycolor="#AA0000"/></basematerials>
      <object id="1" type="model"><mesh><vertices>${cubeMesh(10).vertices}</vertices><triangles>${triangles}</triangles></mesh></object>
    </resources><build><item objectid="1"/></build>`) });
    expect(importedShapesFrom3mf("plain.3mf", plain).shapes.map((shape) => shape.color)).toEqual(["#aa0000"]);
  });
});

describe("3MF in another unit than millimetres", () => {
  const twoCubes = (unit?: string) => package3mf({
    "3D/3dmodel.model": model(`<resources><object id="1" type="model">${meshXml(cubeMesh(50))}</object></resources>
      <build><item objectid="1"/><item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 0 0"/></build>`, unit).replace(unit === undefined ? ' unit="millimeter"' : " ", ""),
  });
  const sizes = (buffer: ArrayBuffer) => {
    const { shapes } = importedShapesFrom3mf("part.3mf", buffer);
    return { widths: shapes.map((shape) => shape.width), heights: shapes.map((shape) => shape.height), apart: shapes[1].x - shapes[0].x };
  };

  it("reads vertices and offsets in the unit the model names", () => {
    for (const [unit, millimetres] of [["micron", 0.001], ["centimeter", 10], ["inch", 25.4], ["foot", 304.8], ["meter", 1000]] as const) {
      const { widths, heights, apart } = sizes(twoCubes(unit));
      widths.concat(heights).forEach((size) => expect(size / millimetres).toBeCloseTo(50, 4));
      expect(apart / millimetres).toBeCloseTo(100, 4);
    }
  });

  it("reads millimetres and no unit as before, rejects an unknown unit on fresh import, and keeps saved designs openable", () => {
    const millimetres = importedShapesFrom3mf("part.3mf", twoCubes("millimeter")).shapes.map((shape) => shape.importedMesh?.positions);
    expect(sizes(twoCubes(undefined))).toEqual({ widths: [50, 50], heights: [50, 50], apart: 100 });
    expect(importedShapesFrom3mf("part.3mf", twoCubes(undefined)).shapes.map((shape) => shape.importedMesh?.positions)).toEqual(millimetres);
    expect(() => importedShapesFrom3mf("part.3mf", twoCubes("parsec"))).toThrow(/^3MF .*unknown unit/i);
    expect(importedShapeFrom3mf("part.3mf", twoCubes("parsec"), { saved: true }).width).toBeCloseTo(150, 4);
  });

  it("takes each model file of the package in its own unit: the offset from the file that writes it, the mesh from its own", () => {
    const buffer = package3mf({
      "3D/3dmodel.model": model(`<resources><object id="3" type="model"><components>
          <component p:path="/3D/Objects/part.model" objectid="1"/>
          <component p:path="/3D/Objects/part.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 2 0 0"/>
        </components></object></resources>
        <build><item objectid="3"/><item objectid="3" transform="1 0 0 0 1 0 0 0 1 0 10 0"/></build>`, "inch"),
      "3D/Objects/part.model": model(`<resources><object id="1" type="model">${meshXml(cubeMesh(10))}</object></resources><build/>`),
    });
    const { shapes } = importedShapesFrom3mf("part.3mf", buffer);
    expect(shapes).toHaveLength(2);
    // Two cubes of 10 mm, 2 in apart: 60.8 mm over all; the second object 10 in behind the first.
    shapes.forEach((shape) => {
      expect(shape.width).toBeCloseTo(60.8, 4);
      expect(shape.height).toBeCloseTo(10, 4);
    });
    expect(Math.abs(shapes[1].z - shapes[0].z)).toBeCloseTo(254, 4);
  });

  it("opens a part saved with the old reading as it was saved, and a new one in its unit", async () => {
    const oneCube = package3mf({
      "3D/3dmodel.model": model(`<resources><object id="1" type="model">${meshXml(cubeMesh(1))}</object></resources><build><item objectid="1"/></build>`, "inch"),
    });
    const asset = await projectAssetFromBytes("part.3mf", "3mf", new Uint8Array(oneCube));
    const reopened = async (read: WorkplaneShape, size: number) => {
      const shape: WorkplaneShape = { ...read, id: "part", width: size, depth: size, height: size, size, importedMesh: { ...read.importedMesh!, assetId: asset.id } };
      const restored = await importLylProject(await exportLylProject({
        projectId: "project", projectName: "Units", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
        assets: [asset], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      }));
      return { shape, restored: restored.shapes[0] };
    };

    // Read 1 mm wide before the unit counted, then scaled by hand to the 25.4 mm it is.
    const old = await reopened(importedShapeFrom3mf("part.3mf", oneCube, { ignoreUnit: true }), 25.4);
    expect(old.shape.importedMesh?.baseWidth).toBe(1);
    expect(old.restored).toMatchObject({ width: 25.4, depth: 25.4, height: 25.4 });
    expect(old.restored.importedMesh).toMatchObject({ baseWidth: 1, baseDepth: 1, baseHeight: 1 });
    expect(old.restored.importedMesh?.positions).toEqual(old.shape.importedMesh?.positions);

    const fresh = await reopened(importedShapeFrom3mf("part.3mf", oneCube), 25.4);
    expect(fresh.restored.importedMesh?.baseWidth).toBeCloseTo(25.4, 4);
    expect(fresh.restored.importedMesh?.positions).toEqual(fresh.shape.importedMesh?.positions);
  });
});
