import { strToU8, zip, zipSync } from "fflate";
import type { MeshPoint } from "@/lib/meshCoordinates";
import { weldExportBody, type ExportSoup } from "@/lib/objExport";
import { TextChunks } from "@/lib/textChunks";
import { filamentSlots, unusedFilamentColor, type FilamentNumbers } from "@/lib/filamentNumbers";

// ---------------------------------------------------------------------------
// 3MF export - the counterpart of threemfImport.ts.
//
// Spec: https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md
//
// The package holds the three parts a 3MF consumer requires: the content
// types, the root relationship and 3D/3dmodel.model. Every body becomes an
// object of its own with its name and colour, and a build item that places it
// where it stands in the scene. Coordinates are millimetres, Z-up, exactly as
// the STL export writes them.
// ---------------------------------------------------------------------------

export type ThreeMfExportMesh = {
  name: string;
  /** "#rrggbb"; anything else falls back to the default body colour. */
  color?: string;
  /** A colour per face, for a body whose parts keep their own colours (#153); wins over `color`. */
  faceColors?: readonly string[];
  vertices: readonly MeshPoint[];
  faces: readonly (readonly [number, number, number])[];
};

/** A body of a mesh's points and faces, or an imported mesh as its triangles stand (ExportSoup in objExport.ts). */
export type ThreeMfExportBody = ThreeMfExportMesh | ExportSoup;

export { THREE_MF_MEDIA_TYPE } from "@/lib/threemfMediaType";
const MODEL_PATH = "3D/3dmodel.model";
const CORE_NAMESPACE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const MATERIAL_NAMESPACE = "http://schemas.microsoft.com/3dmanufacturing/material/2015/02";
const MODEL_RELATIONSHIP = "http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel";
const THUMBNAIL_PATH = "Metadata/thumbnail.png";
const THUMBNAIL_RELATIONSHIP = "http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail";
const DEFAULT_COLOR = "#D97813";

// The package picture (3MF Core, "Package thumbnail"), as PrusaSlicer writes it: file browsers and slicers show it.
const contentTypes = (thumbnail: boolean) => `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
${thumbnail ? '  <Default Extension="png" ContentType="image/png"/>\n' : ""}</Types>
`;

const rootRelationships = (thumbnail: boolean) => `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/${MODEL_PATH}" Id="rel0" Type="${MODEL_RELATIONSHIP}"/>
${thumbnail ? `  <Relationship Target="/${THUMBNAIL_PATH}" Id="rel1" Type="${THUMBNAIL_RELATIONSHIP}"/>\n` : ""}</Relationships>
`;

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Control characters and U+FFFE/U+FFFF non-characters are not allowed in XML 1.0 at all.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}

function displayColor(color: string | undefined) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : DEFAULT_COLOR;
}

/**
 * How OrcaSlicer writes a whole triangle painted with a filament (1 to 32): its state, with two bits before it that say
 * the triangle is not split, in hexadecimal, the last digit first (TriangleSelector::serialize, CONST_FILAMENTS in
 * Model.cpp). Past 32 it paints nothing.
 */
function paintColor(filament: number) {
  const hex = (value: number) => value.toString(16).toUpperCase();
  if (filament <= 2) return hex(filament * 4);
  if (filament <= 17) return `${hex(filament - 3)}C`;
  return filament <= 32 ? `${hex(filament - 18)}FC` : "";
}

/** Micrometre precision keeps the file small without moving anything a printer could see. */
function coordinate(value: number) {
  if (!Number.isFinite(value)) throw new Error("3MF export contains a non-finite vertex");
  const rounded = Math.round(value * 1e6) / 1e6;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/**
 * The colours are written twice. The core `basematerials` group still lists
 * them, but since #2332 no object or triangle points at it any more: a reader
 * that knows only the core specification sees the geometry without colours.
 * The colours themselves are in the Materials extension. Bambu Studio and OrcaSlicer
 * do not read it from files they did not write themselves; they read the
 * Materials extension's colour groups, one filament per group in the order of
 * the groups, and give an object the filament of the group the object points
 * at (bbs_3mf.cpp). So every colour has a `m:colorgroup` of its own, each
 * object points at the group of its colour, and every triangle names the group
 * of its colour too. A program that knows neither simply sees the geometry.
 *
 * OrcaSlicer and the slicers built on it do not read a colour per triangle,
 * though (#1308). So a body of more than one colour also has each triangle
 * painted with its colour's filament in their own `paint_color`, which
 * PrusaSlicer 2.9 reads too, up to 15 colours, and from which Bambu Studio 2.9
 * takes the filaments instead of asking. The filaments follow the order of the
 * colours, up to 32; past that a face is left unpainted and prints with the
 * body's filament. A body of one colour is not painted (#2332): painted faces
 * win over the filament chosen for the object in the slicer, and the slicer
 * guessed the colour change inside from the painted surface instead of the
 * bodies. The filament of its object gives it its colour (#2314), and that one
 * the slicer lets you change.
 */
export function exportMeshesTo3mf(meshes: readonly ThreeMfExportBody[], metadata: ThreeMfMetadata = {}): Uint8Array {
  return zipSync(threeMfPackageFiles(meshes, metadata), THREE_MF_ZIP_OPTIONS);
}

/**
 * The same file, packed by fflate's workers: for a 300,000-triangle export packing took 1.3 s of
 * the page's main thread. Where those workers cannot start, it is packed here as before.
 */
export async function exportMeshesTo3mfAsync(meshes: readonly ThreeMfExportBody[], metadata: ThreeMfMetadata = {}): Promise<Uint8Array> {
  const files = threeMfPackageFiles(meshes, metadata);
  try {
    return await new Promise<Uint8Array>((resolve, reject) => {
      zip(files, THREE_MF_ZIP_OPTIONS, (error, data) => (error ? reject(error) : resolve(data)));
    });
  } catch {
    return zipSync(files, THREE_MF_ZIP_OPTIONS);
  }
}

const THREE_MF_ZIP_OPTIONS = { level: 6, mtime: new Date(1980, 0, 1) } as const;

/**
 * `colorOrder`: the order the colours go into the file, and so the slicer's filaments (exportColorOrder): the order the
 * export window shows. Colours it does not name come after them, as they turn up.
 */
export type ThreeMfMetadata = {
  title?: string;
  colorOrder?: readonly string[];
  /**
   * The filament number a colour goes in as (#2636, filamentNumbers.ts): the colours without one fill the numbers
   * left free, and a number below the highest one that no colour takes is written as an unused filament.
   */
  filaments?: FilamentNumbers;
  /** Told the file's filaments in their order, null for an unused one: what layerling_export_mesh answers. */
  onFilaments?: (filaments: (string | null)[]) => void;
  /** PNG bytes of the design's picture. */
  thumbnail?: Uint8Array;
};

function threeMfPackageFiles(meshes: readonly ThreeMfExportBody[], metadata: ThreeMfMetadata) {
  const bodies = meshes
    .map((mesh) => ({ mesh, faceColors: "faceColors" in mesh ? mesh.faceColors : undefined, welded: weldExportBody(mesh) }))
    .filter(({ welded }) => welded.faceCount > 0);
  if (bodies.length === 0) {
    throw new Error("3MF export needs at least one body with triangles");
  }
  // A body's own colour counts only where a face of it shows it: a Multicolor group colours every face with its parts'
  // colours, and its own, hidden one became a filament of its own that nothing printed with.
  const found = [...new Set(bodies.flatMap(({ mesh, faceColors, welded }) => {
    const base = displayColor(mesh.color);
    if (!faceColors?.length) return [base];
    // Each colour once before it is normalised: a body of a million faces has a handful of colours.
    // Filled in a loop, in the same order: no list of a million colour strings just to fill the set (Antigravity, round 40).
    const raw = new Set<string | undefined>();
    for (let at = 0; at < welded.kept.length; at += 1) raw.add(faceColors[welded.kept[at]] || mesh.color);
    const used = [...raw].map(displayColor);
    return used.includes(base) ? [base, ...used] : used;
  }))];
  const ordered = [...new Set((metadata.colorOrder ?? []).map((color) => displayColor(color)))].filter((color) => found.includes(color));
  const inOrder = [...ordered, ...found.filter((color) => !ordered.includes(color))];
  // The filaments in their numbers (#2636): a free number below the highest gets a colour none of the others is.
  // Colours are looked up in the slots, so a body's own colour never meets the unused one.
  const slots: readonly (string | null)[] = metadata.filaments ? filamentSlots(inOrder, metadata.filaments) : inOrder;
  const unused = slots.includes(null) ? unusedFilamentColor(inOrder) : "";
  const colors = slots.map((color) => color ?? unused);
  metadata.onFilaments?.([...slots]);
  const unusedName = (index: number) => (slots[index] === null ? `Unused ${index + 1}` : `Color ${index + 1}`);
  const items: string[] = [];
  // After the material group (1) and the objects (2...): the colour groups, one per colour, in the colours' order.
  const colorGroupId = (colorIndex: number) => bodies.length + 2 + colorIndex;
  const paints = colors.length > 1 ? colors.map((_, index) => paintColor(index + 1)) : [];

  const materials = colors
    .map((color, index) => `<base name="${escapeXml(unusedName(index))}" displaycolor="${color}"/>`)
    .join("");
  const colorGroups = colors.map((color, index) => `  <m:colorgroup id="${colorGroupId(index)}"><m:color color="${color}"/></m:colorgroup>\n`).join("");
  const title = metadata.title?.trim() ? `  <metadata name="Title">${escapeXml(metadata.title.trim())}</metadata>\n` : "";
  // Written piece by piece into bytes (textChunks.ts): the model of a large mesh is not held as one text.
  const model = new TextChunks();
  model.write(`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="${CORE_NAMESPACE}" xmlns:m="${MATERIAL_NAMESPACE}">
${title}  <metadata name="Application">layerling</metadata>
 <resources>
  <basematerials id="1">${materials}</basematerials>
${colorGroups}`);

  bodies.forEach(({ mesh, faceColors, welded }, index) => {
    const id = index + 2; // 1 is the material group
    // A body whose own colour is on none of its faces points at the colour of its first face.
    const ownIndex = slots.indexOf(displayColor(mesh.color));
    const colorIndex = ownIndex >= 0 ? ownIndex : slots.indexOf(displayColor(faceColors?.[welded.kept[0]]));
    const name = escapeXml(mesh.name || `Body ${index + 1}`);
    // A body without colours of its faces is all in its own: no list of a colour per triangle is made for it, which
    // was a list of half a million entries for a large imported mesh.
    // Each face colour is normalised and looked up in the slots once, not for every triangle, and the numbers are kept
    // as a typed list (Antigravity, round 40).
    let colorNumbers: Int32Array | null = null;
    if (faceColors?.length) {
      const slotOf = new Map<string, number>();
      colorNumbers = new Int32Array(welded.faceCount);
      for (let face = 0; face < welded.faceCount; face += 1) {
        const faceColor = faceColors[welded.kept[face]];
        if (!faceColor) {
          colorNumbers[face] = colorIndex;
          continue;
        }
        let slot = slotOf.get(faceColor);
        if (slot === undefined) slotOf.set(faceColor, (slot = slots.indexOf(displayColor(faceColor))));
        colorNumbers[face] = slot;
      }
    }
    const triangleColors = colorNumbers;
    // Only a body of several colours is painted (#2332). One that is not prints in its object's filament: the colour its
    // faces show, even where its own colour is another one that some other body brought into the file.
    const painted = triangleColors ? triangleColors.some((triangleColor) => triangleColor !== triangleColors[0]) : false;
    // A body of several colours keeps its own colour for the object only where a face of it shows that colour.
    const objectColor = !triangleColors || !triangleColors.length ? colorIndex : triangleColors.includes(ownIndex) ? ownIndex : triangleColors[0];
    const plainTriangle = ` pid="${colorGroupId(colorIndex)}" p1="0"/>`;
    model.write(`${items.length ? "\n" : ""}  <object id="${id}" type="model" name="${name}" pid="${colorGroupId(objectColor)}" pindex="0"><mesh><vertices>`);
    for (let at = 0; at < welded.vertexCount * 3; at += 3) {
      // layerlingToZUp, without a list per point.
      model.write(`<vertex x="${coordinate(welded.vertices[at])}" y="${coordinate(-welded.vertices[at + 2])}" z="${coordinate(welded.vertices[at + 1])}"/>`);
    }
    model.write("</vertices><triangles>");
    for (let face = 0; face < welded.faceCount; face += 1) {
      if (!triangleColors) {
        model.write(`<triangle v1="${welded.faces[face * 3]}" v2="${welded.faces[face * 3 + 1]}" v3="${welded.faces[face * 3 + 2]}"${plainTriangle}`);
        continue;
      }
      const triangleColor = triangleColors[face];
      const paint = painted ? paints[triangleColor] : undefined;
      model.write(`<triangle v1="${welded.faces[face * 3]}" v2="${welded.faces[face * 3 + 1]}" v3="${welded.faces[face * 3 + 2]}" pid="${colorGroupId(triangleColor)}" p1="0"${paint ? ` paint_color="${paint}"` : ""}/>`);
    }
    model.write("</triangles></mesh></object>");
    items.push(`  <item objectid="${id}"/>`);
  });

  model.write(`
 </resources>
 <build>
${items.join("\n")}
 </build>
</model>
`);

  const thumbnail = metadata.thumbnail?.byteLength ? metadata.thumbnail : null;
  return {
    "[Content_Types].xml": strToU8(contentTypes(Boolean(thumbnail))),
    "_rels/.rels": strToU8(rootRelationships(Boolean(thumbnail))),
    [MODEL_PATH]: model.bytes(),
    // A PNG is packed already: stored as it is.
    ...(thumbnail ? { [THUMBNAIL_PATH]: [thumbnail, { level: 0 }] as [Uint8Array, { level: 0 }] } : {}),
  };
}
