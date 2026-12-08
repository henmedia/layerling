import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportMeshesTo3mf, type ThreeMfExportMesh } from "@/lib/threemfExport";

// A unit cube in Layerling's Y-up coordinates, standing on the workplane,
// written as 12 triangles with 36 unshared corners - the way meshForShape
// hands meshes over.
function cube(name: string, color: string | undefined, offsetX = 0): ThreeMfExportMesh {
  const corners: [number, number, number][] = [
    [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
    [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
  ].map(([x, y, z]) => [x + offsetX, y, z]);
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]];
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const [a, b, c, d] of quads) {
    for (const triangle of [[a, b, c], [a, c, d]]) {
      faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
      triangle.forEach((corner) => vertices.push(corners[corner]));
    }
  }
  return { name, color, vertices, faces };
}

function readPackage(bytes: Uint8Array) {
  const files = unzipSync(bytes);
  return {
    names: Object.keys(files).sort(),
    contentTypes: strFromU8(files["[Content_Types].xml"]),
    rels: strFromU8(files["_rels/.rels"]),
    model: strFromU8(files["3D/3dmodel.model"]),
  };
}

function vertexCoordinates(objectXml: string) {
  return [...objectXml.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"\/>/g)].map((match) => match.slice(1, 4).map(Number));
}

describe("exportMeshesTo3mf", () => {
  it("writes the three parts a 3MF consumer requires", () => {
    const { names, contentTypes, rels, model } = readPackage(exportMeshesTo3mf([cube("Box", "#d97813")]));

    expect(names).toEqual(["3D/3dmodel.model", "[Content_Types].xml", "_rels/.rels"]);
    expect(contentTypes).toContain('Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"');
    expect(rels).toContain('Target="/3D/3dmodel.model"');
    expect(rels).toContain('Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"');
    expect(model).toContain('<model unit="millimeter"');
    expect(model).toContain('xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"');
  });

  it("welds shared corners and keeps every triangle", () => {
    const { model } = readPackage(exportMeshesTo3mf([cube("Box", undefined)]));

    expect(vertexCoordinates(model)).toHaveLength(8);
    expect([...model.matchAll(/<triangle /g)]).toHaveLength(12);
  });

  it("writes Z-up coordinates like the STL export", () => {
    const { model } = readPackage(exportMeshesTo3mf([cube("Box", undefined)]));
    const points = vertexCoordinates(model);

    // Layerling's height (y 0..1) becomes z, its depth (z 0..1) becomes -y.
    expect(Math.min(...points.map((point) => point[2]))).toBe(0);
    expect(Math.max(...points.map((point) => point[2]))).toBe(1);
    expect(Math.min(...points.map((point) => point[1]))).toBe(-1);
    expect(Math.max(...points.map((point) => point[1]))).toBe(0);
  });

  it("keeps every body as its own named, coloured object with a build item", () => {
    const { model } = readPackage(exportMeshesTo3mf([
      cube("Base <plate> & lid", "#d97813"),
      cube("Peg", "#1e88e5", 3),
      cube("Second base", "#D97813", 6),
    ]));

    expect(model).toContain('<base name="Color 1" displaycolor="#D97813"/><base name="Color 2" displaycolor="#1E88E5"/></basematerials>');
    // Three objects (2 to 4) after the material group (1): the colour groups are 5 and 6.
    expect(model).toContain('name="Base &lt;plate&gt; &amp; lid" pid="5" pindex="0"');
    expect(model).toContain('name="Peg" pid="6" pindex="0"');
    expect(model).toContain('name="Second base" pid="5" pindex="0"');
    expect([...model.matchAll(/<item objectid="(\d+)"\/>/g)].map((match) => match[1])).toEqual(["2", "3", "4"]);
  });

  it("writes each colour as a Materials-extension colour group of its own, which its objects and triangles name, the way Bambu Studio and OrcaSlicer read them (#2332)", () => {
    const { model } = readPackage(exportMeshesTo3mf([
      cube("Base", "#d97813"),
      cube("Peg", "#1e88e5", 3),
    ]));

    expect(model).toContain('xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"');
    // Two objects (ids 2 and 3) and the material group (1) come first, so the groups are 4 and 5, in the colours' order:
    // OrcaSlicer makes them filaments 1 and 2 and gives each object the filament of the group it points at.
    expect(model).toContain('<m:colorgroup id="4"><m:color color="#D97813"/></m:colorgroup>');
    expect(model).toContain('<m:colorgroup id="5"><m:color color="#1E88E5"/></m:colorgroup>');
    expect(model).toContain('name="Base" pid="4" pindex="0"');
    expect(model).toContain('name="Peg" pid="5" pindex="0"');
    const triangleColours = [...model.matchAll(/<triangle v1="\d+" v2="\d+" v3="\d+" pid="(\d+)" p1="(\d+)"[^>]*\/>/g)];
    expect(triangleColours).toHaveLength(24); // 12 triangles per cube
    expect(triangleColours.slice(0, 12).every((match) => match[1] === "4" && match[2] === "0")).toBe(true);
    expect(triangleColours.slice(12).every((match) => match[1] === "5" && match[2] === "0")).toBe(true);
    // The core material group stays for the programs that read that one.
    expect(model).toContain('<base name="Color 2" displaycolor="#1E88E5"/>');
  });

  it("falls back to the default colour for anything that is not #rrggbb", () => {
    const { model } = readPackage(exportMeshesTo3mf([cube("Box", "orange")]));
    expect(model).toContain('displaycolor="#D97813"');
  });

  it("adds the design name as title metadata", () => {
    const { model } = readPackage(exportMeshesTo3mf([cube("Box", undefined)], { title: "Gear & case" }));
    expect(model).toContain('<metadata name="Title">Gear &amp; case</metadata>');
  });

  it("refuses to write a package without any triangles", () => {
    expect(() => exportMeshesTo3mf([{ name: "Empty", vertices: [], faces: [] }])).toThrow(/at least one body/);
  });
});

describe("exportMeshesTo3mf with a colour per face (#153)", () => {
  it("gives every triangle the colour of its part", () => {
    const mesh = cube("Multicolor group", "#00ff00");
    const faceColors = mesh.faces.map((_, index) => (index < 6 ? "#ff0000" : "#0000ff"));
    const { model } = readPackage(exportMeshesTo3mf([{ ...mesh, faceColors }]));
    const colors = new Map([...model.matchAll(/<m:colorgroup id="(\d+)"><m:color color="([^"]+)"/g)].map((match) => [match[1], match[2]]));
    const used = [...model.matchAll(/<triangle [^>]*pid="(\d+)" p1="0"/g)].map((match) => colors.get(match[1]));
    expect(used.filter((color) => color === "#FF0000")).toHaveLength(6);
    expect(used.filter((color) => color === "#0000FF")).toHaveLength(6);
  });
});

/** Each triangle's painting for OrcaSlicer and the slicers built on it, in the order the triangles are written; null where there is none. */
function paintings(model: string) {
  return [...model.matchAll(/<triangle [^>]*?\/>/g)].map((match) => /paint_color="([^"]*)"/.exec(match[0])?.[1] ?? null);
}

/** A cube whose first `count` triangles have another colour, as a group cut into one body shows its parts (#153). */
function twoColours(mesh: ThreeMfExportMesh, other: string, count = 4): ThreeMfExportMesh {
  return { ...mesh, faceColors: mesh.faces.map((_, index) => (index < count ? other : mesh.color!)) };
}

describe("exportMeshesTo3mf painting a body of several colours for OrcaSlicer (Discussion #1308)", () => {
  it("paints a body of two colours with each colour's filament, numbered in the order of the colour group", () => {
    const { model } = readPackage(exportMeshesTo3mf([twoColours(cube("Bin", "#4f7fa8"), "#f2c200")]));
    // Filament 1 is "4" and 2 is "8", as OrcaSlicer writes a whole triangle of that state.
    expect(paintings(model)).toEqual([...Array(4).fill("8"), ...Array(8).fill("4")]);
  });

  it("leaves a body of one colour beside it unpainted: its object's filament colours it, and the slicer can change that (#2332)", () => {
    const { model } = readPackage(exportMeshesTo3mf([twoColours(cube("Bin", "#4f7fa8"), "#f2c200"), cube("Box", "#ff0000", 3)]));
    expect(paintings(model)).toEqual([...Array(4).fill("8"), ...Array(8).fill("4"), ...Array(12).fill(null)]);
    // Red is the third colour: the third colour group, after the material group (1) and the objects (2, 3).
    expect(model).toContain('name="Box" pid="6" pindex="0"');
  });

  it("gives a body whose faces all show another colour than its own the filament of the colour they show (#2332)", () => {
    // A is orange but red on every face; B is an orange box, which brings orange into the file.
    const a = cube("A", "#ff8800");
    const { model } = readPackage(exportMeshesTo3mf([{ ...a, faceColors: a.faces.map(() => "#ff0000") }, cube("B", "#ff8800", 3)]));
    expect(model).not.toContain("paint_color");
    const groups = new Map([...model.matchAll(/<m:colorgroup id="(\d+)"><m:color color="([^"]+)"/g)].map((match) => [match[2], match[1]]));
    expect(model).toContain(`name="A" pid="${groups.get("#FF0000")}" pindex="0"`);
    expect(model).toContain(`name="B" pid="${groups.get("#FF8800")}" pindex="0"`);
  });

  it("gives a body of several colours none of which is its own the filament of a colour it shows, even where another body brings its own colour in (#2332)", () => {
    // A Multicolor group, green underneath but red and blue on its faces, beside a green box.
    const multi = cube("Multi", "#00ff00");
    const { model } = readPackage(exportMeshesTo3mf([{ ...multi, faceColors: multi.faces.map((_, index) => (index < 6 ? "#ff0000" : "#0000ff")) }, cube("Green", "#00ff00", 3)]));
    const groups = new Map([...model.matchAll(/<m:colorgroup id="(\d+)"><m:color color="([^"]+)"/g)].map((match) => [match[2], match[1]]));
    expect(model).toContain(`name="Multi" pid="${groups.get("#FF0000")}" pindex="0"`);
    expect(model).toContain(`name="Green" pid="${groups.get("#00FF00")}" pindex="0"`);
  });

  it("gives a colour the same filament in every body", () => {
    const { model } = readPackage(exportMeshesTo3mf([twoColours(cube("A", "#4f7fa8"), "#f2c200", 2), twoColours(cube("B", "#ff0000", 3), "#f2c200", 2)]));
    const painted = paintings(model);
    // Blue 1, yellow 2, red 3.
    expect(painted.slice(0, 2)).toEqual(["8", "8"]);
    expect(painted.slice(12, 14)).toEqual(["8", "8"]);
    expect(new Set(painted.slice(14))).toEqual(new Set(["0C"]));
  });

  it("numbers the filaments past 2, past 17 and up to 32 as OrcaSlicer does, and leaves those beyond unpainted", () => {
    const colours = Array.from({ length: 33 }, (_, index) => `#0000${index.toString(16).padStart(2, "0")}`);
    // Every body has two colours, its own on its first half and the next one on the rest, which keeps the colours in their order.
    const meshes = colours.map((color, index) => ({ ...cube(`Box ${index}`, color, index * 2), faceColors: Array.from({ length: 12 }, (_, face) => (face < 6 ? color : colours[(index + 1) % colours.length])) }));
    const painted = paintings(readPackage(exportMeshesTo3mf(meshes)).model);
    const first = (filament: number) => painted[(filament - 1) * 12];
    expect([1, 2, 3, 4, 16, 17, 18, 19, 32].map(first)).toEqual(["4", "8", "0C", "1C", "DC", "EC", "0FC", "1FC", "EFC"]);
    expect(first(33)).toBeNull();
  });

  it("paints no body of one colour, and gives each its colour's filament through its colour group (Discussions #2314, #2332)", () => {
    // A box and its lid in two colours: OrcaSlicer once put both on filament 1, then painted faces it would not let change.
    const { model } = readPackage(exportMeshesTo3mf([cube("Box", "#0098c7"), cube("Lid", "#8a98a6", 3)]));
    expect(model).not.toContain("paint_color");
    expect(model).toContain('<m:colorgroup id="4"><m:color color="#0098C7"/></m:colorgroup>');
    expect(model).toContain('name="Box" pid="4" pindex="0"');
    expect(model).toContain('name="Lid" pid="5" pindex="0"');
    // The order the export window shows is the order of the colour groups, and so of the filaments.
    const swapped = readPackage(exportMeshesTo3mf([cube("Box", "#0098c7"), cube("Lid", "#8a98a6", 3)], { colorOrder: ["#8A98A6", "#0098C7"] }));
    expect(swapped.model).toContain('<m:colorgroup id="4"><m:color color="#8A98A6"/></m:colorgroup>');
    expect(swapped.model).toContain('name="Box" pid="5" pindex="0"');
    expect(swapped.model).toContain('name="Lid" pid="4" pindex="0"');
  });

  it("paints nothing in a file of one colour, and writes the triangles as before", () => {
    // The last body has its one colour written in capitals on some of its faces.
    for (const meshes of [[cube("A", "#4f7fa8")], [cube("A", "#4f7fa8"), cube("B", "#4f7fa8", 3)], [twoColours(cube("A", "#4f7fa8"), "#4f7fa8")], [twoColours(cube("A", "#4f7fa8"), "#4F7FA8")]]) {
      const { model } = readPackage(exportMeshesTo3mf(meshes));
      expect(model).not.toContain("paint_color");
      const triangles = model.match(/<triangle [^>]*\/>/g)!;
      expect(triangles.every((triangle) => /^<triangle v1="\d+" v2="\d+" v3="\d+" pid="\d+" p1="\d+"\/>$/.test(triangle)), triangles[0]).toBe(true);
    }
  });
});

describe("3MF package thumbnail", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it("carries the design's picture as the package thumbnail", () => {
    const files = unzipSync(exportMeshesTo3mf([cube("Box", "#ff0000")], { thumbnail: png }));
    expect(files["Metadata/thumbnail.png"]).toEqual(png);
    expect(strFromU8(files["[Content_Types].xml"])).toContain('<Default Extension="png" ContentType="image/png"/>');
    expect(strFromU8(files["_rels/.rels"])).toContain('<Relationship Target="/Metadata/thumbnail.png" Id="rel1" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>');
  });

  it("is left out without a picture", () => {
    for (const thumbnail of [undefined, new Uint8Array()]) {
      const { names, contentTypes, rels } = readPackage(exportMeshesTo3mf([cube("Box", "#ff0000")], { thumbnail }));
      expect(names).not.toContain("Metadata/thumbnail.png");
      expect(contentTypes).not.toContain("png");
      expect(rels).not.toContain("thumbnail");
    }
  });
});
