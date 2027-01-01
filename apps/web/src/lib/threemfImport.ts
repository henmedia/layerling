import { unzipBoundedEntries } from "@/lib/boundedUnzip";
import { importedMeshName, importedShapeFromTriangleSoup, type MeshPlacement } from "@/lib/stlImport";
import type { WorkplaneShape } from "@/types/layerling";
import { normalizeHexColor, placeColoredParts } from "@/lib/coloredImport";
import { withSlicerPaint } from "@/lib/importedPaint";
import { closeSeams } from "@/lib/meshSeams";
import { openscadCutColour, recolourOpenscadCutFaces } from "@/lib/openscadCutFaces";
import { paintColouredBodies } from "@/lib/paintedColourBodies";
import { SLICER_PAINT_MAX_PIECES, slicerPaintPieces } from "@/lib/slicerPaint";

// ---------------------------------------------------------------------------
// 3MF spec: https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md
//
// A 3MF file is a ZIP archive containing (at minimum):
//   3D/3dmodel.model  — UTF-8 XML with vertices and triangles
//
// Coordinate system: Z-up (same as slicers), in the unit the <model> element names (millimetres when it names none).
// We apply the same zUpToLayerling transform used for STL/OBJ (meshCoordinates.ts; written out in extractObjectMesh).
// A transform is applied as 3MF row-major 3×4: [m00..m02 | m10..m12 | m20..m22 | m30..m32].
// ---------------------------------------------------------------------------

/** A 4×4 column-major transform matrix from the 3MF "m" attribute (12 values, row-major in spec). */
type Matrix4x3 = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
  number, number, number,
];

const IDENTITY_M: Matrix4x3 = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

function parseMatrix(attr: string | null): Matrix4x3 {
  if (!attr) return IDENTITY_M;
  const values = attr.trim().split(/\s+/).map(Number);
  if (values.length !== 12 || values.some((v) => !Number.isFinite(v))) return IDENTITY_M;
  return values as unknown as Matrix4x3;
}

/**
 * Millimetres per unit of a model file (3MF Core, ST_Unit). Each model file of a package names its own unit: Blender
 * writes metres, Fusion 360 can write inches or centimetres, and read as millimetres such a part came in 1000, 25.4
 * or 10 times too small.
 */
const MILLIMETRES_PER_UNIT = new Map([["micron", 0.001], ["millimeter", 1], ["centimeter", 10], ["inch", 25.4], ["foot", 304.8], ["meter", 1000]]);

function modelUnitScale(doc: Document) {
  // No unit, or one the specification does not know, is millimetres: as the file was read so far.
  return MILLIMETRES_PER_UNIT.get((doc.documentElement?.getAttribute("unit") ?? "").trim().toLowerCase()) ?? 1;
}

/**
 * A transform in millimetres: only its offset is a length, in the unit of the file the transform is written in. The
 * vertices it moves are scaled by the unit of their own file, which may be another one.
 */
function transformInMillimetres(m: Matrix4x3, unitScale: number): Matrix4x3 {
  if (unitScale === 1 || m === IDENTITY_M) return m;
  return [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9] * unitScale, m[10] * unitScale, m[11] * unitScale];
}

function isIdentity(m: Matrix4x3) {
  return m === IDENTITY_M || (
    m[0] === 1 && m[1] === 0 && m[2] === 0 &&
    m[3] === 0 && m[4] === 1 && m[5] === 0 &&
    m[6] === 0 && m[7] === 0 && m[8] === 1 &&
    m[9] === 0 && m[10] === 0 && m[11] === 0
  );
}

/** Whether the transform mirrors: the determinant of its 3×3 part is negative. */
function mirrors(m: Matrix4x3) {
  if (isIdentity(m)) return false;
  return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]) < 0;
}

/** Whether the transform's 3×3 linear part collapses every 3D shape to a point or 1D line (all row-pair cross products are zero). */
function collapsesArea(m: Matrix4x3) {
  if (isIdentity(m)) return false;
  const crossZero = (a0: number, a1: number, a2: number, b0: number, b1: number, b2: number) =>
    a1 * b2 === a2 * b1 && a2 * b0 === a0 * b2 && a0 * b1 === a1 * b0;
  return crossZero(m[0], m[1], m[2], m[3], m[4], m[5])
    && crossZero(m[3], m[4], m[5], m[6], m[7], m[8])
    && crossZero(m[6], m[7], m[8], m[0], m[1], m[2]);
}

/** Farben und Namen einer Modelldatei, nach ihren Ressourcen-ids. */
type PropertyGroups = {
  colorGroups: Map<string, Array<string | undefined>>;
  baseMaterials: Map<string, Array<{ name?: string; color?: string }>>;
  /** The groups whose colours lie in a picture, which is not read: all of a group, or those of its entries that show one. */
  textures: Map<string, "all" | Set<number>>;
};

type FastVertices = { coords: Float64Array; count: number };
type FastTriangles = {
  v: Int32Array;
  count: number;
  pid: Array<string | null> | null;
  p1: Array<string | null> | null;
  /** The slicer's paint of the triangles that have some (`paint_color`, else `slic3rpe:mmu_segmentation`), by triangle. */
  paint: Map<number, string> | null;
};

/** One model file of the package, with its objects by id and the millimetres one of its units is long. */
type ModelPart = {
  objects: Map<string, Element>;
  doc: Document;
  properties: PropertyGroups;
  unitScale: number;
  saved: boolean;
  fastAttrPrefix: string;
  fastVertices: Map<string, FastVertices>;
  fastTriangles: Map<string, FastTriangles>;
  validatedObjects: Set<Element>;
  /** Written by OpenSCAD, whose cut faces have a colour nobody chose (openscadCutFaces.ts). */
  openscad: boolean;
};

export type ThreeMfReadOptions = {
  /**
   * Read every number as millimetres, whatever unit the file names: how every 3MF was read before the unit counted.
   * A design keeps the file and reads it again when it opens; one saved with that reading opens with it.
   */
  ignoreUnit?: boolean;
  /** The file kept in a saved design: a number left out counts as 0, as when it was imported, so the design still opens. */
  saved?: boolean;
  /**
   * Read the faces painted in the slicer (slicerPaint.ts): a painted triangle is split as the slicer split it, and each
   * piece keeps the colour of its filament. Only an import does: a design rebuilds a body from its kept file as it was
   * read before, and a body that came with paint carries its own mesh.
   */
  paint?: boolean;
};

/** How deep components may nest before we assume a loop. */
const MAX_COMPONENT_DEPTH = 16;
/**
 * Objects visited and triangles gathered at most. Components may name the same object many times on each level: a
 * few kilobytes nesting four components 16 deep asked for 4^16 visits, and repeating a mesh that often for its
 * triangles (Antigravity round 32). Far above any slicer project (hundreds of parts).
 */
const MAX_COMPONENT_VISITS = 20_000;
const MAX_GATHERED_TRIANGLES = 10_000_000;
/** Total split paint pieces evaluated per 3MF import (kept or discarded), as many as the triangles one import may gather. */
const MAX_PAINT_SPLIT_PIECES = MAX_GATHERED_TRIANGLES;
/** Total discarded split paint pieces (incomplete or uniform-colour splits) allowed per 3MF import. */
const MAX_DISCARDED_PAINT_PIECES = 500_000;
/** Total hexadecimal paint characters parsed per 3MF import (stops long unsplit 'F'-run floods). */
const MAX_PAINT_NIBBLES = 20_000_000;
/** The files of a package that are read: model files (in any folder, as p:path names them), package rels, and the slicers' notes. */
const THREE_MF_READ_ENTRY = /(\.model$)|(^metadata\/[^/]+\.(config|xml)$)|(^_rels\/\.rels$)/i;
/** What the files read may unpack to together, as their directory claims it. */
const THREE_MF_UNPACKED_BYTES = 1024 * 1024 * 1024;
const tooManyParts = () => new Error("3MF file repeats its parts more often than can be read");
const paintTooComplex = () => new Error("3MF file paint data exceeds supported limits");

function localName(element: Element) {
  return element.localName || element.nodeName.replace(/^.*:/, "");
}

/** Elemente nach ihrem Namen ohne Praefix - die Materials-Erweiterung schreibt `m:colorgroup`. */
function elementsByLocalName(root: Document | Element, name: string) {
  // Asked by name, prefixed or not, instead of walking every element of a mesh of millions. None found is an answer
  // too: a file in one colour has no colorgroup, and looking again by walking every vertex and triangle took longer
  // than everything else. Only a document that cannot be asked by name is walked.
  if (typeof root.getElementsByTagNameNS === "function") return [...root.getElementsByTagNameNS("*", name)];
  return [...root.getElementsByTagName("*")].filter((element) => localName(element) === name);
}

function parseProperties(doc: Document): PropertyGroups {
  const colorGroups = new Map<string, Array<string | undefined>>();
  elementsByLocalName(doc, "colorgroup").forEach((group) => {
    const id = group.getAttribute("id");
    if (!id) return;
    colorGroups.set(id, [...group.children].filter((child) => localName(child) === "color").map((color) => normalizeHexColor(color.getAttribute("color"))));
  });
  const baseMaterials = new Map<string, Array<{ name?: string; color?: string }>>();
  elementsByLocalName(doc, "basematerials").forEach((group) => {
    const id = group.getAttribute("id");
    if (!id) return;
    baseMaterials.set(id, [...group.children].filter((child) => localName(child) === "base").map((base) => ({
      name: base.getAttribute("name") ?? undefined,
      color: normalizeHexColor(base.getAttribute("displaycolor")),
    })));
  });
  const textures: PropertyGroups["textures"] = new Map();
  elementsByLocalName(doc, "texture2dgroup").forEach((group) => {
    const id = group.getAttribute("id");
    if (id) textures.set(id, "all");
  });
  addMixedColors(doc, colorGroups, baseMaterials, textures);
  return { colorGroups, baseMaterials, textures };
}

/**
 * The colours a file mixes (Materials extension): materials in shares (`compositematerials`) and several properties laid
 * over one another (`multiproperties`), each entry with the one colour it shows, kept beside the colour groups. Bodies
 * that point at one came in without their colours, and nothing said so.
 */
function addMixedColors(doc: Document, colorGroups: PropertyGroups["colorGroups"], baseMaterials: PropertyGroups["baseMaterials"], textures: PropertyGroups["textures"]) {
  const numbers = (element: Element, name: string) => (element.getAttribute(name) ?? "").trim().split(/\s+/).filter(Boolean).map(Number);
  elementsByLocalName(doc, "compositematerials").forEach((group) => {
    const id = group.getAttribute("id");
    if (!id) return;
    const materials = baseMaterials.get(group.getAttribute("matid") ?? "");
    const mixed = numbers(group, "matindices").map((index) => materials?.[index]?.color);
    colorGroups.set(id, [...group.children].filter((child) => localName(child) === "composite").map((composite) => {
      const shares = numbers(composite, "values");
      const sum = [0, 0, 0];
      let whole = 0;
      mixed.forEach((color, index) => {
        const share = shares[index];
        if (!color || !(share > 0) || !Number.isFinite(share)) return;
        whole += share;
        for (let channel = 0; channel < 3; channel += 1) sum[channel] += share * parseInt(color.slice(1 + channel * 2, 3 + channel * 2), 16);
      });
      return whole > 0 ? `#${sum.map((value) => Math.round(value / whole).toString(16).padStart(2, "0")).join("")}` : undefined;
    }));
  });
  const multiple = elementsByLocalName(doc, "multiproperties");
  if (!multiple.length) return;
  // A wholly transparent colour shows the layer below it.
  const clear = new Map<string, Set<number>>();
  elementsByLocalName(doc, "colorgroup").forEach((group) => {
    const entries = [...group.children].filter((child) => localName(child) === "color");
    clear.set(group.getAttribute("id") ?? "", new Set(entries.flatMap((color, index) => (/^#?[0-9a-f]{6}00$/i.test((color.getAttribute("color") ?? "").trim()) ? [index] : []))));
  });
  multiple.forEach((group) => {
    const id = group.getAttribute("id");
    if (!id) return;
    const layers = (group.getAttribute("pids") ?? "").trim().split(/\s+/).filter(Boolean);
    const pictured = new Set<number>();
    colorGroups.set(id, [...group.children].filter((child) => localName(child) === "multi").map((multi, entry) => {
      const indices = numbers(multi, "pindices");
      for (let layer = layers.length - 1; layer >= 0; layer -= 1) {
        if (textures.has(layers[layer])) pictured.add(entry);
        // An index left out is the first one of its layer.
        const index = indices[layer] ?? 0;
        const color = colorGroups.get(layers[layer])?.[index] ?? baseMaterials.get(layers[layer])?.[index]?.color;
        if (color && !clear.get(layers[layer])?.has(index)) return color;
      }
      return undefined;
    }));
    if (pictured.size) textures.set(id, pictured);
  });
}

function isXmlWs(code: number) {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function isFastXmlAttrName(xml: string, start: number, end: number): boolean {
  if (start >= end) return false;
  const c0 = xml.charCodeAt(start);
  if (!((c0 >= 65 && c0 <= 90) || (c0 >= 97 && c0 <= 122) || c0 === 95)) return false;
  for (let i = start + 1; i < end; i += 1) {
    const c = xml.charCodeAt(i);
    if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95 || c === 45 || c === 46)) return false;
  }
  return true;
}

function hasFastXmlAttrValue(xml: string, start: number, end: number): boolean {
  for (let i = start; i < end; i += 1) {
    const c = xml.charCodeAt(i);
    if (c < 32 || c === 60) return false;
  }
  return true;
}

function rootHasXmlnsPrefix(xml: string, prefix: string): boolean {
  let pos = 0;
  while (pos < xml.length) {
    const lt = xml.indexOf("<", pos);
    if (lt < 0) return false;
    const next = xml.charCodeAt(lt + 1);
    if (next === 63) {
      const end = xml.indexOf("?>", lt + 2);
      if (end < 0) return false;
      pos = end + 2;
      continue;
    }
    if (next === 33) {
      if (xml.startsWith("<!--", lt)) {
        const end = xml.indexOf("-->", lt + 4);
        if (end < 0) return false;
        pos = end + 3;
        continue;
      }
      const end = xml.indexOf(">", lt + 2);
      if (end < 0) return false;
      pos = end + 1;
      continue;
    }
    const gt = xml.indexOf(">", lt + 1);
    if (gt < 0) return false;
    return new RegExp(`\\sxmlns:${prefix}\\s*=\\s*(?:"[^"]+"|'[^']+')`).test(xml.slice(lt, gt + 1));
  }
  return false;
}

function parseFastNonNegInt(xml: string, start: number, end: number, saved: boolean): number {
  let at = start;
  while (at < end && isXmlWs(xml.charCodeAt(at))) at += 1;
  let stop = end;
  while (stop > at && isXmlWs(xml.charCodeAt(stop - 1))) stop -= 1;
  if (at >= stop) return saved ? 0 : -1;
  let value = 0;
  for (let i = at; i < stop; i += 1) {
    const c = xml.charCodeAt(i);
    if (c < 48 || c > 57) {
      const n = Number(xml.slice(at, stop));
      return Number.isInteger(n) && n >= 0 && n <= 0x7fffffff ? n : -1;
    }
    value = value * 10 + (c - 48);
    if (value > 0x7fffffff) return -1;
  }
  return value;
}

function parseFastAttrNumber(xml: string, start: number, end: number, saved: boolean): number {
  let at = start;
  while (at < end && isXmlWs(xml.charCodeAt(at))) at += 1;
  if (at >= end) return saved ? 0 : Number.NaN;
  return Number(xml.slice(start, end));
}

function parseFastVerticesBlock(xml: string, from: number, to: number, saved: boolean): FastVertices | null {
  let cap = 1024;
  let coords = new Float64Array(cap * 3);
  let count = 0;
  let at = from;
  while (at < to) {
    while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
    if (at >= to) break;
    // Must be `<vertex ` (followed by whitespace)
    if (xml.charCodeAt(at) !== 60 || !xml.startsWith("<vertex", at)) return null;
    at += 7;
    if (at >= to || !isXmlWs(xml.charCodeAt(at))) return null;
    let x = saved ? 0 : Number.NaN;
    let y = saved ? 0 : Number.NaN;
    let z = saved ? 0 : Number.NaN;
    let seenX = false, seenY = false, seenZ = false;
    let seenOther: Set<string> | null = null;
    let closed = false;
    while (at < to) {
      while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
      if (at >= to) return null;
      const ch = xml.charCodeAt(at);
      if (ch === 47) { // '/'
        if (at + 1 >= to || xml.charCodeAt(at + 1) !== 62) return null;
        at += 2;
        closed = true;
        break;
      }
      if (ch === 62) return null; // non-self-closing -> let DOMParser handle
      const nameStart = at;
      while (at < to) {
        const c = xml.charCodeAt(at);
        if (c === 61 || isXmlWs(c) || c === 47 || c === 62) break;
        at += 1;
      }
      const nameEnd = at;
      if (nameEnd === nameStart) return null;
      while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
      if (at >= to || xml.charCodeAt(at) !== 61) return null; // '='
      at += 1;
      while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
      if (at >= to) return null;
      const quote = xml.charCodeAt(at);
      if (quote !== 34 && quote !== 39) return null; // '"' or '\''
      at += 1;
      const valStart = at;
      const valEnd = xml.indexOf(quote === 34 ? "\"" : "'", at);
      if (valEnd < 0 || valEnd >= to || !hasFastXmlAttrValue(xml, valStart, valEnd)) return null;
      at = valEnd + 1;
      if (at < to) {
        const after = xml.charCodeAt(at);
        if (!isXmlWs(after) && after !== 47) return null;
      }
      let matchedKnown = false;
      if (nameEnd - nameStart === 1) {
        const nc = xml.charCodeAt(nameStart);
        if (nc === 120) { if (seenX) return null; seenX = true; x = parseFastAttrNumber(xml, valStart, valEnd, saved); matchedKnown = true; }
        else if (nc === 121) { if (seenY) return null; seenY = true; y = parseFastAttrNumber(xml, valStart, valEnd, saved); matchedKnown = true; }
        else if (nc === 122) { if (seenZ) return null; seenZ = true; z = parseFastAttrNumber(xml, valStart, valEnd, saved); matchedKnown = true; }
      }
      if (!matchedKnown) {
        if (!isFastXmlAttrName(xml, nameStart, nameEnd)) return null;
        const attrName = xml.slice(nameStart, nameEnd);
        if (attrName === "xmlns" || seenOther?.has(attrName)) return null;
        (seenOther ??= new Set()).add(attrName);
      }
    }
    if (!closed) return null;
    if (count === cap) {
      cap *= 2;
      const next = new Float64Array(cap * 3);
      next.set(coords);
      coords = next;
    }
    coords[count * 3] = x;
    coords[count * 3 + 1] = y;
    coords[count * 3 + 2] = z;
    count += 1;
  }
  return { coords, count };
}

function parseFastTrianglesBlock(xml: string, from: number, to: number, saved: boolean, allowSlic3rpe: boolean): FastTriangles | null {
  let cap = 1024;
  let v = new Int32Array(cap * 3);
  let pid: Array<string | null> | null = null;
  let p1: Array<string | null> | null = null;
  let paint: Map<number, string> | null = null;
  let count = 0;
  let at = from;
  while (at < to) {
    while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
    if (at >= to) break;
    if (xml.charCodeAt(at) !== 60 || !xml.startsWith("<triangle", at)) return null;
    at += 9;
    if (at >= to || !isXmlWs(xml.charCodeAt(at))) return null;
    let v1 = saved ? 0 : -1;
    let v2 = saved ? 0 : -1;
    let v3 = saved ? 0 : -1;
    let seenV1 = false, seenV2 = false, seenV3 = false, seenPid = false, seenP1 = false, seenPaint = false, seenPrusaPaint = false;
    let seenOther: Set<string> | null = null;
    let triPid: string | null = null;
    let triP1: string | null = null;
    let triPaint: string | null = null;
    let triPrusaPaint: string | null = null;
    let closed = false;
    while (at < to) {
      while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
      if (at >= to) return null;
      const ch = xml.charCodeAt(at);
      if (ch === 47) {
        if (at + 1 >= to || xml.charCodeAt(at + 1) !== 62) return null;
        at += 2;
        closed = true;
        break;
      }
      if (ch === 62) return null;
      const nameStart = at;
      while (at < to) {
        const c = xml.charCodeAt(at);
        if (c === 61 || isXmlWs(c) || c === 47 || c === 62) break;
        at += 1;
      }
      const nameEnd = at;
      const nameLen = nameEnd - nameStart;
      if (nameLen === 0) return null;
      while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
      if (at >= to || xml.charCodeAt(at) !== 61) return null;
      at += 1;
      while (at < to && isXmlWs(xml.charCodeAt(at))) at += 1;
      if (at >= to) return null;
      const quote = xml.charCodeAt(at);
      if (quote !== 34 && quote !== 39) return null;
      at += 1;
      const valStart = at;
      const valEnd = xml.indexOf(quote === 34 ? "\"" : "'", at);
      if (valEnd < 0 || valEnd >= to || !hasFastXmlAttrValue(xml, valStart, valEnd)) return null;
      at = valEnd + 1;
      if (at < to) {
        const after = xml.charCodeAt(at);
        if (!isXmlWs(after) && after !== 47) return null;
      }
      const n0 = xml.charCodeAt(nameStart);
      let matchedKnown = false;
      if (nameLen === 2 && n0 === 118) { // v1, v2, v3
        const n1 = xml.charCodeAt(nameStart + 1);
        if (n1 === 49) { if (seenV1) return null; seenV1 = true; v1 = parseFastNonNegInt(xml, valStart, valEnd, saved); matchedKnown = true; }
        else if (n1 === 50) { if (seenV2) return null; seenV2 = true; v2 = parseFastNonNegInt(xml, valStart, valEnd, saved); matchedKnown = true; }
        else if (n1 === 51) { if (seenV3) return null; seenV3 = true; v3 = parseFastNonNegInt(xml, valStart, valEnd, saved); matchedKnown = true; }
      } else if (nameLen === 3 && n0 === 112 && xml.charCodeAt(nameStart + 1) === 105 && xml.charCodeAt(nameStart + 2) === 100) { // pid
        if (seenPid) return null;
        seenPid = true;
        triPid = xml.slice(valStart, valEnd);
        matchedKnown = true;
      } else if (nameLen === 2 && n0 === 112 && xml.charCodeAt(nameStart + 1) === 49) { // p1
        if (seenP1) return null;
        seenP1 = true;
        triP1 = xml.slice(valStart, valEnd);
        matchedKnown = true;
      } else if (nameLen === 11 && n0 === 112 && xml.startsWith("paint_color", nameStart)) {
        if (seenPaint) return null;
        seenPaint = true;
        triPaint = xml.slice(valStart, valEnd);
        matchedKnown = true;
      } else if (nameLen === 25 && n0 === 115 && xml.startsWith("slic3rpe:mmu_segmentation", nameStart)) {
        if (!allowSlic3rpe || seenPrusaPaint) return null;
        seenPrusaPaint = true;
        triPrusaPaint = xml.slice(valStart, valEnd);
        matchedKnown = true;
      }
      if (!matchedKnown) {
        if (!isFastXmlAttrName(xml, nameStart, nameEnd)) return null;
        const attrName = xml.slice(nameStart, nameEnd);
        if (attrName === "xmlns" || seenOther?.has(attrName)) return null;
        (seenOther ??= new Set()).add(attrName);
      }
    }
    if (!closed) return null;
    if (count === cap) {
      cap *= 2;
      const nextV = new Int32Array(cap * 3);
      nextV.set(v);
      v = nextV;
    }
    v[count * 3] = v1;
    v[count * 3 + 1] = v2;
    v[count * 3 + 2] = v3;
    if (triPid !== null) {
      if (!pid) pid = new Array<string | null>(count).fill(null);
      pid.push(triPid);
    } else if (pid) {
      pid.push(null);
    }
    if (triP1 !== null) {
      if (!p1) p1 = new Array<string | null>(count).fill(null);
      p1.push(triP1);
    } else if (p1) {
      p1.push(null);
    }
    // Bambu Studio's attribute first, as it reads only that one; PrusaSlicer's where it is the only one.
    const triPainted = triPaint || triPrusaPaint;
    if (triPainted) {
      if (!paint) paint = new Map();
      paint.set(count, triPainted);
    }
    count += 1;
  }
  return { v, count, pid, p1, paint };
}

/**
 * Extracts plain `<vertices>...</vertices>` and `<triangles>...</triangles>` blocks directly into typed arrays before
 * handing the tiny structural XML skeleton to DOMParser. Any block containing comments, CDATA, entities, or unusual
 * markup is left untouched for DOMParser so edge cases and XML errors behave identically.
 */
function stripFastMeshBlocks(xml: string, saved: boolean) {
  const fastVertices = new Map<string, FastVertices>();
  const fastTriangles = new Map<string, FastTriangles>();
  // Pick a sentinel attribute prefix absent from the untrusted XML so crafted markup cannot spoof a fast block id.
  let fastAttrPrefix = "data-lyl-fast";
  while (xml.includes(fastAttrPrefix)) fastAttrPrefix += "x";
  const chunks: string[] = [];
  let cursor = 0;
  let pos = 0;
  let nextId = 0;
  const placeFrom = (text: string, from: number) => {
    const at = xml.indexOf(text, from);
    return at < 0 ? Number.POSITIVE_INFINITY : at;
  };
  let nextBang = -1;
  let nextPi = -1;
  let nextAmp = -1;
  const allowSlic3rpe = rootHasXmlnsPrefix(xml, "slic3rpe");

  while (pos < xml.length) {
    const lt = xml.indexOf("<", pos);
    if (lt < 0) break;
    if (xml.charCodeAt(lt + 1) === 33) { // '!' comment or CDATA
      if (xml.startsWith("<!--", lt)) {
        const end = xml.indexOf("-->", lt + 4);
        pos = end < 0 ? xml.length : end + 3;
        continue;
      }
      if (xml.startsWith("<![CDATA[", lt)) {
        const end = xml.indexOf("]]>", lt + 9);
        pos = end < 0 ? xml.length : end + 3;
        continue;
      }
    }
    const isVerts = xml.startsWith("<vertices>", lt);
    const isTris = !isVerts && xml.startsWith("<triangles>", lt);
    if (!isVerts && !isTris) {
      pos = lt + 1;
      continue;
    }
    const openLen = isVerts ? 10 : 11;
    const closeTag = isVerts ? "</vertices>" : "</triangles>";
    const innerStart = lt + openLen;
    const closeAt = xml.indexOf(closeTag, innerStart);
    if (closeAt < 0) {
      pos = innerStart;
      continue;
    }
    // Any XML comment/CDATA/PI or entity inside the block -> leave for DOMParser.
    // Each place is looked for again only once passed: from every block to the end of the file, a package of thousands
    // of small objects was read through thousands of times.
    if (nextBang < innerStart) nextBang = placeFrom("<!", innerStart);
    if (nextPi < innerStart) nextPi = placeFrom("<?", innerStart);
    if (nextAmp < innerStart) nextAmp = placeFrom("&", innerStart);
    if (nextBang < closeAt || nextPi < closeAt || nextAmp < closeAt) {
      pos = closeAt + closeTag.length;
      continue;
    }
    if (isVerts) {
      const parsed = parseFastVerticesBlock(xml, innerStart, closeAt, saved);
      if (parsed) {
        const id = String(nextId++);
        fastVertices.set(id, parsed);
        chunks.push(xml.slice(cursor, lt), `<vertices ${fastAttrPrefix}-v="${id}"/>`);
        cursor = closeAt + closeTag.length;
      }
    } else {
      const parsed = parseFastTrianglesBlock(xml, innerStart, closeAt, saved, allowSlic3rpe);
      if (parsed) {
        const id = String(nextId++);
        fastTriangles.set(id, parsed);
        chunks.push(xml.slice(cursor, lt), `<triangles ${fastAttrPrefix}-t="${id}"/>`);
        cursor = closeAt + closeTag.length;
      }
    }
    pos = closeAt + closeTag.length;
  }

  if (!chunks.length) return { xml, fastVertices, fastTriangles, fastAttrPrefix };
  chunks.push(xml.slice(cursor));
  return { xml: chunks.join(""), fastVertices, fastTriangles, fastAttrPrefix };
}

function parseXmlString(xml: string, what: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) throw new Error(`${what} is invalid: ${parseError.textContent?.slice(0, 120)}`);
  return doc;
}

function parseXml(bytes: Uint8Array, what: string) {
  return parseXmlString(new TextDecoder("utf-8").decode(bytes), what);
}

/**
 * Bambu Studio's model_settings.config. It writes some settings of an object as they are, quotes and all
 * (`value=""Bambu Lab X1 Carbon 0.4 nozzle";"Bambu Lab X1 0.4 nozzle""`), which is no XML: with that one line the names,
 * filaments and plates of every object were lost. Only a file that cannot be read has its values put right and is read again.
 */
function parseModelSettings(bytes: Uint8Array) {
  const what = "model_settings.config";
  try {
    return parseXml(bytes, what);
  } catch {
    const xml = new TextDecoder("utf-8").decode(bytes);
    // Forwards only, each value from its start to the next end: as one expression, values without an end cost their number times the length.
    const starts = /<metadata\b[^<>]*?\svalue="/g;
    // The end of the tag, its closing tag or the key, the only other attribute such a line has: a value may hold what looks like one.
    const ends = /"(?=\s*(?:\/>|>\s*<\/metadata|\skey="))/g;
    let mended = "";
    let done = 0;
    for (let start = starts.exec(xml); start; start = starts.exec(xml)) {
      const from = starts.lastIndex;
      ends.lastIndex = from;
      const end = ends.exec(xml);
      if (!end) break;
      mended += xml.slice(done, from)
        + xml.slice(from, end.index).replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      done = end.index;
      starts.lastIndex = done;
    }
    return parseXmlString(mended + xml.slice(done), what);
  }
}

function parseModelPart(bytes: Uint8Array, options: ThreeMfReadOptions): ModelPart {
  const saved = options.saved === true;
  const rawXml = new TextDecoder("utf-8").decode(bytes);
  const { xml, fastVertices, fastTriangles, fastAttrPrefix } = stripFastMeshBlocks(rawXml, saved);
  const doc = parseXmlString(xml, "3MF XML");
  const objects = new Map<string, Element>();
  doc.querySelectorAll("object").forEach((el) => {
    const id = el.getAttribute("id");
    if (id) objects.set(id, el);
  });
  return {
    doc,
    objects,
    properties: parseProperties(doc),
    unitScale: options.ignoreUnit ? 1 : modelUnitScale(doc),
    saved,
    fastAttrPrefix,
    fastVertices,
    fastTriangles,
    validatedObjects: new Set(),
    openscad: writtenByOpenscad(doc),
  };
}

/** The program the file names as the one that wrote it. */
function applicationOf(doc: Document) {
  return [...(doc.documentElement?.children ?? [])].find((child) => localName(child) === "metadata" && child.getAttribute("name") === "Application")?.textContent;
}

/** OpenSCAD names itself in the metadata, and where those are switched off its objects "OpenSCAD Model" or, several, "OpenSCAD Model 1". */
function writtenByOpenscad(doc: Document) {
  const application = applicationOf(doc);
  return typeof application === "string"
    ? /^\s*openscad\b/i.test(application)
    : /^OpenSCAD Model( \d+)?$/.test(doc.querySelector("object")?.getAttribute("name") ?? "");
}

/** Normalizes a ZIP entry or 3MF internal path to forward slashes without leading slashes, lowercase. */
function normalizePackagePath(path: string) {
  return path.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
}

function collapsePackagePath(path: string) {
  const parts: string[] = [];
  for (const segment of path.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!parts.length) return null;
      parts.pop();
      continue;
    }
    parts.push(segment);
  }
  return parts.join("/").toLowerCase();
}

function decodePackagePath(path: string) {
  if (!path.includes("%")) return path;
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** Resolves an internal 3MF path (absolute, relative to `fromPartPath`, or percent-encoded) against the package entries. */
function resolvePackagePath(rawPath: string, fromPartPath: string, keyByLowerCase: ReadonlyMap<string, string>): string | null {
  const slashPath = rawPath.replace(/\\/g, "/");
  const isAbsolute = slashPath.startsWith("/");
  const baseDir = !isAbsolute && fromPartPath.includes("/") ? fromPartPath.slice(0, fromPartPath.lastIndexOf("/") + 1) : "";
  for (const candidate of [slashPath, decodePackagePath(slashPath)]) {
    const direct = normalizePackagePath(candidate);
    if (keyByLowerCase.has(direct)) return direct;
    const collapsed = collapsePackagePath(isAbsolute ? candidate : `${baseDir}${candidate}`);
    if (collapsed && keyByLowerCase.has(collapsed)) return collapsed;
  }
  return null;
}

/** The raw production extension p:path attribute on a <component> or <item>. */
function rawComponentPath(element: Element): string | null {
  return element.getAttribute("p:path")
    ?? element.getAttributeNS("http://schemas.microsoft.com/3dmanufacturing/production/2015/06", "path")
    ?? null;
}

/** The production extension's p:path, which names another model file of the package. */
function componentPath(component: Element): string | null {
  const path = rawComponentPath(component);
  return path ? normalizePackagePath(path) : null;
}

/**
 * Was ein Slicer-Projekt ueber Filamente weiss. Bambu Studio und OrcaSlicer
 * legen das Filament je Objekt und Teil in `model_settings.config` ab und die
 * Farben der Filamente in `project_settings.config`; PrusaSlicer je Objekt und
 * Volumen (als Dreiecksbereich) in `Slic3r_PE_model.config`, die Farben in
 * `Slic3r_PE.config`. Das Filament 0 heisst: das des Objekts.
 */
type SlicerFilaments = {
  colors: Array<string | undefined>;
  objectExtruder: Map<string, number>;
  partExtruder: Map<string, number>;
  /** Ein Volumen, das nicht druckt (Modifier, negatives Volumen, Stuetzblocker), traegt `skip`. */
  volumes: Map<string, Array<{ first: number; last: number; extruder: number; skip: boolean }>>;
  /** Wie der Slicer ein Objekt nennt. */
  objectNames: Map<string, string>;
  /** What Bambu Studio and OrcaSlicer call a part, by `object/part` as `partExtruder`. */
  partNames: Map<string, string>;
};

function fileByName(files: Record<string, Uint8Array>, name: string) {
  const wanted = normalizePackagePath(name);
  const key = Object.keys(files).find((entry) => normalizePackagePath(entry) === wanted);
  return key ? files[key] : undefined;
}

function metadataOf(element: Element, key: string) {
  const entry = [...element.children].find((child) => localName(child) === "metadata" && child.getAttribute("key") === key);
  return entry?.getAttribute("value") ?? undefined;
}

function requiredAttrNumber(el: Element, name: string, missingIsZero = false) {
  const raw = el.getAttribute(name);
  if (missingIsZero) return Number(raw);
  if (raw === null || !raw.trim()) return Number.NaN;
  return Number(raw);
}

function extruderOf(element: Element) {
  const value = Number(metadataOf(element, "extruder"));
  return Number.isInteger(value) && value > 0 ? value : 0;
}

/** PrusaSlicer: ein Volumen ist Modifier, negatives Volumen oder Stuetzblocker/-erzwinger statt Teil. */
function prusaVolumeSkipped(volume: Element) {
  if (metadataOf(volume, "modifier") === "1") return true;
  const type = metadataOf(volume, "volume_type");
  return type !== undefined && type !== "ModelPart";
}

function readSlicerFilaments(files: Record<string, Uint8Array>): SlicerFilaments | null {
  const result: SlicerFilaments = { colors: [], objectExtruder: new Map(), partExtruder: new Map(), volumes: new Map(), objectNames: new Map(), partNames: new Map() };
  let found = false;

  const bambuModel = fileByName(files, "Metadata/model_settings.config");
  if (bambuModel) {
    try {
      const doc = parseModelSettings(bambuModel);
      elementsByLocalName(doc, "object").forEach((object) => {
        const id = object.getAttribute("id");
        if (!id) return;
        found = true;
        // An object without one prints in the first filament: so Bambu Studio writes it when it has turned the object itself.
        result.objectExtruder.set(id, extruderOf(object) || 1);
        const name = metadataOf(object, "name");
        if (name) result.objectNames.set(id, name);
        [...object.children].filter((child) => localName(child) === "part").forEach((part) => {
          const partId = part.getAttribute("id");
          if (!partId) return;
          result.partExtruder.set(`${id}/${partId}`, extruderOf(part));
          const partName = metadataOf(part, "name");
          if (partName) result.partNames.set(`${id}/${partId}`, partName);
        });
      });
    } catch {
      // Ein kaputtes Slicer-Detail kostet nur die Farbe, nicht den Import.
    }
  }
  const bambuProject = fileByName(files, "Metadata/project_settings.config");
  if (bambuProject) {
    try {
      const settings = JSON.parse(new TextDecoder("utf-8").decode(bambuProject)) as { filament_colour?: unknown };
      if (Array.isArray(settings.filament_colour)) result.colors = settings.filament_colour.map((color) => normalizeHexColor(String(color)));
    } catch {
      // wie oben
    }
  }

  const prusaModel = fileByName(files, "Metadata/Slic3r_PE_model.config");
  if (prusaModel) {
    try {
      const doc = parseXml(prusaModel, "Slic3r_PE_model.config");
      elementsByLocalName(doc, "object").forEach((object) => {
        const id = object.getAttribute("id");
        if (!id) return;
        found = true;
        result.objectExtruder.set(id, extruderOf(object));
        const name = metadataOf(object, "name");
        if (name) result.objectNames.set(id, name);
        const volumes = [...object.children].filter((child) => localName(child) === "volume").map((volume) => ({
          first: requiredAttrNumber(volume, "firstid"),
          last: requiredAttrNumber(volume, "lastid"),
          extruder: extruderOf(volume),
          skip: prusaVolumeSkipped(volume),
        })).filter((volume) => Number.isInteger(volume.first) && Number.isInteger(volume.last));
        if (volumes.length) result.volumes.set(id, volumes);
      });
    } catch {
      // wie oben
    }
  }
  const prusaConfig = fileByName(files, "Metadata/Slic3r_PE.config");
  if (prusaConfig && !result.colors.length) {
    const line = /^;\s*filament_colour\s*=\s*(.*)$/m.exec(new TextDecoder("utf-8").decode(prusaConfig));
    if (line) result.colors = line[1].split(";").map((color) => normalizeHexColor(color));
  }

  // The filaments' colours count without parts naming them too: the colour changes by height name filaments (#2108).
  return found || result.colors.length ? result : null;
}

/**
 * A filament change at a print height (Discussion #2108): from `height` mm above the bed up, the object prints in `color`.
 * This is how many models get their colours: one object on one filament, and the slicer switches filament at set
 * heights, by hand (M600) or with an AMS.
 */
export type HeightColourChange = { height: number; color: string };

/** Bambu Studio's and PrusaSlicer's kinds of custom G-code at a height: a colour change (M600) and a tool change. */
const COLOUR_CHANGE_TYPE = "0";
const TOOL_CHANGE_TYPE = "2";

/**
 * One change of the list, or null for a pause or an own G-code: its height and the colour from there up - the colour the
 * file gives it, else that of the filament it changes to.
 */
function heightColourChange(element: Element, heightAttribute: string, filamentColors: Array<string | undefined>): HeightColourChange | null {
  const height = Number(element.getAttribute(heightAttribute));
  if (!Number.isFinite(height) || height <= 0) return null;
  const type = element.getAttribute("type");
  const gcode = element.getAttribute("gcode")?.trim().toLowerCase();
  const isChange = type !== null
    ? type === COLOUR_CHANGE_TYPE || type === TOOL_CHANGE_TYPE
    : gcode === "m600" || gcode === "tool_change";
  if (!isChange) return null;
  const extruder = Number(element.getAttribute("extruder"));
  const color = normalizeHexColor(element.getAttribute("color")) ?? (Number.isInteger(extruder) && extruder > 0 ? filamentColors[extruder - 1] : undefined);
  return color ? { height, color } : null;
}

/** The changes upwards, one per height. */
function orderedChanges(changes: HeightColourChange[]) {
  const byHeight = new Map<number, HeightColourChange>();
  changes.forEach((change) => byHeight.set(Math.round(change.height * 1e4) / 1e4, change));
  return [...byHeight.values()].sort((a, b) => a.height - b.height);
}

/**
 * The colour changes by height a slicer project keeps, by the id of the object they apply to (Discussion #2108). Bambu
 * Studio and OrcaSlicer keep them per plate in `Metadata/custom_gcode_per_layer.xml` (`top_z`), the plate's objects in
 * `model_settings.config`; PrusaSlicer for its one bed in `Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml`
 * (`print_z`; before 2.2 `..._per_height.xml` with `height`). Empty when the file has none.
 */
function readHeightColourChanges(files: Record<string, Uint8Array>, objectIds: readonly string[], filamentColors: Array<string | undefined>) {
  const result = new Map<string, HeightColourChange[]>();
  const forAll = (changes: HeightColourChange[]) => {
    if (changes.length) objectIds.forEach((id) => result.set(id, changes));
  };
  const bambu = fileByName(files, "Metadata/custom_gcode_per_layer.xml");
  if (bambu) {
    try {
      const doc = parseXml(bambu, "custom_gcode_per_layer.xml");
      const plates = elementsByLocalName(doc, "plate").map((plate) => ({
        id: [...plate.children].find((child) => localName(child) === "plate_info")?.getAttribute("id") ?? "1",
        changes: orderedChanges([...plate.children].filter((child) => localName(child) === "layer")
          .map((layer) => heightColourChange(layer, "top_z", filamentColors)).filter((change): change is HeightColourChange => change !== null)),
      })).filter((plate) => plate.changes.length);
      // The objects of each plate, as model_settings.config lists them; without that list one plate's changes are all.
      const objectsOn = new Map<string, Set<string>>();
      const settings = fileByName(files, "Metadata/model_settings.config");
      if (settings) {
        elementsByLocalName(parseModelSettings(settings), "plate").forEach((plate) => {
          const id = metadataOf(plate, "plater_id");
          if (!id) return;
          const ids = new Set([...plate.children].filter((child) => localName(child) === "model_instance").map((instance) => metadataOf(instance, "object_id")).filter((value): value is string => Boolean(value)));
          objectsOn.set(id, ids);
        });
      }
      plates.forEach((plate) => {
        const on = objectsOn.get(plate.id);
        if (on) objectIds.forEach((id) => { if (on.has(id)) result.set(id, plate.changes); });
        else if (!objectsOn.size && plates.length === 1) forAll(plate.changes);
      });
    } catch {
      // A broken detail costs only the colour changes, not the import.
    }
  }
  if (!result.size) {
    for (const [name, attribute] of [["Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml", "print_z"], ["Metadata/Prusa_Slicer_custom_gcode_per_height.xml", "height"]] as const) {
      const prusa = fileByName(files, name);
      if (!prusa) continue;
      try {
        const doc = parseXml(prusa, name);
        forAll(orderedChanges(elementsByLocalName(doc, "code").map((code) => heightColourChange(code, attribute, filamentColors)).filter((change): change is HeightColourChange => change !== null)));
      } catch {
        // as above
      }
      break;
    }
  }
  return result;
}

/** Ein Dreieck mit seiner Farbe, so weit die Datei sie nennt. */
type ColoredTriangles = {
  positions: number[];
  /** Je Dreieck: das Objekt im Bauraum (Index in `itemNames`), aus dem es kommt. */
  items: number[];
  /** Je Objekt im Bauraum sein Name, so weit die Datei ihn nennt. */
  itemNames: Array<string | undefined>;
  /** Je Objekt im Bauraum die id seines Objekts: die Slicer-Angaben (Platte, Farbwechsel) nennen es so. */
  itemObjectIds: string[];
  /** Je Dreieck: Schluessel der Farbe ("" = keine), Farbe, Bezeichnung. */
  keys: string[];
  colors: Map<string, { color?: string; label?: string }>;
  /** Triangles painted in the slicer, apart from those with a colour of their own (that colour counts). */
  painted: number;
  /**
   * Only with the slicer's paint read (ThreeMfReadOptions.paint): per triangle the key of the colour painted on it, ""
   * where none is. The key is one of `colors`, as `keys` are.
   */
  paints: string[] | null;
  /** The objects in the build (as `items` count them) with a painted triangle split into smaller ones. */
  refined: Set<number>;
  /** Running split-paint piece count (kept + discarded), discarded split count, and total paint nibbles parsed. */
  paintSplitWork: number;
  paintDiscardedWork: number;
  paintNibbles: number;
  /** An object was left out because Cura says it is no part (curaNoPart). */
  leftOutCura: boolean;
  /** A component or item collapsed to a point or line was left out on fresh import. */
  skippedCollapsed: boolean;
  /** The slicer's part (as `partNames` names it) the triangles of an object and colour come from, by `item|key`; null for several. */
  partOf: Map<string, string | null>;
  /** By object in the build, the key of the colour OpenSCAD gave its cut faces. */
  cutKeys: Map<number, string>;
  /** By object in the build, the key of its own colour. */
  ownKeys: Map<number, string>;
  /** The parts the file refers to and does not hold, by path and id. */
  missing: Set<string>;
  /** A triangle that came in has its colour in a picture, which is not read. */
  textured: boolean;
};

/** Woher ein Dreieck kommt: das Objekt im Bauraum und der Teil darin - fuer die Slicer-Angaben. */
type ObjectContext = { buildObjectId: string; item: number; partId?: string };

/** Extract all vertex/triangle data from a single <object> element. */
function extractObjectMesh(
  objectEl: Element,
  part: ModelPart,
  out: ColoredTriangles,
  transform: Matrix4x3,
  context: ObjectContext,
  slicer: SlicerFilaments | null,
) {
  const meshEl = objectEl.querySelector("mesh");
  if (!meshEl) return;

  const unitScale = part.unitScale;
  const verticesEl = meshEl.querySelector("vertices");
  const fastV = verticesEl ? part.fastVertices.get(verticesEl.getAttribute(`${part.fastAttrPrefix}-v`) ?? "") : undefined;
  const vertexEls = fastV ? null : meshEl.querySelectorAll("vertices > vertex");
  const vertexCount = fastV ? fastV.count : vertexEls!.length;

  const trianglesEl = meshEl.querySelector("triangles");
  const fastT = trianglesEl ? part.fastTriangles.get(trianglesEl.getAttribute(`${part.fastAttrPrefix}-t`) ?? "") : undefined;
  const triangleEls = fastT ? null : meshEl.querySelectorAll("triangles > triangle");
  const triangleCount = fastT ? fastT.count : triangleEls!.length;

  const plain = isIdentity(transform);
  const collapsed = !part.saved && collapsesArea(transform);
  // Check raw vertex finiteness once per object so unreferenced non-finite vertices are still rejected on first visit
  // without re-scanning thousands of unreferenced vertices on every repeated item/component instance.
  const sparse = vertexCount > triangleCount * 3;
  if ((sparse || collapsed) && !part.validatedObjects.has(objectEl)) {
    for (let i = 0; i < vertexCount; i += 1) {
      let x: number, y: number, z: number;
      if (fastV) {
        x = fastV.coords[i * 3] * unitScale;
        y = fastV.coords[i * 3 + 1] * unitScale;
        z = fastV.coords[i * 3 + 2] * unitScale;
      } else {
        const el = vertexEls![i];
        x = requiredAttrNumber(el, "x", part.saved) * unitScale;
        y = requiredAttrNumber(el, "y", part.saved) * unitScale;
        z = requiredAttrNumber(el, "z", part.saved) * unitScale;
      }
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new Error("3MF contains a non-finite vertex");
      }
    }
    part.validatedObjects.add(objectEl);
  }
  if (!plain && vertexCount > 0 && transform.some((entry) => !Number.isFinite(entry))) {
    throw new Error("3MF contains a non-finite vertex");
  }
  if (triangleCount === 0) return;
  if (collapsed) {
    out.skippedCollapsed = true;
    return;
  }

  const transformVertexAt = (i: number): [number, number, number] => {
    let x: number, y: number, z: number;
    if (fastV) {
      x = fastV.coords[i * 3] * unitScale;
      y = fastV.coords[i * 3 + 1] * unitScale;
      z = fastV.coords[i * 3 + 2] * unitScale;
    } else {
      const el = vertexEls![i];
      // In millimetres before the transform, whose offset is in millimetres too.
      x = requiredAttrNumber(el, "x", part.saved) * unitScale;
      y = requiredAttrNumber(el, "y", part.saved) * unitScale;
      z = requiredAttrNumber(el, "z", part.saved) * unitScale;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new Error("3MF contains a non-finite vertex");
    }
    // zUpToLayerling (x, z, -y) and the transform written out, without two small lists per vertex (Antigravity, round 40).
    const tx = plain ? x : transform[0] * x + transform[3] * y + transform[6] * z + transform[9];
    const ty = plain ? y : transform[1] * x + transform[4] * y + transform[7] * z + transform[10];
    const tz = plain ? z : transform[2] * x + transform[5] * y + transform[8] * z + transform[11];
    const zx = tx, zy = tz, zz = -ty;
    // A transform of huge numbers can carry a finite corner past what a number holds (Antigravity, round 35).
    if (!Number.isFinite(zx) || !Number.isFinite(zy) || !Number.isFinite(zz)) {
      throw new Error("3MF contains a non-finite vertex");
    }
    return [zx, zy, zz];
  };

  // Three numbers per vertex in one list, already turned to layerling's Y up (zUpToLayerling): a list per vertex
  // and three more per triangle were millions of small arrays for a large mesh. When most vertices are unreferenced,
  // transform only the vertices referenced by triangles so repeated instancing stays linear in emitted triangles.
  let vertices: Float64Array | null = null;
  if (!sparse) {
    vertices = new Float64Array(vertexCount * 3);
    for (let i = 0; i < vertexCount; i++) {
      let x: number, y: number, z: number;
      if (fastV) {
        x = fastV.coords[i * 3] * unitScale;
        y = fastV.coords[i * 3 + 1] * unitScale;
        z = fastV.coords[i * 3 + 2] * unitScale;
      } else {
        const el = vertexEls![i];
        x = requiredAttrNumber(el, "x", part.saved) * unitScale;
        y = requiredAttrNumber(el, "y", part.saved) * unitScale;
        z = requiredAttrNumber(el, "z", part.saved) * unitScale;
      }
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new Error("3MF contains a non-finite vertex");
      }
      const tx = plain ? x : transform[0] * x + transform[3] * y + transform[6] * z + transform[9];
      const ty = plain ? y : transform[1] * x + transform[4] * y + transform[7] * z + transform[10];
      const tz = plain ? z : transform[2] * x + transform[5] * y + transform[8] * z + transform[11];
      const zx = tx, zy = tz, zz = -ty;
      if (!Number.isFinite(zx) || !Number.isFinite(zy) || !Number.isFinite(zz)) {
        throw new Error("3MF contains a non-finite vertex");
      }
      vertices[i * 3] = zx;
      vertices[i * 3 + 1] = zy;
      vertices[i * 3 + 2] = zz;
    }
    part.validatedObjects.add(objectEl);
  }
  // A mirroring transform (the item's and the components' taken together) turns every triangle to look inwards:
  // its corners are read the other way round, so the body is not inside out.
  const mirrored = mirrors(transform);

  const objectPid = objectEl.getAttribute("pid");
  const objectPindex = Number(objectEl.getAttribute("pindex") ?? 0);
  const objectExtruder = slicer?.objectExtruder.get(context.buildObjectId) ?? 0;
  const partExtruder = context.partId ? slicer?.partExtruder.get(`${context.buildObjectId}/${context.partId}`) ?? 0 : 0;
  const volumes = slicer?.volumes.get(context.buildObjectId);

  type FoundColor = { key: string; color?: string; label?: string };
  const colorFor = (pid: string | null, index: number): FoundColor | undefined => {
    if (!pid) return undefined;
    const group = part.properties.colorGroups.get(pid);
    if (group) return group[index] ? { key: `rgb:${group[index]}`, color: group[index] } : undefined;
    const base = part.properties.baseMaterials.get(pid)?.[index];
    if (!base?.color) return undefined;
    const generic = !base.name || /^(colou?r|material|base)\s*\d*$/i.test(base.name.trim());
    return { key: `rgb:${base.color}`, color: base.color, label: generic ? undefined : base.name };
  };
  const inPicture = (pid: string | null, index: number) => {
    const entries = pid ? part.properties.textures.get(pid) : undefined;
    return entries === "all" || Boolean(entries?.has(index));
  };
  const extruderFor = (volume: { extruder: number } | undefined): FoundColor | undefined => {
    const extruder = volume?.extruder || partExtruder || objectExtruder;
    if (!extruder) return undefined;
    const color = slicer?.colors[extruder - 1];
    return color ? { key: `rgb:${color}`, color } : { key: `filament:${extruder}`, color: undefined };
  };
  /**
   * The key of the colour a piece of a painted triangle is painted in (slicerPaint.ts), "" for none: filament 0 is that of
   * the part, and so is one past the project's filaments, as the slicer takes it (clamp_paint_state).
   */
  const filamentColors = slicer?.colors ?? [];
  const paintKeyOf = (filament: number) => {
    if (!filament || (filamentColors.length && filament > filamentColors.length)) return "";
    const color = filamentColors[filament - 1];
    const key = color ? `rgb:${color}` : `filament:${filament}`;
    if (color && !out.colors.has(key)) out.colors.set(key, { color });
    return key;
  };

  // The slicer's volume of each triangle, looked up once: the first entry whose range holds it, as find() gave,
  // using disjoint-set next-unfilled jumps so each triangle is assigned at most once (O(V + T) instead of O(V * T)).
  let volumeOf: Int32Array | null = null;
  if (volumes?.length) {
    volumeOf = new Int32Array(triangleCount).fill(-1);
    const nextUnfilled = new Int32Array(triangleCount + 1);
    for (let i = 0; i <= triangleCount; i += 1) nextUnfilled[i] = i;
    const findNext = (start: number) => {
      let root = start;
      while (root < triangleCount && nextUnfilled[root] !== root) root = nextUnfilled[root];
      let cur = start;
      while (cur !== root) {
        const next = nextUnfilled[cur];
        nextUnfilled[cur] = root;
        cur = next;
      }
      return root;
    };
    for (let index = 0; index < volumes.length; index += 1) {
      const { first, last } = volumes[index];
      const from = Math.max(0, Math.ceil(first));
      const to = Math.min(triangleCount - 1, Math.floor(last));
      if (from > to) continue;
      for (let i = findNext(from); i <= to; i = findNext(i + 1)) {
        volumeOf[i] = index;
        nextUnfilled[i] = i + 1;
      }
    }
  }
  // One corner, turned to layerling's Y up: from the list when every vertex was turned, else turned now (sparse objects).
  const cornerAt = (index: number): [number, number, number] => (vertices
    ? [vertices[index * 3], vertices[index * 3 + 1], vertices[index * 3 + 2]]
    : transformVertexAt(index));
  const objectOwn = colorFor(objectPid, objectPindex);
  if (objectOwn && !out.ownKeys.has(context.item)) out.ownKeys.set(context.item, objectOwn.key);
  const cutColour = part.openscad ? openscadCutColour(objectOwn?.color) : undefined;
  if (cutColour) out.cutKeys.set(context.item, `rgb:${cutColour}`);
  // A slicer often repeats one material on thousands of adjacent faces. Cache
  // only the explicit material. The volume's extruder can change on each face.
  let previousPid: string | null = null;
  let previousP1: string | null = null;
  let own = objectOwn;
  const objectTextured = inPicture(objectPid, objectPindex);
  let textured = objectTextured;
  const slicerPart = context.partId ? `${context.buildObjectId}/${context.partId}` : "";
  let notedKey: string | null = null;
  for (let i = 0; i < triangleCount; i++) {
    let v1: number, second: number, third: number;
    let trianglePid: string | null;
    let p1: string | null;
    let paintText: string | null;
    if (fastT) {
      v1 = fastT.v[i * 3];
      second = fastT.v[i * 3 + 1];
      third = fastT.v[i * 3 + 2];
      trianglePid = fastT.pid ? fastT.pid[i] : null;
      p1 = fastT.p1 ? fastT.p1[i] : null;
      paintText = fastT.paint?.get(i) ?? null;
    } else {
      const el = triangleEls![i];
      v1 = requiredAttrNumber(el, "v1", part.saved);
      second = requiredAttrNumber(el, "v2", part.saved);
      third = requiredAttrNumber(el, "v3", part.saved);
      trianglePid = el.getAttribute("pid");
      p1 = el.getAttribute("p1");
      paintText = el.getAttribute("paint_color") || el.getAttribute("slic3rpe:mmu_segmentation") || null;
    }
    const v2 = mirrored ? third : second;
    const v3 = mirrored ? second : third;
    // A corner that is no whole number (a word, a fraction) names no vertex either.
    if (!Number.isInteger(v1) || !Number.isInteger(v2) || !Number.isInteger(v3)
      || v1 < 0 || v1 >= vertexCount || v2 < 0 || v2 >= vertexCount || v3 < 0 || v3 >= vertexCount) {
      throw new Error("3MF triangle references out-of-range vertex");
    }
    // Ein Modifier aus PrusaSlicer steckt im selben Netz; er druckt nicht.
    const volume = volumeOf && volumeOf[i] >= 0 ? volumes![volumeOf[i]] : undefined;
    if (volume?.skip) continue;
    if (out.positions.length >= MAX_GATHERED_TRIANGLES * 9) throw tooManyParts();

    // Erst die Farbe am Dreieck, dann die am Objekt, dann das Filament aus
    // dem Slicer-Projekt.
    if (trianglePid !== previousPid || p1 !== previousP1) {
      previousPid = trianglePid;
      previousP1 = p1;
      const ofObject = trianglePid === null && p1 === null;
      const pid = trianglePid ?? objectPid;
      const index = Number(p1 ?? (trianglePid ? 0 : objectPindex));
      own = ofObject ? objectOwn : colorFor(pid, index);
      textured = ofObject ? objectTextured : inPicture(pid, index);
    }
    if (textured) out.textured = true;
    const found = own ?? extruderFor(volume);
    const key = found?.key ?? "";
    if (found && !out.colors.has(key)) out.colors.set(key, { color: found.color, label: found.label });
    if (key !== notedKey) {
      notedKey = key;
      const group = `${context.item}|${key}`;
      const known = out.partOf.get(group);
      if (known === undefined) out.partOf.set(group, slicerPart);
      else if (known !== slicerPart) out.partOf.set(group, null);
    }
    // Bemalt zaehlt nur, wo das Dreieck keine eigene Farbe traegt: layerling schreibt zur Farbe auch die Bemalung (#1308).
    const painted = Boolean(paintText) && !(trianglePid && own);
    if (painted) out.painted += 1;
    // The paint, read: the pieces the slicer split the triangle into, each in its filament's colour. Corners in the file's
    // order, as the slicer split them; a piece is turned round as the whole triangle is.
    let pieces: ReturnType<typeof slicerPaintPieces> = null;
    if (painted && out.paints && paintText) {
      out.paintNibbles += paintText.length;
      if (out.paintNibbles > MAX_PAINT_NIBBLES) throw paintTooComplex();
      const remainingTriangles = MAX_GATHERED_TRIANGLES - Math.floor(out.positions.length / 9);
      const remainingSplit = MAX_PAINT_SPLIT_PIECES - out.paintSplitWork;
      const maxPieces = Math.min(SLICER_PAINT_MAX_PIECES, remainingTriangles, Math.max(1, remainingSplit));
      pieces = slicerPaintPieces(paintText, [...cornerAt(v1), ...cornerAt(second), ...cornerAt(third)], { maxPieces });
      if (pieces?.exceeded) throw paintTooComplex();
      if (pieces?.split) out.paintSplitWork += pieces.pieces.length;
    }
    const pieceKeys = pieces?.pieces.map((piece) => {
      const paintKey = paintKeyOf(piece.filament);
      // Painted in the colour the part has anyway: no paint to keep.
      return paintKey === key ? "" : paintKey;
    });
    if (pieces && pieceKeys && pieces.split && pieceKeys.some((paintKey) => paintKey !== pieceKeys[0])) {
      out.refined.add(context.item);
      pieces.pieces.forEach(({ corners }, index) => {
        out.positions.push(
          corners[0], corners[1], corners[2],
          ...(mirrored ? [corners[6], corners[7], corners[8], corners[3], corners[4], corners[5]] : [corners[3], corners[4], corners[5], corners[6], corners[7], corners[8]]),
        );
        out.items.push(context.item);
        out.keys.push(key);
        out.paints!.push(pieceKeys[index]);
      });
      if (out.positions.length > MAX_GATHERED_TRIANGLES * 9) throw tooManyParts();
      continue;
    }
    if (pieces?.split) {
      out.paintDiscardedWork += pieces.pieces.length;
      if (out.paintDiscardedWork > MAX_DISCARDED_PAINT_PIECES) throw paintTooComplex();
    }
    if (vertices) {
      out.positions.push(
        vertices[v1 * 3], vertices[v1 * 3 + 1], vertices[v1 * 3 + 2],
        vertices[v2 * 3], vertices[v2 * 3 + 1], vertices[v2 * 3 + 2],
        vertices[v3 * 3], vertices[v3 * 3 + 1], vertices[v3 * 3 + 2],
      );
    } else {
      const p1c = transformVertexAt(v1);
      const p2c = transformVertexAt(v2);
      const p3c = transformVertexAt(v3);
      out.positions.push(p1c[0], p1c[1], p1c[2], p2c[0], p2c[1], p2c[2], p3c[0], p3c[1], p3c[2]);
    }
    out.items.push(context.item);
    out.keys.push(key);
    // A triangle in one colour stays one triangle, split by the slicer or not.
    out.paints?.push(pieceKeys?.[0] ?? "");
  }
}

/**
 * Resolve all <item> references in <build> and gather triangles. An object is
 * either a mesh or a list of components; a component names another object,
 * in this file or - the way Bambu Studio, OrcaSlicer and PrusaSlicer write
 * their projects - in another model file of the package (p:path). Components
 * may nest.
 */
function gatherMeshes(files: Record<string, Uint8Array>, mainKey: string, main: ModelPart, slicer: SlicerFilaments | null, options: ThreeMfReadOptions, curaAsParts = options.saved === true): ColoredTriangles {
  const out: ColoredTriangles = { positions: [], items: [], itemNames: [], itemObjectIds: [], keys: [], colors: new Map(), painted: 0, paints: options.paint ? [] : null, refined: new Set(), paintSplitWork: 0, paintDiscardedWork: 0, paintNibbles: 0, leftOutCura: false, skippedCollapsed: false, partOf: new Map(), cutKeys: new Map(), ownKeys: new Map(), missing: new Set(), textured: false };
  const mainPath = normalizePackagePath(mainKey);
  const parts = new Map<string, ModelPart>([[mainPath, main]]);
  const keyByLowerCase = new Map(Object.keys(files).map((key) => [normalizePackagePath(key), key]));
  const partFor = (path: string): ModelPart | null => {
    const cached = parts.get(path);
    if (cached) return cached;
    const key = keyByLowerCase.get(path);
    if (!key) return null;
    const part = parseModelPart(files[key], options);
    parts.set(path, part);
    return part;
  };

  /** Whether the object is a part of the print; one that Cura names as something else is left out and noted. */
  const isPart = (objectEl: Element) => {
    if (!printable(objectEl)) return false;
    if (curaAsParts || !curaNoPart(objectEl)) return true;
    out.leftOutCura = true;
    return false;
  };

  /** A part the file refers to and does not hold, counted once however often it is placed. */
  const noteMissing = (path: string, objectId: string) => out.missing.add(`${path}|${objectId}`);

  let visits = 0;
  const visiting = new Set<string>();
  const addObject = (part: ModelPart, partPath: string, objectId: string, objectEl: Element, transform: Matrix4x3, depth: number, context: ObjectContext) => {
    const nodeKey = `${partPath}|${objectId}`;
    if (!options.saved && visiting.has(nodeKey)) throw new Error("3MF file contains cyclic component references");
    if (depth > MAX_COMPONENT_DEPTH) return;
    if ((visits += 1) > MAX_COMPONENT_VISITS) throw tooManyParts();
    if (!options.saved) visiting.add(nodeKey);
    try {
      if (objectEl.querySelector(":scope > mesh")) {
        extractObjectMesh(objectEl, part, out, transform, context, slicer);
        if (out.positions.length > MAX_GATHERED_TRIANGLES * 9) throw tooManyParts();
        return;
      }
      objectEl.querySelectorAll(":scope > components > component").forEach((comp) => {
        const compId = comp.getAttribute("objectid");
        if (!compId) return;
        const rawPath = rawComponentPath(comp);
        const externalPath = rawPath ? resolvePackagePath(rawPath, partPath, keyByLowerCase) : null;
        if (rawPath && !externalPath) {
          noteMissing(rawPath, compId);
          return;
        }
        const targetPath = externalPath ?? partPath;
        const targetPart = externalPath ? partFor(externalPath) : part;
        const compObj = targetPart?.objects.get(compId);
        if (!targetPart || !compObj) {
          noteMissing(targetPath, compId);
          return;
        }
        // Modifier, negative Volumen und Stuetzblocker sind keine Teile
        // (Bambu Studio und OrcaSlicer schreiben sie als type="other").
        if (!isPart(compObj)) return;
        // Component first, then the transform of whatever contains it. The
        // first level of components are the slicer's parts of the object. The component's offset is in the unit of the
        // file it is written in, not of the file its object is in.
        addObject(targetPart, targetPath, compId, compObj, combineTransforms(transform, transformInMillimetres(parseMatrix(comp.getAttribute("transform")), part.unitScale)), depth + 1, {
          buildObjectId: context.buildObjectId,
          item: context.item,
          partId: context.partId ?? compId,
        });
      });
    } finally {
      if (!options.saved) visiting.delete(nodeKey);
    }
  };

  const startItem = (objectId: string, objectEl: Element) => {
    out.itemNames.push(objectEl.getAttribute("name")?.trim() || slicer?.objectNames.get(objectId));
    out.itemObjectIds.push(objectId);
    return out.itemNames.length - 1;
  };
  // Process each <item> in <build>
  const items = main.doc.querySelectorAll("build > item");
  if (items.length === 0) {
    // Fallback: no <build> section, just import all printable objects. One
    // that is only a component of another one comes in with that one.
    const referenced = new Set([...main.doc.querySelectorAll("component")].filter((comp) => !componentPath(comp)).map((comp) => comp.getAttribute("objectid")));
    main.objects.forEach((objectEl, id) => {
      if (referenced.has(id) || !isPart(objectEl)) return;
      addObject(main, mainPath, id, objectEl, IDENTITY_M, 0, { buildObjectId: id, item: startItem(id, objectEl) });
    });
    return out;
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const objectId = item.getAttribute("objectid");
    if (!objectId) continue;
    const transform = transformInMillimetres(parseMatrix(item.getAttribute("transform")), main.unitScale);

    const rawPath = rawComponentPath(item);
    const externalPath = rawPath ? resolvePackagePath(rawPath, mainPath, keyByLowerCase) : null;
    if (rawPath && !externalPath) {
      noteMissing(rawPath, objectId);
      continue;
    }
    const targetPath = externalPath ?? mainPath;
    const targetPart = externalPath ? partFor(externalPath) : main;
    const objectEl = targetPart?.objects.get(objectId);
    if (!targetPart || !objectEl) {
      noteMissing(targetPath, objectId);
      continue;
    }

    // Skip support / other structural types
    if (!isPart(objectEl)) continue;

    addObject(targetPart, targetPath, objectId, objectEl, transform, 0, { buildObjectId: objectId, item: startItem(objectId, objectEl) });
  }

  return out;
}

/** Ein Objekt, das gedruckt wird: ohne type oder type="model" (3MF Core). */
function printable(objectEl: Element) {
  const type = objectEl.getAttribute("type");
  return !type || type === "model";
}

/** Cura's settings that make a mesh something else than a part: a support blocker, a support, and the two kinds of modifier. */
const CURA_NO_PART = new Set(["anti_overhang_mesh", "support_mesh", "infill_mesh", "cutting_mesh"]);

/**
 * Whether Cura marks the object as no part. It writes such a mesh with type="model" beside the part, as a component of one
 * object, and says so only in the object's metadata (`cura:support_mesh`; older ones in `settings`): the block that
 * keeps supports away was imported as one solid with the part.
 */
function curaNoPart(objectEl: Element) {
  return [...objectEl.children].some((group) => {
    const name = localName(group);
    if (name !== "metadatagroup" && name !== "settings") return false;
    return [...group.children].some((entry) => {
      const key = entry.getAttribute(name === "settings" ? "key" : "name") ?? "";
      return CURA_NO_PART.has(key.replace(/^cura:/, "")) && /^\s*true\s*$/i.test(entry.textContent ?? "");
    });
  });
}

/** Combine two 3×4 row-major transforms: result = outer(inner(v)). */
function combineTransforms(outer: Matrix4x3, inner: Matrix4x3): Matrix4x3 {
  if (isIdentity(outer)) return inner;
  if (isIdentity(inner)) return outer;
  // Multiply 3×3 rotation parts and add translations
  const result: number[] = [
    outer[0]*inner[0] + outer[3]*inner[1] + outer[6]*inner[2],
    outer[1]*inner[0] + outer[4]*inner[1] + outer[7]*inner[2],
    outer[2]*inner[0] + outer[5]*inner[1] + outer[8]*inner[2],
    outer[0]*inner[3] + outer[3]*inner[4] + outer[6]*inner[5],
    outer[1]*inner[3] + outer[4]*inner[4] + outer[7]*inner[5],
    outer[2]*inner[3] + outer[5]*inner[4] + outer[8]*inner[5],
    outer[0]*inner[6] + outer[3]*inner[7] + outer[6]*inner[8],
    outer[1]*inner[6] + outer[4]*inner[7] + outer[7]*inner[8],
    outer[2]*inner[6] + outer[5]*inner[7] + outer[8]*inner[8],
    outer[0]*inner[9] + outer[3]*inner[10] + outer[6]*inner[11] + outer[9],
    outer[1]*inner[9] + outer[4]*inner[10] + outer[7]*inner[11] + outer[10],
    outer[2]*inner[9] + outer[5]*inner[10] + outer[8]*inner[11] + outer[11],
  ];
  return result as unknown as Matrix4x3;
}

function readPackage(buffer: ArrayBuffer, options: ThreeMfReadOptions = {}) {
  // 1. Unzip. A file of 0 bytes is not damaged but empty: Chrome and Edge make the file when it is picked, and an export
  // that gave up after that left it so (#2510).
  if (buffer.byteLength === 0) throw new Error("3MF file is empty (0 bytes)");
  let files: Record<string, Uint8Array>;
  // Only what is read below: the model files and the slicer's settings. A sliced project (Bambu's .gcode.3mf) carries
  // its G-code and plate pictures as well, often more than the model, and bounding both directory sizes and actual
  // inflated output stops both oversized claims and false-size streams.
  const TOO_LARGE = Symbol("tooLarge");
  try {
    files = unzipBoundedEntries(new Uint8Array(buffer), {
      filter: (entry) => THREE_MF_READ_ENTRY.test(normalizePackagePath(entry.name)),
      maxTotalBytes: THREE_MF_UNPACKED_BYTES,
      onTooLarge: () => Object.assign(new Error("3MF file unpacks to more than 1 GB"), { [TOO_LARGE]: true }),
    });
  } catch (error) {
    if (error && typeof error === "object" && TOO_LARGE in error) {
      throw error;
    }
    throw new Error("3MF file could not be unzipped — is the file corrupt?");
  }

  // 2. Find the model file (case-insensitive; fall back to OPC _rels/.rels start part if the default path is absent)
  const keyByLowerCase = new Map(Object.keys(files).map((k) => [normalizePackagePath(k), k]));
  let modelKey = keyByLowerCase.get("3d/3dmodel.model");
  if (!modelKey) {
    const relsKey = keyByLowerCase.get("_rels/.rels");
    if (relsKey) {
      try {
        const relsDoc = parseXml(files[relsKey], "_rels/.rels");
        for (const rel of elementsByLocalName(relsDoc, "Relationship")) {
          const type = (rel.getAttribute("Type") ?? "").trim().toLowerCase();
          if (type !== "http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel") continue;
          const target = rel.getAttribute("Target");
          const resolved = target ? resolvePackagePath(target, "", keyByLowerCase) : null;
          if (resolved) {
            modelKey = keyByLowerCase.get(resolved);
            break;
          }
        }
      } catch {
        // Invalid _rels/.rels falls through to the existing missing-model error below.
      }
    }
  }
  if (!modelKey) throw new Error("3MF file does not contain 3D/3dmodel.model");

  // 3. Parse XML and gather all triangles with their colours
  const slicer = readSlicerFilaments(files);
  const main = parseModelPart(files[modelKey], options);
  let triangles = gatherMeshes(files, modelKey, main, slicer, options);
  // Nothing but such meshes in the file: then they are what the file is about, and they come in.
  if (!triangles.positions.length && triangles.leftOutCura) triangles = gatherMeshes(files, modelKey, main, slicer, options, true);
  if (!triangles.positions.length) throw new Error("3MF file contains no readable geometry");
  // 4. The slicer's colour changes by height, by object (Discussion #2108). The slicers keep them in millimetres,
  // whatever unit the model names.
  const heightChanges = readHeightColourChanges(files, [...new Set(triangles.itemObjectIds)], slicer?.colors ?? []);
  return { ...triangles, heightChanges, byLayerling: applicationOf(main.doc)?.trim() === "layerling", partNames: slicer?.partNames ?? new Map<string, string>() };
}

/**
 * Die ganze Datei als ein Koerper, wie bisher. Darueber baut eine .lyl einen
 * einteiligen 3MF-Import aus der mitgespeicherten Datei wieder auf.
 */
export function importedShapeFrom3mf(fileName: string, buffer: ArrayBuffer, options: ThreeMfReadOptions = {}): WorkplaneShape {
  // Normals computed from triangle positions
  return importedShapeFromTriangleSoup(fileName, readPackage(buffer, options).positions, undefined, "3mf");
}

export type ThreeMfImportResult = {
  shapes: WorkplaneShape[];
  /** Mehr als ein Objekt oder eine Farbe: je ein Koerper, die ihr Netz selbst tragen. */
  split: boolean;
  /** Wie viele Objekte im Bauraum Dreiecke beitragen. */
  objects: number;
  /** Triangles painted in the slicer: their paint comes in as paint on their body (withSlicerPaint). */
  painted: number;
  /** Zu viele Farben in einem Objekt (ein Farbverlauf): es kam ohne sie als ein Koerper (#1867). */
  droppedColors: boolean;
  /**
   * The slicer's colour changes by height (Discussion #2108) for each of `shapes` that has some, by its index: heights
   * measured from that shape's own bottom, upwards. Empty when the file has none.
   */
  heightChanges: Map<number, HeightColourPlan>;
  /** A closed body in several colours came in as one painted body (paintColouredBodies): there may be fewer bodies than colours. */
  joinedColors: boolean;
  /** Parts the file refers to and does not hold: left out, and the import says how many. */
  missingParts: number;
  /** Colours of the file lie in a picture over the surface (`m:texture2dgroup`): left out, and the import says so. */
  textureColors: boolean;
};

type ShapesOfFile = Omit<ThreeMfImportResult, "missingParts" | "joinedColors" | "textureColors">;

/** A body's colours by height: the colour at its bottom, if a change below it set one, and the changes inside it upwards. */
export type HeightColourPlan = { startColor?: string; changes: HeightColourChange[] };

/**
 * The changes of an object for one of its bodies, from that body's own bottom (`offset` above the object's, which stands
 * on the bed): those that fall inside it, each a colour the band below it does not have already.
 */
function changesFromBottom(changes: readonly HeightColourChange[], offset: number, height: number, startColor: string | undefined) {
  const inside: HeightColourChange[] = [];
  let start = startColor?.toLowerCase();
  let current = start;
  changes.forEach((change) => {
    const from = change.height - offset;
    if (from <= 1e-4 || from >= height - 1e-4) {
      // At or under the body's bottom the change sets the colour it starts in; above its top it does nothing.
      if (from <= 1e-4) start = current = change.color.toLowerCase();
      return;
    }
    if (change.color.toLowerCase() === current) return;
    inside.push({ height: from, color: change.color });
    current = change.color.toLowerCase();
  });
  return { changes: inside, startColor: start };
}

/**
 * The colour changes of each body that has some (see `heightChanges`): `groups` are the bodies' triangles, in the order
 * of the bodies, each with its object in the build and its colour.
 */
function heightPlans(triangles: ReturnType<typeof readPackage>, groups: ReadonlyArray<{ item: number; positions: ArrayLike<number>; color?: string }>) {
  const plans = new Map<number, HeightColourPlan>();
  if (!triangles.heightChanges.size) return plans;
  const itemBottom = new Map<number, number>();
  triangles.items.forEach((item, index) => {
    const low = Math.min(triangles.positions[index * 9 + 1], triangles.positions[index * 9 + 4], triangles.positions[index * 9 + 7]);
    itemBottom.set(item, Math.min(itemBottom.get(item) ?? Infinity, low));
  });
  groups.forEach((group, index) => {
    const changes = triangles.heightChanges.get(triangles.itemObjectIds[group.item]);
    if (!changes?.length) return;
    const bottom = lowestY(group.positions);
    let top = -Infinity;
    for (let offset = 1; offset < group.positions.length; offset += 3) top = Math.max(top, group.positions[offset]);
    const plan = changesFromBottom(changes, bottom - (itemBottom.get(group.item) ?? bottom), top - bottom, group.color);
    const startColor = plan.startColor && plan.startColor !== group.color?.toLowerCase() ? plan.startColor : undefined;
    if (plan.changes.length || startColor) plans.set(index, { ...(startColor ? { startColor } : {}), changes: plan.changes });
  });
  return plans;
}

/** Whether a list of positions spans more than one point, as the mesh reader needs: a finite size above 0 along some axis. */
function hasExtent(positions: ArrayLike<number>) {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let index = 0; index < positions.length; index += 3) {
    const x = Math.fround(positions[index]), y = Math.fround(positions[index + 1]), z = Math.fround(positions[index + 2]);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const size = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
  return Number.isFinite(size) && size > 0;
}

/** The lowest point (Layerling's y) of each object in the build, and of each list of positions. */
function lowestY(positions: ArrayLike<number>) {
  let low = Infinity;
  for (let index = 1; index < positions.length; index += 3) low = Math.min(low, positions[index]);
  return low;
}

/**
 * So viele Farben darf ein Objekt haben, um je Farbe ein Koerper zu werden.
 * Ein Scan oder ein KI-Modell traegt an fast jedem Punkt eine eigene Farbe -
 * das waeren Zehntausende Koerper (#1867); wie bei der OBJ (#351).
 */
export const MAX_3MF_COLOR_PARTS = 64;

/** Ein Name aus dem Slicer ohne die Endung der Quelldatei ("tray.step" -> "tray"). */
function itemLabel(name: string | undefined) {
  return name?.replace(/\.(step|stp|stl|obj|3mf|amf)$/i, "").trim() || undefined;
}

/**
 * A body's triangles and their paint (one key per triangle) as the body is to carry them. Where the slicer split painted
 * triangles (`refined`), the smaller pieces meet an unsplit neighbour in the middle of its side, at a corner that is not
 * one of the neighbour's: the neighbour is split there too (closeSeams), so the mesh is closed again for the kernel, the
 * print check and the paint. Each face keeps the paint of the triangle it came from.
 */
function sealedPaintedTriangles(positions: ArrayLike<number>, paints: string[], refined: boolean): { positions: ArrayLike<number>; paints: string[] } {
  if (!refined) return { positions, paints };
  const faces = new Uint32Array(positions.length / 3);
  for (let index = 0; index < faces.length; index += 1) faces[index] = index;
  const sealed = closeSeams(positions, faces, 1e-6);
  const soup = new Array<number>(sealed.faces.length * 3);
  for (let at = 0; at < sealed.faces.length; at += 1) {
    const corner = sealed.faces[at] * 3;
    soup[at * 3] = sealed.positions[corner];
    soup[at * 3 + 1] = sealed.positions[corner + 1];
    soup[at * 3 + 2] = sealed.positions[corner + 2];
  }
  return { positions: soup, paints: sealed.source.map((face) => paints[face]) };
}

/**
 * Eine 3MF wird zu einem Koerper je Objekt im Bauraum und darin je Farbe, alle
 * an ihrem Platz zueinander. Die Farbe kommt aus der Datei selbst
 * (`basematerials`, `m:colorgroup`, auch je Dreieck - so schreibt layerling)
 * oder aus dem Filament, das Bambu Studio, OrcaSlicer oder PrusaSlicer einem
 * Objekt oder Teil zugewiesen hat. Ein Objekt in einer Farbe bleibt ein
 * Koerper wie bisher. A closed body in several colours comes in as one painted body (paintedColourBodies.ts).
 * Faces painted in the slicer become paint on their body (withSlicerPaint): a body stays one body
 * whatever is painted on it.
 */
export function importedShapesFrom3mf(fileName: string, buffer: ArrayBuffer, placement: MeshPlacement = {}): ThreeMfImportResult {
  const triangles = readPackage(buffer, { paint: true });
  if (triangles.cutKeys.size) {
    const ofItem = new Map<number, number[]>();
    triangles.items.forEach((item, index) => {
      const list = ofItem.get(item);
      if (list) list.push(index); else ofItem.set(item, [index]);
    });
    triangles.cutKeys.forEach((cutKey, item) => recolourOpenscadCutFaces(triangles.positions, ofItem.get(item) ?? [], triangles.keys, cutKey));
  }
  const joinedColors = paintColouredBodies(triangles, { maxColours: MAX_3MF_COLOR_PARTS, oneBodyEach: triangles.byLayerling, color: placement.color });
  return { ...shapesOfTriangles(fileName, triangles, placement), joinedColors, missingParts: triangles.missing.size, textureColors: triangles.textured };
}

function shapesOfTriangles(fileName: string, triangles: ReturnType<typeof readPackage>, placement: MeshPlacement): ShapesOfFile {
  // The paint of each triangle, when any triangle has some.
  const paints = triangles.paints?.some(Boolean) ? triangles.paints : null;
  const oneBody = (rawPositions: ArrayLike<number>, rawPaints: string[] | null, item: number, key: string, leftOut: boolean, droppedColors: boolean, alreadySealed = false): ShapesOfFile => {
    // A mesh left out as no part or collapsed to zero area would come back when a design reads the kept file again: the body carries its own mesh.
    const leftAlone = leftOut || triangles.leftOutCura || triangles.skippedCollapsed;
    const { positions, paints: bodyPaints } = rawPaints && !alreadySealed
      ? sealedPaintedTriangles(rawPositions, rawPaints, triangles.refined.has(item))
      : { positions: rawPositions, paints: rawPaints };
    // Named as the file it is, not as an STL (the mesh reader's own words).
    if (!hasExtent(positions)) throw new Error("3MF file contains no readable geometry");
    const read = importedShapeFromTriangleSoup(fileName, positions, undefined, "3mf", placement);
    const whole = leftAlone ? { ...read, importedMesh: { ...read.importedMesh!, sourceFormat: "json" as const } } : read;
    const color = triangles.colors.get(key)?.color;
    const heightChanges = heightPlans(triangles, [{ item, positions, color: color ?? whole.color }]);
    const shape = withSlicerPaint(color ? { ...whole, color } : whole, bodyPaints, triangles.colors);
    return { shapes: [shape], split: false, objects: 1, painted: triangles.painted, droppedColors, heightChanges };
  };
  // Uniform files need neither the colour sets nor a reference to a group per
  // triangle. Test both item and colour, including the empty (unassigned) colour.
  const firstItem = triangles.items[0];
  const firstKey = triangles.keys[0];
  if (triangles.keys.every((key, index) => key === firstKey && triangles.items[index] === firstItem)) {
    return oneBody(triangles.positions, paints, firstItem, firstKey, false, false);
  }
  // Ein Objekt mit einem Farbverlauf kommt ohne seine Farben, als ein Koerper.
  const keysIn = new Map<number, Set<string>>();
  triangles.keys.forEach((key, index) => {
    if (!key) return;
    const item = triangles.items[index];
    let keys = keysIn.get(item);
    if (!keys) keysIn.set(item, (keys = new Set()));
    keys.add(key);
  });
  const gradients = new Set([...keysIn].filter(([, keys]) => keys.size > MAX_3MF_COLOR_PARTS).map(([item]) => item));
  const droppedColors = gradients.size > 0;
  const order: Array<{ item: number; key: string }> = [];
  // The group of each triangle by item and key, without a new "item|key" string for every triangle (a million
  // short strings for a large file; Antigravity, round 40). byGroup keeps the same names for the lookups below.
  const byGroup = new Map<string, Float64Array>();
  const paintsOfGroup = new Map<ArrayLike<number>, string[]>();
  const groupsOfItem = new Map<number, Map<string, number>>();
  const groupOf = new Int32Array(triangles.keys.length);
  const sizes: number[] = [];
  triangles.keys.forEach((ownKey, index) => {
    const item = triangles.items[index];
    const key = gradients.has(item) ? "" : ownKey;
    let ofItem = groupsOfItem.get(item);
    if (!ofItem) groupsOfItem.set(item, (ofItem = new Map()));
    let group = ofItem.get(key);
    if (group === undefined) {
      group = order.length;
      ofItem.set(key, group);
      sizes.push(0);
      order.push({ item, key });
    }
    groupOf[index] = group;
    sizes[group] += 1;
  });
  // A file of one body in one colour is taken as it was read: its triangles are not copied into a group first
  // (36 MB for half a million triangles, thrown away at once). The paint of a group's triangles goes with them.
  if (order.length > 1) {
    // Each list made at its full length: one that grows as it is filled is copied over and over on the way.
    const lists = sizes.map((size) => new Float64Array(size * 9));
    const filled = new Int32Array(sizes.length);
    const paintLists = sizes.map((): string[] => []);
    order.forEach(({ item, key }, group) => {
      byGroup.set(`${item}|${key}`, lists[group]);
      if (paints) paintsOfGroup.set(lists[group], paintLists[group]);
    });
    for (let index = 0; index < groupOf.length; index += 1) {
      const group = groupOf[index];
      const list = lists[group], to = filled[group];
      for (let at = 0; at < 9; at += 1) list[to + at] = triangles.positions[index * 9 + at];
      filled[group] = to + 9;
      if (paints) paintLists[group].push(paints[index]);
    }
  }
  // A part with no size (a marker whose triangles all fell onto one point or line) would stop the whole file with
  // "geometry is empty": it is left out while a part with a size is left (Antigravity, round 35).
  if (order.length > 1) {
    const readable = order.filter(({ item, key }) => hasExtent(byGroup.get(`${item}|${key}`)!));
    if (!readable.length) throw new Error("3MF file contains no readable geometry");
    if (readable.length < order.length) order.splice(0, order.length, ...readable);
  }
  // Count only the parts that survived the extent check. Looking through all parts
  // again for each label made imports of many separate objects quadratic.
  const partCounts = new Map<number, number>();
  for (const { item } of order) partCounts.set(item, (partCounts.get(item) ?? 0) + 1);

  if (order.length === 1) {
    // One part left beside parts without a size: that part alone, carrying its own mesh, as a reading of the whole
    // file again (a design rebuilt from the saved file) would take the left-out parts back in.
    const leftAlone = byGroup.size > 1;
    const positions = leftAlone ? byGroup.get(`${order[0].item}|${order[0].key}`)! : triangles.positions;
    return oneBody(positions, leftAlone ? paintsOfGroup.get(positions) ?? null : paints, order[0].item, order[0].key, leftAlone, droppedColors);
  }
  // Each part's triangles, its painted ones sealed to their neighbours. A tiny split-painted part whose corners all
  // weld together in closeSeams is skipped here so it does not abort the whole import.
  const keptParts: Array<{ item: number; key: string; positions: ArrayLike<number>; paints: string[] | null }> = [];
  for (const { item, key } of order) {
    const positions = byGroup.get(`${item}|${key}`)!;
    const own = paintsOfGroup.get(positions);
    const entry = own?.some(Boolean)
      ? sealedPaintedTriangles(positions, own, triangles.refined.has(item))
      : { positions, paints: null };
    if (hasExtent(entry.positions)) keptParts.push({ item, key, positions: entry.positions, paints: entry.paints });
  }
  if (!keptParts.length) throw new Error("3MF file contains no readable geometry");
  if (keptParts.length === 1) {
    const [only] = keptParts;
    return oneBody(only.positions, only.paints, only.item, only.key, true, droppedColors, true);
  }
  if (keptParts.length < order.length) {
    partCounts.clear();
    for (const { item } of keptParts) partCounts.set(item, (partCounts.get(item) ?? 0) + 1);
  }
  const keptObjects = partCounts.size;
  const seenIn = new Map<number, number>();
  // The parts are named after the file as one body would be; that body itself is not built.
  const baseName = importedMeshName(fileName, "3mf");
  // The name the slicer gives the part a body is, unless it says nothing the body's name does not say already.
  const partLabels = keptParts.map(({ item, key }) => {
    const name = itemLabel(triangles.partNames.get(triangles.partOf.get(`${item}|${key}`) ?? ""));
    return name === (keptObjects > 1 ? itemLabel(triangles.itemNames[item]) ?? baseName : baseName) ? undefined : name;
  });
  const labelsOf = new Map<string, number>();
  keptParts.forEach(({ item }, index) => {
    const label = `${item}|${partLabels[index]}`;
    labelsOf.set(label, (labelsOf.get(label) ?? 0) + 1);
  });
  /** The part's name; parts of one name in an object are numbered. Asked for once per part, in their order. */
  const labelsSeen = new Map<string, number>();
  const partLabel = (index: number) => {
    const name = partLabels[index];
    const label = `${keptParts[index].item}|${name}`;
    if (!name || labelsOf.get(label)! < 2) return name;
    labelsSeen.set(label, (labelsSeen.get(label) ?? 0) + 1);
    return `${name} ${labelsSeen.get(label)}`;
  };
  const shapes = placeColoredParts(
    baseName,
    keptParts.map(({ item, key, positions }, index) => {
      const found = triangles.colors.get(key);
      const nth = (seenIn.get(item) ?? 0) + 1;
      seenIn.set(item, nth);
      // Mehrere Objekte: der Name des Objekts, bei mehreren Farben darin dazu der Name des Teils, sonst
      // die Farbe - oder, wenn sie keinen Namen hat (ein Filament), ihre Nummer.
      const part = (partCounts.get(item) ?? 0) > 1 ? partLabel(index) : undefined;
      const label = keptObjects > 1
        ? [itemLabel(triangles.itemNames[item]), (partCounts.get(item) ?? 0) > 1 ? part || found?.label || String(nth) : undefined].filter(Boolean).join(" ") || undefined
        : part || found?.label;
      return { color: found?.color, label, positions };
    }),
    (positions) => importedShapeFromTriangleSoup(fileName, positions, undefined, "3mf"),
    placement,
  ).map((shape, index) => withSlicerPaint(shape, keptParts[index].paints, triangles.colors));
  const heightChanges = heightPlans(triangles, keptParts.map(({ item, positions }, index) => ({ item, positions, color: shapes[index].color })));
  return { shapes, split: true, objects: keptObjects, painted: triangles.painted, droppedColors, heightChanges };
}
