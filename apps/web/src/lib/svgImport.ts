import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { EdgeTable } from "@/lib/edgeTable";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { createLocalId } from "@/lib/localIds";
import { freeManifold, loadedManifoldRuntime, manifoldLoaderKnown, noteManifoldFault, onManifoldReady, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { resolveElementPercentLengths, resolveSvgPercentLengths, resolveViewportPercentLengths, svgLength, svgPhysicalLengthToUserUnits, svgViewportOf, viewportRoundSvgElement, withReadableSvgMarkup } from "@/lib/svgMarkup";
import { openingSvgTag, openingSvgTagAt } from "@/lib/svgScale";
import type { ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";

export const MAX_SVG_BYTES = 2 * 1024 * 1024;
export const MAX_SVG_XML_ELEMENTS = 10_000;
export const MAX_SVG_GEOMETRY_ELEMENTS = 2_000;
export const MAX_SVG_PATH_COMMANDS = 50_000;
export const MAX_SVG_TRIANGLES = 200_000;

const SVG_EXTRUSION_DEPTH = 4;
const SVG_CURVE_SEGMENTS = 16;
const MIN_VISIBLE_ALPHA = 1e-6;
const svgLoader = new SVGLoader();

type SvgPathStyle = {
  fill?: string;
  fillOpacity?: number;
  fillRule?: string;
  opacity?: number;
  stroke?: string;
  strokeOpacity?: number;
  strokeWidth?: number;
  visibility?: string;
};

export type TriangleSoupAnalysis = {
  triangleCount: number;
  vertexCount: number;
  surfaceArea: number;
  volume: number;
  degenerateTriangles: number;
  boundaryEdges: number;
  nonManifoldEdges: number;
  width: number;
  height: number;
  depth: number;
  volumeTolerance: number;
};

type SvgRing = {
  points: THREE.Vector2[];
  area: number;
  parent: number | null;
  depth: number;
};

function sourceByteLength(source: string) {
  return new TextEncoder().encode(source).byteLength;
}

function attributeValues(source: string, name: string) {
  const values: string[] = [];
  const expression = new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "gis");
  let match: RegExpExecArray | null;
  while ((match = expression.exec(source))) values.push(match[2]);
  return values;
}

const SVG_DOCUMENT_TYPE_PATTERN = /<!DOCTYPE\b[^>]*>/gi;
/**
 * Any SVG document type that only names a DTD: SVG 1.0 as potrace writes it
 * (picsvg.com and other tracers, #107), 1.1, or a plain SYSTEM id. The
 * declaration is removed before parsing and the DTD is never fetched; what is
 * refused is an internal subset in square brackets, the place where entities live.
 */
const SVG_DOCUMENT_TYPE_ONLY_PATTERN = /^<!DOCTYPE\s+svg(?:\s+PUBLIC\s+(["'])[^"'[\]<>]*\1(?:\s+(["'])[^"'[\]<>]*\2)?|\s+SYSTEM\s+(["'])[^"'[\]<>]*\3)?\s*>$/i;

function svgDocumentTypes(source: string) {
  return source.match(SVG_DOCUMENT_TYPE_PATTERN) ?? [];
}

export function normalizeSvgDocumentType(source: string) {
  return source.replace(SVG_DOCUMENT_TYPE_PATTERN, "");
}

/** An SVG document type with an internal subset: the name and ids before the bracket, and the subset itself. */
const SVG_INTERNAL_SUBSET_PATTERN = /<!DOCTYPE(\s+svg\b[^[>]*)\[([^\]]*)\]\s*>/i;
/** One entity whose value is plain text: no markup, no reference to another entity, nothing outside the file. */
const SVG_TEXT_ENTITY_PATTERN = /\s*<!ENTITY\s+([A-Za-z_][\w.-]*)\s+(["'])([^"'<>&%]{0,2000})\2\s*>/y;
const XML_BUILT_IN_ENTITIES = new Set(["amp", "lt", "gt", "quot", "apos"]);

/**
 * Adobe Illustrator's "Save As SVG" declares its namespaces as entities in the document type and uses them on the
 * <svg> element - `<!ENTITY ns_ai "http://ns.adobe.com/AdobeIllustrator/10.0/">`, `xmlns:i="&ns_ai;"` - and such files
 * were refused whole ("SVG entities are not supported", asked in the Facebook group). An internal subset of nothing
 * but plain text entities is resolved here and dropped. Anything else in it - a value with markup or another reference, an
 * external or parameter entity, an ATTLIST - leaves the source as it is, for the preflight to refuse: those are the ways
 * to blow a file up or reach outside it.
 */
export function resolveSvgTextEntities(source: string) {
  const documentType = SVG_INTERNAL_SUBSET_PATTERN.exec(source);
  if (!documentType) return source;
  const subset = documentType[2].replace(/<!--[\s\S]*?-->/g, " ");
  const entities = new Map<string, string>();
  // A failed match puts lastIndex back to 0, so where the declarations end is kept apart.
  let end = 0;
  SVG_TEXT_ENTITY_PATTERN.lastIndex = 0;
  let declaration: RegExpExecArray | null;
  while ((declaration = SVG_TEXT_ENTITY_PATTERN.exec(subset))) {
    if (XML_BUILT_IN_ENTITIES.has(declaration[1])) return source;
    entities.set(declaration[1], declaration[3]);
    end = SVG_TEXT_ENTITY_PATTERN.lastIndex;
  }
  if (subset.slice(end).trim() || entities.size === 0 || entities.size > 64) return source;
  const start = documentType.index;
  const body = source.slice(start + documentType[0].length).replace(/&([A-Za-z_][\w.-]*);/g, (reference, name: string) => entities.get(name) ?? reference);
  const resolved = `${source.slice(0, start)}<!DOCTYPE${documentType[1].trimEnd()}>${body}`;
  // Each entity is short and refers to no other, but thousands of uses could still grow the file a lot.
  return resolved.length > source.length * 2 + 65_536 ? source : resolved;
}

/**
 * The text of an SVG file. Most are UTF-8, but CorelDRAW and some Windows tools save UTF-16 with a
 * byte order mark, which read as UTF-8 comes out as text with null characters between the letters (#317).
 */
export function decodeSvgBytes(bytes: Uint8Array) {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  return new TextDecoder().decode(bytes);
}

export function validateSvgSourcePreflight(source: string) {
  if (!source.trim()) throw new Error("SVG file is empty");
  if (sourceByteLength(source) > MAX_SVG_BYTES) {
    throw new Error(`SVG is too large. The maximum supported size is ${MAX_SVG_BYTES / 1024 / 1024} MB`);
  }
  if (/<!ENTITY/i.test(source)) {
    throw new Error("SVG entities are not supported");
  }

  const documentTypes = svgDocumentTypes(source);
  const documentTypeStarts = source.match(/<!DOCTYPE\b/gi)?.length ?? 0;
  if (documentTypes.length !== documentTypeStarts || documentTypes.some((declaration) => !SVG_DOCUMENT_TYPE_ONLY_PATTERN.test(declaration))) {
    throw new Error("Only a plain SVG document type is supported, without a DTD of its own in square brackets");
  }

  if (/\b(?:width|height|viewBox|d)\s*=\s*(["'])[^"']*\bNaN\b[^"']*\1/i.test(source)) {
    throw new Error("SVG contains invalid NaN geometry. In the program that made it, make sure the cross-section really cuts the model before exporting it");
  }

  const xmlElementCount = source.match(/<[a-z][^!?/\s>]*/gi)?.length ?? 0;
  if (xmlElementCount > MAX_SVG_XML_ELEMENTS) {
    throw new Error(`SVG is too complex (${xmlElementCount} elements; maximum ${MAX_SVG_XML_ELEMENTS})`);
  }

  const geometryElementCount = source.match(/<(?:path|rect|polygon|polyline|circle|ellipse|line|use)\b/gi)?.length ?? 0;
  if (geometryElementCount > MAX_SVG_GEOMETRY_ELEMENTS) {
    throw new Error(`SVG has too many geometry elements (${geometryElementCount}; maximum ${MAX_SVG_GEOMETRY_ELEMENTS})`);
  }

  let pathCommandCount = 0;
  for (const pathData of attributeValues(source, "d")) {
    pathCommandCount += pathData.match(/[MmZzLlHhVvCcSsQqTtAa]/g)?.length ?? 0;
    if (pathCommandCount > MAX_SVG_PATH_COMMANDS) {
      throw new Error(`SVG has too many path commands (maximum ${MAX_SVG_PATH_COMMANDS})`);
    }
  }

  for (const href of [...attributeValues(source, "href"), ...attributeValues(source, "xlink:href")]) {
    const target = href.trim();
    if (!target || target.startsWith("#")) continue;
    // A picture inside the SVG is not a drawing; the icon tag traces it when it is all the SVG holds (#359).
    if (/^data:/i.test(target)) throw new Error("SVG embedded pictures are not drawings; only an SVG that holds nothing but one picture is traced");
    throw new Error("SVG external references are not supported; embed referenced artwork in the file");
  }
}

/**
 * The SVG namespace on an `<svg>` that has none: parsed without it, its elements are plain XML, which has no `style`,
 * and SVGLoader (and the visibility check here) read inline styles only from there, so `style="display:none"`, fill
 * none and inline colours were lost (Antigravity round 39). Browsers draw such a file as SVG all the same.
 */
export function withSvgNamespace(source: string) {
  // The root itself, not an <svg> named in a comment before it (as openingSvgTag reads the page).
  const opening = openingSvgTagAt(source);
  if (!opening || /\sxmlns\s*=/i.test(opening.tag)) return source;
  return source.slice(0, opening.index) + '<svg xmlns="http://www.w3.org/2000/svg"' + source.slice(opening.index + 4);
}

export function normalizeSvgUseReferences(source: string) {
  if (!/<use\b/i.test(source)) return source;

  let normalized = source.replace(/<use\b[^>]*>/gi, (tag) => {
    if (/\bxlink:href\s*=/i.test(tag)) return tag;
    return tag.replace(/\bhref(\s*=)/i, "xlink:href$1");
  });

  if (/\bxlink:href\s*=/i.test(normalized) && !/\bxmlns:xlink\s*=/i.test(normalized)) {
    // On the root: written into an <svg> named in a comment before it, the prefix stayed unbound and the file unreadable.
    const opening = openingSvgTagAt(normalized);
    if (opening) normalized = `${normalized.slice(0, opening.index)}<svg xmlns:xlink="http://www.w3.org/1999/xlink"${normalized.slice(opening.index + 4)}`;
  }
  return normalized;
}

const XLINK_NAMESPACE = "http://www.w3.org/1999/xlink";
const MAX_SVG_USE_DEPTH = 32;
const USE_OWN_ATTRIBUTES = new Set(["href", "xlink:href", "x", "y", "width", "height", "transform"]);

/**
 * The transform that fits a symbol's viewBox into the box a use gives it (width and height of the use, else of the
 * symbol), as SVG does with preserveAspectRatio (default xMidYMid meet). Empty without a viewBox or a box.
 */
function symbolViewBoxTransform(symbol: Element, use: Element, dpi: 90 | 96 = 96): string {
  const box = symbol.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!box || box.length !== 4 || box.some((value) => !Number.isFinite(value)) || box[2] <= 0 || box[3] <= 0) return "";
  const width = svgLength(use.getAttribute("width"), dpi) ?? svgLength(symbol.getAttribute("width"), dpi);
  const height = svgLength(use.getAttribute("height"), dpi) ?? svgLength(symbol.getAttribute("height"), dpi);
  if (!width || !height || width <= 0 || height <= 0) return "";
  const [minX, minY, boxWidth, boxHeight] = box;
  const [align = "xMidYMid", fit = "meet"] = (symbol.getAttribute("preserveAspectRatio") ?? "").trim().split(/\s+/).filter(Boolean);
  let scaleX = width / boxWidth;
  let scaleY = height / boxHeight;
  let shiftX = 0;
  let shiftY = 0;
  if (align !== "none") {
    const scale = fit === "slice" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    scaleX = scale;
    scaleY = scale;
    const share = (part: string) => (part === "Mid" ? 0.5 : part === "Max" ? 1 : 0);
    shiftX = (width - boxWidth * scale) * share(align.slice(1, 4));
    shiftY = (height - boxHeight * scale) * share(align.slice(5, 8));
  }
  return `translate(${shiftX - minX * scaleX} ${shiftY - minY * scaleY}) scale(${scaleX} ${scaleY})`;
}

/** The path commands of every path in the drawing, stopping as soon as there are more than the import takes. */
function pathCommandsOver(root: Element, limit: number) {
  let count = 0;
  for (const element of Array.from(root.getElementsByTagName("*"))) {
    if (element.localName !== "path") continue;
    count += element.getAttribute("d")?.match(/[MmZzLlHhVvCcSsQqTtAa]/g)?.length ?? 0;
    if (count > limit) return true;
  }
  return false;
}

function useTarget(use: Element) {
  const href = use.getAttributeNS(XLINK_NAMESPACE, "href") || use.getAttribute("href") || use.getAttribute("xlink:href") || "";
  return href.trim().startsWith("#") ? href.trim().slice(1) : "";
}

/**
 * Puts the drawing each `<use>` refers to in its place, as a `<g>` that carries the use's transform, its offset and
 * its own attributes (so its style, and whether it is shown, come from the use and its parents, as they should), and
 * drops `<symbol>`s, which only a use draws. SVGLoader would otherwise follow the references itself: it crashes on
 * an SVG without xmlns, recurses forever on a loop, multiplies a chain that doubles at every step into millions of
 * paths, draws a top-level symbol a second time at the origin and judges visibility at the template. A loop, a chain
 * nested too deep or more elements than the import takes are refused as too complex. Returns the source unchanged
 * when it has no `<use>` or `<symbol>`, or is not well-formed XML (the parse then says so).
 */
/** The legacy flags read a file as an older version did, for designs saved then: they build their meshes from it again. */
export type SvgReadOptions = { legacyNestedSvg?: boolean; legacyRotatedArcs?: boolean; legacyMarkup?: boolean };

/** Whether the SVG contains a nested `<svg>` element outside XML comments. */
export function svgHasNestedSvg(source: string) {
  const first = openingSvgTagAt(source);
  if (!first) return false;
  return openingSvgTagAt(source.slice(first.index + first.tag.length)) !== null;
}

function svgViewportGroup(element: Element, boxSource: Element, document: Document, ns: string | null, withOwnOffset: boolean, legacyMarkup: boolean) {
  const dpi = legacyMarkup ? 90 : 96;
  const placed = document.createElementNS(ns, "g");
  for (const attribute of Array.from(element.attributes)) {
    if (!["viewBox", "preserveAspectRatio", "x", "y", "width", "height", "refX", "refY"].includes(attribute.name)) {
      placed.setAttributeNS(attribute.namespaceURI, attribute.name, attribute.value);
    }
  }
  const ownX = withOwnOffset ? (svgLength(element.getAttribute("x"), dpi) ?? 0) : 0;
  const ownY = withOwnOffset ? (svgLength(element.getAttribute("y"), dpi) ?? 0) : 0;
  const own = placed.getAttribute("transform")?.trim();
  // A nested <svg>'s own transform moves its whole box: it lies outside the offset and the viewBox, not in the viewBox's units.
  const ownOutside = element.localName === "svg" && !legacyMarkup;
  const fitted = [
    ownOutside ? own : "",
    ownX || ownY ? `translate(${ownX} ${ownY})` : "",
    symbolViewBoxTransform(element, boxSource, dpi),
    ownOutside ? "" : own,
  ].filter(Boolean).join(" ");
  if (fitted) placed.setAttribute("transform", fitted);
  while (element.firstChild) placed.appendChild(element.firstChild);
  return placed;
}

export function expandSvgUseElements(source: string, options: SvgReadOptions = {}) {
  return expandSvgUseElementsInternal(source, options).source;
}

function expandSvgUseElementsInternal(source: string, options: SvgReadOptions = {}): { source: string; unwrappedNestedSvg: boolean; resolvedPercent: boolean } {
  const legacyNestedSvg = Boolean(options.legacyNestedSvg);
  const legacyMarkup = Boolean(options.legacyMarkup);
  const hasNestedSvg = !legacyNestedSvg && svgHasNestedSvg(source);
  if ((!/(?:<(?:use|symbol)\b)/i.test(source) && !hasNestedSvg) || typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    return { source, unwrappedNestedSvg: false, resolvedPercent: false };
  }
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  if (!root || root.localName !== "svg" || document.getElementsByTagName("parsererror").length > 0) {
    return { source, unwrappedNestedSvg: false, resolvedPercent: false };
  }
  let changed = false;
  let unwrappedNestedSvg = false;
  let resolvedPercent = false;

  const byId = new Map<string, Element>();
  for (const element of Array.from(root.getElementsByTagName("*"))) {
    const id = element.getAttribute("id");
    if (id && !byId.has(id)) byId.set(id, element);
  }
  let elementCount = root.getElementsByTagName("*").length + 1;
  const tooComplex = (reason: string) => new Error(`SVG is too complex (${reason})`);

  const expandWithin = (container: Element, chain: readonly string[]) => {
    const uses = Array.from(container.getElementsByTagName("*")).filter((element) => element.localName === "use");
    if (container.localName === "use") uses.unshift(container);
    for (const use of uses) {
      const id = useTarget(use);
      const template = id ? byId.get(id) : undefined;
      const parent = use.parentNode;
      if (!parent) continue;
      if (!template) {
        parent.removeChild(use);
        elementCount -= 1;
        changed = true;
        continue;
      }
      if (chain.includes(id) || template.contains(use)) throw tooComplex("a <use> refers to a drawing that holds it");
      if (chain.length >= MAX_SVG_USE_DEPTH) throw tooComplex("<use> references nest too deeply");
      const useViewport = !legacyMarkup ? viewportRoundSvgElement(use) : null;
      if (useViewport && resolveElementPercentLengths(use, useViewport)) resolvedPercent = true;
      const group = document.createElementNS(root.namespaceURI, "g");
      for (const attribute of Array.from(use.attributes)) {
        if (!USE_OWN_ATTRIBUTES.has(attribute.name) && !(attribute.localName === "href" && attribute.namespaceURI === XLINK_NAMESPACE)) {
          group.setAttributeNS(attribute.namespaceURI, attribute.name, attribute.value);
        }
      }
      // In px with its unit, as SVGLoader reads the rest (Antigravity round 30: "20mm" was taken as 20 px; 96 DPI on fresh imports).
      const dpi = legacyMarkup ? 90 : 96;
      const x = svgLength(use.getAttribute("x"), dpi) ?? (Number.parseFloat(use.getAttribute("x") ?? "") || 0);
      const y = svgLength(use.getAttribute("y"), dpi) ?? (Number.parseFloat(use.getAttribute("y") ?? "") || 0);
      const transform = [use.getAttribute("transform")?.trim(), x || y ? `translate(${x} ${y})` : ""].filter(Boolean).join(" ");
      if (transform) group.setAttribute("transform", transform);
      const copy = template.cloneNode(true) as Element;
      elementCount += copy.getElementsByTagName("*").length + 2;
      if (elementCount > MAX_SVG_XML_ELEMENTS) throw tooComplex(`<use> repeats the drawing into more than ${MAX_SVG_XML_ELEMENTS} elements`);
      const isViewportTemplate = copy.localName === "symbol" || (!legacyNestedSvg && copy.localName === "svg");
      if (isViewportTemplate && useViewport && resolveElementPercentLengths(copy, useViewport)) resolvedPercent = true;
      group.appendChild(copy);
      parent.replaceChild(group, use);
      elementCount -= 1;
      changed = true;
      // Expand nested <use> inside the placed copy while its own <symbol>/<svg> viewport is still intact so
      // percentage coordinates and sizes inside the template resolve against that viewport before unwrapping.
      expandWithin(copy, [...chain, id]);
      if (isViewportTemplate) {
        if (copy.localName === "svg") unwrappedNestedSvg = true;
        if (!legacyMarkup) {
          const ownViewport = svgViewportOf(copy, use) ?? useViewport;
          if (ownViewport && resolveViewportPercentLengths(copy, ownViewport)) resolvedPercent = true;
        }
        const placed = svgViewportGroup(copy, use, document, root.namespaceURI, false, legacyMarkup);
        group.replaceChild(placed, copy);
      }
    }
  };
  expandWithin(root, []);

  // What only a use draws: the symbols themselves are not part of the picture.
  for (const symbol of Array.from(root.getElementsByTagName("*")).filter((element) => element.localName === "symbol")) {
    symbol.parentNode?.removeChild(symbol);
    changed = true;
  }
  if (!legacyNestedSvg) {
    // Inline nested <svg> elements: SVGLoader ignores their x/y/width/height/viewBox, so unwrap them into <g> (innermost first).
    const nestedSvgs = Array.from(root.getElementsByTagName("*"))
      .filter((element) => element.localName === "svg" && !elementOrAncestorSuppressesRendering(element.parentElement))
      .reverse();
    for (const nested of nestedSvgs) {
      if (!nested.parentNode) continue;
      if (!legacyMarkup) {
        const parentViewport = viewportRoundSvgElement(nested);
        if (parentViewport && resolveElementPercentLengths(nested, parentViewport)) resolvedPercent = true;
        const ownViewport = svgViewportOf(nested) ?? parentViewport;
        if (ownViewport && resolveViewportPercentLengths(nested, ownViewport)) resolvedPercent = true;
      }
      const group = svgViewportGroup(nested, nested, document, root.namespaceURI, true, legacyMarkup);
      nested.parentNode.replaceChild(group, nested);
      changed = true;
      unwrappedNestedSvg = true;
    }
  }
  if (!legacyMarkup && changed && resolveSvgPercentLengths(root)) {
    resolvedPercent = true;
  }
  if (!changed) return { source, unwrappedNestedSvg, resolvedPercent };
  const geometryCount = Array.from(root.getElementsByTagName("*")).filter((element) =>
    /^(?:path|rect|polygon|polyline|circle|ellipse|line)$/.test(element.localName),
  ).length;
  if (geometryCount > MAX_SVG_GEOMETRY_ELEMENTS) {
    throw new Error(`SVG has too many geometry elements (${geometryCount}; maximum ${MAX_SVG_GEOMETRY_ELEMENTS})`);
  }
  // A long path repeated by many uses passed the check of the file itself (Antigravity round 30).
  if (pathCommandsOver(root, MAX_SVG_PATH_COMMANDS)) {
    throw new Error(`SVG has too many path commands (maximum ${MAX_SVG_PATH_COMMANDS})`);
  }
  return { source: new XMLSerializer().serializeToString(document), unwrappedNestedSvg, resolvedPercent };
}

/** The style properties the import reads, which a `<style>` rule may set. */
const SVG_STYLE_PROPERTIES = new Set([
  "fill", "fill-opacity", "fill-rule", "opacity", "stroke", "stroke-opacity", "stroke-width", "stroke-linejoin",
  "stroke-linecap", "stroke-miterlimit", "visibility", "display",
]);
const SVG_STYLE_PROPERTIES_MODERN = new Set([...SVG_STYLE_PROPERTIES, "color"]);
const SVG_NON_INHERITED_PROPERTIES = new Set(["opacity", "display"]);
const SVG_INITIAL_STYLE: Record<string, string> = {
  fill: "#000000",
  "fill-opacity": "1",
  "fill-rule": "nonzero",
  opacity: "1",
  stroke: "none",
  "stroke-opacity": "1",
  "stroke-width": "1",
  "stroke-linejoin": "miter",
  "stroke-linecap": "butt",
  "stroke-miterlimit": "4",
  visibility: "visible",
  display: "inline",
  color: "#000000",
};

type SvgCompoundPart = {
  tag?: string;
  id?: string;
  classes?: string[];
  universal?: boolean;
};

type SvgComplexSelector = {
  /** Contiguous `>` child-chains separated by `" "` descendant combinators, left to right. */
  chains: SvgCompoundPart[][];
  /** The rightmost part matching the target element itself. */
  subject: SvgCompoundPart;
  /** Required ancestor tokens across all non-subject parts for O(1) DFS pre-filtering. */
  reqTags: string[];
  reqClasses: string[];
  reqIds: string[];
  /** True when the entire selector is a 2-part simple descendant `A B` whose ancestor `A` is a single tag/class/id. */
  fastDescendant: boolean;
  /** True when the entire selector is a 2-part child `A > B`. */
  fastChild: boolean;
  key: string;
};

type SvgCssDecl = { property: string; value: string; important: boolean };

type SvgCssRule = {
  selector: { tag?: string; className?: string; id?: string; complex?: SvgComplexSelector };
  specificity: number;
  order: number;
  declarations: SvgCssDecl[];
};

function parseCompoundPart(raw: string): { part: SvgCompoundPart; ids: number; classes: number; tags: number; tokens: number; key: string } | null {
  const normalized = raw === ":root" ? "svg" : raw;
  if (normalized === "*") return { part: { universal: true }, ids: 0, classes: 0, tags: 0, tokens: 1, key: "*" };
  const match = normalized.match(/^(\*|[a-zA-Z][\w-]*)?((?:\.-?[_a-zA-Z][\w-]*|#[\w-]+)*)$/);
  if (!match || (!match[1] && !match[2])) return null;
  const tag = match[1] && match[1] !== "*" ? match[1].toLowerCase() : undefined;
  const universal = match[1] === "*" && !match[2];
  const classes: string[] = [];
  let id: string | undefined;
  let idCount = 0;
  let classCount = 0;
  for (const token of match[2].matchAll(/\.(-?[_a-zA-Z][\w-]*)|#([\w-]+)/g)) {
    if (token[1]) {
      classCount += 1;
      if (!classes.includes(token[1])) classes.push(token[1]);
    } else if (token[2]) {
      idCount += 1;
      if (id !== undefined && id !== token[2]) return null;
      id = token[2];
    }
  }
  const tokens = idCount + classCount + (tag ? 1 : 0) + (universal ? 1 : 0);
  if (tokens === 0 || tokens > 16) return null;
  const sortedClasses = classes.length > 1 ? [...classes].sort() : classes;
  const key = `${tag ?? (universal ? "*" : "")}${id ? `#${id}` : ""}${sortedClasses.map((c) => `.${c}`).join("")}`;
  return {
    part: { ...(tag ? { tag } : {}), ...(id ? { id } : {}), ...(classes.length ? { classes } : {}), ...(universal ? { universal: true } : {}) },
    ids: idCount,
    classes: classCount,
    tags: tag ? 1 : 0,
    tokens,
    key,
  };
}

function parseComplexSelector(selector: string): { complex: SvgComplexSelector; specificity: number } | null {
  const collapsed = selector.trim().replace(/\s*>\s*/g, ">").replace(/\s+/g, " ");
  if (!collapsed || collapsed.startsWith(">") || collapsed.endsWith(">") || collapsed.includes(">>")) return null;
  const descendantGroups = collapsed.split(" ");
  const chains: SvgCompoundPart[][] = [];
  let totalParts = 0;
  let totalTokens = 0;
  let totalIds = 0;
  let totalClasses = 0;
  let totalTags = 0;
  const keyGroups: string[] = [];
  for (const group of descendantGroups) {
    if (!group) return null;
    const rawParts = group.split(">");
    const chain: SvgCompoundPart[] = [];
    const keyParts: string[] = [];
    for (const rawPart of rawParts) {
      if (!rawPart) return null;
      totalParts += 1;
      if (totalParts > 8) return null;
      const parsed = parseCompoundPart(rawPart);
      if (!parsed) return null;
      totalTokens += parsed.tokens;
      if (totalTokens > 16) return null;
      totalIds += parsed.ids;
      totalClasses += parsed.classes;
      totalTags += parsed.tags;
      chain.push(parsed.part);
      keyParts.push(parsed.key);
    }
    chains.push(chain);
    keyGroups.push(keyParts.join(">"));
  }
  const lastChain = chains[chains.length - 1];
  const subject = lastChain[lastChain.length - 1];
  const reqTags = new Set<string>();
  const reqClasses = new Set<string>();
  const reqIds = new Set<string>();
  for (let gi = 0; gi < chains.length; gi += 1) {
    const chain = chains[gi];
    const limit = gi === chains.length - 1 ? chain.length - 1 : chain.length;
    for (let pi = 0; pi < limit; pi += 1) {
      const p = chain[pi];
      if (p.tag) reqTags.add(p.tag);
      if (p.id) reqIds.add(p.id);
      if (p.classes) for (const c of p.classes) reqClasses.add(c);
    }
  }
  const fastDescendant = chains.length === 2 && chains[0].length === 1 && chains[1].length === 1 && (() => {
    const anc = chains[0][0];
    return !anc.universal && ((anc.tag ? 1 : 0) + (anc.id ? 1 : 0) + (anc.classes?.length ?? 0) === 1);
  })();
  const fastChild = chains.length === 1 && chains[0].length === 2;
  const specificity = Math.min(99, totalIds) * 10_000 + Math.min(99, totalClasses) * 100 + Math.min(99, totalTags);
  return {
    complex: {
      chains,
      subject,
      reqTags: [...reqTags],
      reqClasses: [...reqClasses],
      reqIds: [...reqIds],
      fastDescendant,
      fastChild,
      key: keyGroups.join(" "),
    },
    specificity,
  };
}

/**
 * The rules of the drawing's `<style>` blocks: simple selectors (`rect`, `.cls-1`, `#logo`), and on fresh imports
 * compound selectors (`rect.cls-1`, `.a.b`, `path#logo`), descendant/child combinators (`g .a`, `g > path`),
 * `!important`, and `color`, plus comma-separated lists of these. Comments and at-rules (`@media`, `@font-face`)
 * are left out.
 */
function svgCssRules(root: Element, allowModern: boolean): SvgCssRule[] {
  const rules: SvgCssRule[] = [];
  const allowedProps = allowModern ? SVG_STYLE_PROPERTIES_MODERN : SVG_STYLE_PROPERTIES;
  let order = 0;
  for (const style of Array.from(root.getElementsByTagName("*")).filter((element) => element.localName === "style")) {
    let text = (style.textContent ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
    // At-rules with a block, their nested braces included; then those that end with a semicolon.
    for (let guard = 0; guard < 1000; guard += 1) {
      const at = text.search(/@[\w-]+[^;{]*\{/);
      if (at < 0) break;
      let depth = 0;
      let end = text.indexOf("{", at);
      for (; end < text.length; end += 1) {
        if (text[end] === "{") depth += 1;
        else if (text[end] === "}" && --depth === 0) break;
      }
      text = text.slice(0, at) + text.slice(end + 1);
    }
    text = text.replace(/@[\w-]+[^;{]*;/g, "");
    for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const declarations: SvgCssDecl[] = [];
      for (const part of match[2].split(";")) {
        const colon = part.indexOf(":");
        if (colon < 0) continue;
        const property = part.slice(0, colon).trim().toLowerCase();
        const rawValue = part.slice(colon + 1).trim();
        const importantMatch = /!\s*important\s*$/i.exec(rawValue);
        const important = allowModern && Boolean(importantMatch);
        const value = (importantMatch ? rawValue.slice(0, importantMatch.index) : rawValue).trim();
        if (allowedProps.has(property) && value) declarations.push({ property, value, important });
      }
      if (!declarations.length) continue;
      for (const raw of match[1].split(",")) {
        const selector = raw.trim();
        const plain = selector.match(/^(?:([a-zA-Z][\w-]*)|\.(-?[_a-zA-Z][\w-]*)|#([\w-]+))$/);
        if (plain) {
          const [, tag, className, id] = plain;
          rules.push({
            selector: tag ? { tag: tag.toLowerCase() } : className ? { className } : { id },
            specificity: id ? 10_000 : className ? 100 : 1,
            order: order++,
            declarations,
          });
          continue;
        }
        if (!allowModern) continue;
        const parsed = parseComplexSelector(selector);
        if (!parsed) continue;
        rules.push({
          selector: { complex: parsed.complex },
          specificity: parsed.specificity,
          order: order++,
          declarations,
        });
      }
    }
  }
  return rules;
}

/** Whether SVGLoader reads this colour; anything else it draws white. */
function readablePaint(value: string): boolean {
  const paint = value.trim().toLowerCase();
  return /^(?:none|currentcolor|inherit|transparent|url\(.*|#[0-9a-f]{3}|#[0-9a-f]{6}|(?:rgb|hsl)a?\([^,]+,[^,]+,[^)]+\))$/.test(paint)
    || Object.hasOwn(THREE.Color.NAMES, paint);
}

type InlineStyleEntry = { property: string; rawName: string; value: string; important: boolean };

function parseInlineStyle(styleAttr: string): InlineStyleEntry[] {
  const entries: InlineStyleEntry[] = [];
  for (const part of styleAttr.split(";")) {
    const colon = part.indexOf(":");
    if (colon < 0) continue;
    const rawName = part.slice(0, colon).trim();
    const property = rawName.toLowerCase();
    const rawValue = part.slice(colon + 1).trim();
    if (!property || !rawValue) continue;
    const importantMatch = /!\s*important\s*$/i.exec(rawValue);
    const value = (importantMatch ? rawValue.slice(0, importantMatch.index) : rawValue).trim();
    if (value) entries.push({ property, rawName, value, important: Boolean(importantMatch) });
  }
  return entries;
}

function serializeInlineStyle(entries: readonly InlineStyleEntry[]): string {
  return entries.map((entry) => `${entry.rawName}: ${entry.value}${entry.important ? " !important" : ""}`).join("; ");
}

/**
 * What SVGLoader does not do itself, done on the markup before it reads it (Antigravity, round 35):
 * - The rules of `<style>` blocks are written onto the elements they match as presentation attributes. SVGLoader
 *   reads them from the style sheet's `sheet`, which a document from DOMParser does not have, so the classes of an
 *   Illustrator file (`.cls-1{fill:none}`) were lost: an unfilled frame came out filled. A rule outranks a
 *   presentation attribute as in CSS; an inline `style` still outranks a normal rule, while `!important` rules
 *   outrank normal inline styles. On fresh imports, compound, descendant (`g .a`), and child (`g > path`) selectors
 *   as well as `!important`, `inherit`, and `currentColor` are resolved in linear time via DFS ancestor tracking.
 * - A `<rect>`'s corner radii are clamped as SVG says: a missing one takes the other, neither is more than half its
 *   side, a negative one counts as none; a rect of no width or height is not drawn. SVGLoader took a pill shape with
 *   `rx="999"` as a loop crossing itself, nearly two metres across.
 * Returns the source unchanged when it has neither or is not well-formed XML (the parse then says so).
 */
export function resolveSvgStylesAndRects(source: string, options: SvgReadOptions = {}) {
  return resolveSvgStylesAndRectsInternal(source, options).source;
}

function resolveSvgStylesAndRectsInternal(source: string, options: SvgReadOptions = {}): { source: string; convertedRotatedArc: boolean; resolvedCompoundCss: boolean } {
  const allowModern = !options.legacyMarkup;
  const hasStyle = /<style\b/i.test(source);
  const hasCssKeyword = allowModern && /\b(?:inherit|currentColor)\b/i.test(source);
  const hasRect = /<rect\b/i.test(source);
  const hasPoly = /<poly(?:gon|line)\b/i.test(source);
  const hasSkewableArc = /\btransform\s*=/i.test(source) && /<path\b[^>]*\bd\s*=\s*(["'])[^"']*[Aa]/i.test(source);
  if ((!hasStyle && !hasCssKeyword && !hasRect && !hasPoly && !hasSkewableArc) || typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    return { source, convertedRotatedArc: false, resolvedCompoundCss: false };
  }
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  if (!root || root.localName !== "svg" || document.getElementsByTagName("parsererror").length > 0) {
    return { source, convertedRotatedArc: false, resolvedCompoundCss: false };
  }
  let changed = false;
  let convertedRotatedArc = false;
  let resolvedCompoundCss = false;

  const rules = hasStyle ? svgCssRules(root, allowModern) : [];
  if (rules.length || hasCssKeyword) {
    // Collapse each selector bucket to at most one entry per property while preserving first-seen declaration
    // order so matching stays O(rules + elements) with identical output on legacy plain selectors.
    type BucketDecl = { value: string; specificity: number; order: number; firstDeclOrder: number; important: boolean; fromModern?: boolean };
    type ComplexBucket = { selector: SvgComplexSelector; decls: Map<string, BucketDecl> };
    const byTag = new Map<string, Map<string, BucketDecl>>();
    const byClass = new Map<string, Map<string, BucketDecl>>();
    const byId = new Map<string, Map<string, BucketDecl>>();
    const complexByKey = new Map<string, ComplexBucket>();
    const complexById = new Map<string, ComplexBucket[]>();
    const complexByClass = new Map<string, ComplexBucket[]>();
    const complexByTag = new Map<string, ComplexBucket[]>();
    const complexUniversal: ComplexBucket[] = [];
    // The same property twice in one rule: the later value counts, as in CSS, unless it is a colour SVGLoader cannot read
    // (`fill:#D90000;fill:color(display-p3 …)`). A design saved before took the first one, and keeps it.
    const beats = (challenger: BucketDecl, current: BucketDecl, property: string) => {
      const sameRule = challenger.order === current.order;
      if (allowModern && sameRule && /^(?:fill|stroke|color)$/.test(property) && !readablePaint(challenger.value)) return false;
      if (challenger.important !== current.important) return challenger.important;
      if (challenger.specificity !== current.specificity) return challenger.specificity > current.specificity;
      return sameRule ? allowModern : challenger.order > current.order;
    };
    let declOrder = 0;
    for (const rule of rules) {
      const { selector } = rule;
      if (selector.complex) {
        let bucket = complexByKey.get(selector.complex.key);
        if (!bucket) {
          bucket = { selector: selector.complex, decls: new Map() };
          complexByKey.set(selector.complex.key, bucket);
          const { subject } = selector.complex;
          if (subject.id) {
            let list = complexById.get(subject.id);
            if (!list) complexById.set(subject.id, (list = []));
            list.push(bucket);
          } else if (subject.classes?.length) {
            const anchor = subject.classes[0];
            let list = complexByClass.get(anchor);
            if (!list) complexByClass.set(anchor, (list = []));
            list.push(bucket);
          } else if (subject.tag) {
            let list = complexByTag.get(subject.tag);
            if (!list) complexByTag.set(subject.tag, (list = []));
            list.push(bucket);
          } else {
            complexUniversal.push(bucket);
          }
        }
        for (const { property, value, important } of rule.declarations) {
          const orderHere = declOrder++;
          const incoming: BucketDecl = { value, specificity: rule.specificity, order: rule.order, firstDeclOrder: orderHere, important, fromModern: true };
          const existing = bucket.decls.get(property);
          if (!existing) {
            bucket.decls.set(property, incoming);
          } else if (beats(incoming, existing, property)) {
            bucket.decls.set(property, { ...incoming, firstDeclOrder: existing.firstDeclOrder });
          }
        }
        continue;
      }
      const index = selector.tag ? byTag : selector.className ? byClass : byId;
      const key = selector.tag ?? selector.className ?? selector.id!;
      let bucket = index.get(key);
      if (!bucket) index.set(key, (bucket = new Map()));
      for (const { property, value, important } of rule.declarations) {
        const orderHere = declOrder++;
        const incoming: BucketDecl = { value, specificity: rule.specificity, order: rule.order, firstDeclOrder: orderHere, important };
        const existing = bucket.get(property);
        if (!existing) {
          bucket.set(property, incoming);
        } else if (beats(incoming, existing, property)) {
          const wonByImportant = important && !existing.important && (rule.order < existing.order);
          const wonInRule = rule.order === existing.order && value !== existing.value;
          bucket.set(property, { ...incoming, firstDeclOrder: existing.firstDeclOrder, fromModern: existing.fromModern || wonByImportant || wonInRule });
        } else if (existing.important && !important) {
          existing.fromModern = true;
        }
      }
    }
    const applyEntry = (winners: Map<string, BucketDecl>, property: string, entry: BucketDecl) => {
      const won = winners.get(property);
      if (!won) {
        winners.set(property, { ...entry });
      } else {
        const firstDeclOrder = Math.min(won.firstDeclOrder, entry.firstDeclOrder);
        if (entry.important !== won.important) {
          if (entry.important) {
            const changedByImportant = entry.specificity < won.specificity || (entry.specificity === won.specificity && entry.order < won.order);
            winners.set(property, { ...entry, firstDeclOrder, fromModern: entry.fromModern || changedByImportant });
          } else {
            const changedByImportant = entry.specificity > won.specificity || (entry.specificity === won.specificity && entry.order > won.order);
            won.firstDeclOrder = firstDeclOrder;
            if (changedByImportant) won.fromModern = true;
          }
        } else if (entry.specificity > won.specificity || (entry.specificity === won.specificity && entry.order > won.order)) {
          winners.set(property, { ...entry, firstDeclOrder });
        } else {
          won.firstDeclOrder = firstDeclOrder;
        }
      }
    };
    const applyBucket = (winners: Map<string, BucketDecl>, bucket: Map<string, BucketDecl> | undefined) => {
      if (!bucket) return;
      for (const [property, entry] of bucket) applyEntry(winners, property, entry);
    };

    if (!allowModern) {
      // Legacy mode: preserve pre-GP48-25 single-selector matching bit-for-bit for saved designs,
      // while still ignoring synthetic scaleSvgText wrappers (added in GP48-25) so `g { ... }` rules
      // do not match the wrapper on `.lyl` reopen.
      for (const element of Array.from(root.getElementsByTagName("*"))) {
        if (element.localName === "style") continue;
        if (element.localName === "g" && element.hasAttribute("data-layerling-scale")) continue;
        const tag = element.localName.toLowerCase();
        const classAttr = element.getAttribute("class");
        const id = element.getAttribute("id");
        const tagBucket = byTag.get(tag);
        const idBucket = id ? byId.get(id) : undefined;
        let winners: Map<string, BucketDecl> | null = null;
        if (tagBucket) {
          winners = new Map();
          applyBucket(winners, tagBucket);
        }
        if (classAttr) {
          const seenClasses = new Set<string>();
          for (const className of classAttr.split(/\s+/)) {
            if (!className || seenClasses.has(className)) continue;
            seenClasses.add(className);
            const classBucket = byClass.get(className);
            if (classBucket) {
              winners ??= new Map();
              applyBucket(winners, classBucket);
            }
          }
        }
        if (idBucket) {
          winners ??= new Map();
          applyBucket(winners, idBucket);
        }
        if (!winners) continue;
        const ordered = winners.size > 1
          ? Array.from(winners.entries()).sort((a, b) => a[1].firstDeclOrder - b[1].firstDeclOrder)
          : Array.from(winners.entries());
        for (const [property, { value }] of ordered) {
          if (element.getAttribute(property) === value) continue;
          element.setAttribute(property, value);
          changed = true;
        }
      }
    } else {
      // Modern mode: top-down DFS maintaining ancestor tag/class/id counts (O(1) pre-filter + O(1) simple
      // descendant/child matching) and parent computed style (for `inherit` and `currentColor`).
      type NodeInfo = { element: Element; tag: string; id: string | null; classes: Set<string> | null; parent: NodeInfo | null };
      const ancestorTags = new Map<string, number>();
      const ancestorClasses = new Map<string, number>();
      const ancestorIds = new Map<string, number>();
      const bump = (map: Map<string, number>, key: string, delta: 1 | -1) => {
        const next = (map.get(key) ?? 0) + delta;
        if (next <= 0) map.delete(key);
        else map.set(key, next);
      };
      const matchesPart = (node: NodeInfo, part: SvgCompoundPart): boolean => {
        if (part.universal) return true;
        if (part.tag && part.tag !== node.tag) return false;
        if (part.id && part.id !== node.id) return false;
        if (part.classes && (!node.classes || !part.classes.every((name) => node.classes!.has(name)))) return false;
        return true;
      };
      const matchesChildChain = (bottom: NodeInfo, chain: readonly SvgCompoundPart[]): NodeInfo | null => {
        let cursor: NodeInfo | null = bottom;
        for (let i = chain.length - 1; i >= 0; i -= 1) {
          if (!cursor || !matchesPart(cursor, chain[i])) return null;
          if (i > 0) cursor = cursor.parent;
        }
        return cursor;
      };
      const matchesComplex = (node: NodeInfo, selector: SvgComplexSelector): boolean => {
        if (!matchesPart(node, selector.subject)) return false;
        const { chains } = selector;
        if (chains.length === 1 && chains[0].length === 1) return true;
        for (const t of selector.reqTags) if (!ancestorTags.has(t)) return false;
        for (const c of selector.reqClasses) if (!ancestorClasses.has(c)) return false;
        for (const i of selector.reqIds) if (!ancestorIds.has(i)) return false;
        if (selector.fastDescendant) return true;
        if (selector.fastChild) return node.parent !== null && matchesPart(node.parent, chains[0][0]);
        const subjectChain = chains[chains.length - 1];
        let top = matchesChildChain(node, subjectChain);
        if (!top) return false;
        for (let ci = chains.length - 2; ci >= 0; ci -= 1) {
          const chain = chains[ci];
          let cursor = top.parent;
          let matchedTop: NodeInfo | null = null;
          while (cursor) {
            matchedTop = matchesChildChain(cursor, chain);
            if (matchedTop) break;
            cursor = cursor.parent;
          }
          if (!matchedTop) return false;
          top = matchedTop;
        }
        return true;
      };
      const hasComplex = complexByKey.size > 0;
      const walk = (element: Element, logicalParent: NodeInfo | null, parentComputed: Record<string, string>) => {
        if (element.localName === "style") return;
        // Skip synthetic scale wrapper groups added by scaleSvgText so `svg > rect` / `g rect` stay true to the file.
        if (element.localName === "g" && element.hasAttribute("data-layerling-scale")) {
          for (const child of Array.from(element.children)) walk(child, logicalParent, parentComputed);
          return;
        }
        const tag = element.localName.toLowerCase();
        const id = element.getAttribute("id");
        const classAttr = element.getAttribute("class");
        let classes: Set<string> | null = null;
        if (classAttr) {
          classes = new Set<string>();
          for (const className of classAttr.split(/\s+/)) if (className) classes.add(className);
          if (classes.size === 0) classes = null;
        }
        const info: NodeInfo = { element, tag, id, classes, parent: logicalParent };

        // Match `<style>` rules (excluding root `<svg>` for legacy parity unless a complex/color rule matches it).
        let winners: Map<string, BucketDecl> | null = null;
        if (rules.length && element !== root) {
          const tagBucket = byTag.get(tag);
          if (tagBucket) {
            winners = new Map();
            applyBucket(winners, tagBucket);
          }
          if (classes) {
            for (const className of classes) {
              const classBucket = byClass.get(className);
              if (classBucket) {
                winners ??= new Map();
                applyBucket(winners, classBucket);
              }
            }
          }
          if (id) {
            const idBucket = byId.get(id);
            if (idBucket) {
              winners ??= new Map();
              applyBucket(winners, idBucket);
            }
          }
        }
        if (rules.length && element === root) {
          // On root `<svg>`, only apply `color` or `:root` / `svg` / class / id rules that matter for inheritance/currentColor.
          const applyRootBucket = (bucket: Map<string, BucketDecl> | undefined) => {
            if (!bucket) return;
            for (const [prop, entry] of bucket) {
              if (prop === "color" || entry.important) {
                winners ??= new Map();
                applyEntry(winners, prop, { ...entry, fromModern: true });
              }
            }
          };
          applyRootBucket(byTag.get("svg"));
          if (classes) for (const className of classes) applyRootBucket(byClass.get(className));
          if (id) applyRootBucket(byId.get(id));
        }
        if (hasComplex) {
          const applyComplexList = (list: ComplexBucket[] | undefined) => {
            if (!list) return;
            for (const bucket of list) {
              if (!matchesComplex(info, bucket.selector)) continue;
              winners ??= new Map();
              applyBucket(winners, bucket.decls);
            }
          };
          if (id) applyComplexList(complexById.get(id));
          if (classes) for (const className of classes) applyComplexList(complexByClass.get(className));
          applyComplexList(complexByTag.get(tag));
          if (complexUniversal.length) applyComplexList(complexUniversal);
        }

        // Parse inline style (only when needed: element has style attr and either rules matched or keywords exist).
        const inlineAttr = element.getAttribute("style");
        const inlineEntries = inlineAttr ? parseInlineStyle(inlineAttr) : null;
        const inlineWinners = inlineEntries ? new Map<string, { value: string; important: boolean }>() : null;
        if (inlineEntries && inlineWinners) {
          for (const entry of inlineEntries) {
            if (!SVG_STYLE_PROPERTIES_MODERN.has(entry.property)) continue;
            const prev = inlineWinners.get(entry.property);
            if (!prev || entry.important || !prev.important) {
              inlineWinners.set(entry.property, { value: entry.value, important: entry.important });
            }
          }
        }

        // Compute effective color first so `currentColor` on fill/stroke resolves against this element's color.
        const computed: Record<string, string> = {};
        for (const prop of SVG_STYLE_PROPERTIES_MODERN) {
          computed[prop] = SVG_NON_INHERITED_PROPERTIES.has(prop) ? SVG_INITIAL_STYLE[prop] : parentComputed[prop];
        }
        const resolvePropCascade = (prop: string) => {
          const attrVal = element.getAttribute(prop)?.trim() || null;
          const cssWin = winners?.get(prop) ?? null;
          const inlWin = inlineWinners?.get(prop) ?? null;
          if (!attrVal && !cssWin && !inlWin) return null;
          let value: string;
          let source: "attr" | "css" | "inline";
          let cssBeatInline = false;
          if (inlWin?.important) {
            value = inlWin.value;
            source = "inline";
          } else if (cssWin?.important) {
            value = cssWin.value;
            source = "css";
            if (inlWin) cssBeatInline = true;
          } else if (inlWin) {
            value = inlWin.value;
            source = "inline";
          } else if (cssWin) {
            value = cssWin.value;
            source = "css";
          } else {
            value = attrVal!;
            source = "attr";
          }
          return { value, source, cssWin, cssBeatInline };
        };

        const colorState = resolvePropCascade("color");
        if (colorState) {
          const lower = colorState.value.toLowerCase();
          computed.color = lower === "inherit" ? parentComputed.color : colorState.value;
        }

        const inlineOverrides = new Map<string, string | null>();
        const orderedProps: Array<[string, BucketDecl]> = winners
          ? (winners.size > 1 ? Array.from(winners.entries()).sort((a, b) => a[1].firstDeclOrder - b[1].firstDeclOrder) : Array.from(winners.entries()))
          : [];
        const touchedProps = new Set<string>();
        for (const [prop] of orderedProps) touchedProps.add(prop);
        if (hasCssKeyword) {
          for (const prop of SVG_STYLE_PROPERTIES) {
            if (element.hasAttribute(prop) || inlineWinners?.has(prop)) touchedProps.add(prop);
          }
        }

        for (const prop of touchedProps) {
          if (prop === "color") continue;
          const cascade = resolvePropCascade(prop);
          if (!cascade) continue;
          let resolved = cascade.value;
          let keywordResolved = false;
          if (resolved.toLowerCase() === "inherit") {
            resolved = parentComputed[prop];
            keywordResolved = true;
          }
          if ((prop === "fill" || prop === "stroke") && resolved.toLowerCase() === "currentcolor") {
            resolved = computed.color;
            keywordResolved = true;
          }
          if (prop === "stroke-width") {
            const units = svgPhysicalLengthToUserUnits(resolved);
            if (units !== null) {
              resolved = units;
              keywordResolved = true;
            }
          }
          computed[prop] = resolved;

          if (cascade.source === "css") {
            if (cascade.cssWin?.fromModern || cascade.cssBeatInline || keywordResolved) resolvedCompoundCss = true;
            if (cascade.cssBeatInline) {
              // Remove overridden normal inline declaration so SVGLoader reads the winning !important rule.
              inlineOverrides.set(prop, null);
            }
            if (element.getAttribute(prop) !== resolved) {
              element.setAttribute(prop, resolved);
              changed = true;
            }
          } else if (cascade.source === "inline") {
            if (keywordResolved) {
              resolvedCompoundCss = true;
              inlineOverrides.set(prop, resolved);
            }
            // Still mirror plain `<style>` presentation attribute when legacy would have written it? No: inline wins.
          } else if (keywordResolved) {
            resolvedCompoundCss = true;
            if (element.getAttribute(prop) !== resolved) {
              element.setAttribute(prop, resolved);
              changed = true;
            }
          }
        }

        if (inlineOverrides.size && inlineEntries) {
          const rewritten: InlineStyleEntry[] = [];
          for (const entry of inlineEntries) {
            if (!inlineOverrides.has(entry.property)) {
              rewritten.push(entry);
              continue;
            }
            const nextVal = inlineOverrides.get(entry.property);
            if (nextVal !== null && nextVal !== undefined) {
              rewritten.push({ ...entry, value: nextVal });
            }
          }
          const nextStyle = serializeInlineStyle(rewritten);
          if (nextStyle) element.setAttribute("style", nextStyle);
          else element.removeAttribute("style");
          changed = true;
        }

        if (element.children.length) {
          bump(ancestorTags, tag, 1);
          if (id) bump(ancestorIds, id, 1);
          if (classes) for (const className of classes) bump(ancestorClasses, className, 1);
          for (const child of Array.from(element.children)) walk(child, info, computed);
          bump(ancestorTags, tag, -1);
          if (id) bump(ancestorIds, id, -1);
          if (classes) for (const className of classes) bump(ancestorClasses, className, -1);
        }
      };
      walk(root, null, SVG_INITIAL_STYLE);
    }
  }

  if (hasRect) {
    const dpi = options.legacyMarkup ? 90 : 96;
    for (const rect of Array.from(root.getElementsByTagName("*")).filter((element) => element.localName === "rect")) {
      const width = svgLength(rect.getAttribute("width"), dpi);
      const height = svgLength(rect.getAttribute("height"), dpi);
      if (width === null || height === null) continue;
      if (width <= 0 || height <= 0) {
        rect.parentNode?.removeChild(rect);
        changed = true;
        continue;
      }
      const rxRaw = rect.getAttribute("rx");
      const ryRaw = rect.getAttribute("ry");
      if (rxRaw === null && ryRaw === null) continue;
      const rxGiven = svgLength(rxRaw, dpi);
      const ryGiven = svgLength(ryRaw, dpi);
      // A radius that is no plain length (a percentage) is left to SVGLoader, as before.
      if ((rxRaw !== null && rxGiven === null) || (ryRaw !== null && ryGiven === null)) continue;
      const rxOwn = rxGiven !== null && rxGiven >= 0 ? rxGiven : null;
      const ryOwn = ryGiven !== null && ryGiven >= 0 ? ryGiven : null;
      const rx = Math.min(width / 2, rxOwn ?? ryOwn ?? 0);
      const ry = Math.min(height / 2, ryOwn ?? rxOwn ?? 0);
      if (rxGiven === rx && ryGiven === ry) continue;
      rect.setAttribute("rx", String(rx));
      rect.setAttribute("ry", String(ry));
      changed = true;
    }
  }

  // A polygon or polyline without a single pair of numbers: SVGLoader reads `points` and the path it made without
  // checking either, and threw a TypeError over the whole file, even for one in a hidden group or a clip path
  // (Antigravity round 39). It draws nothing, so it goes.
  if (hasPoly) {
    for (const poly of Array.from(root.getElementsByTagName("*")).filter((element) => element.localName === "polygon" || element.localName === "polyline")) {
      if (SVG_POINT_PAIR.test(poly.getAttribute("points") ?? "")) continue;
      poly.parentNode?.removeChild(poly);
      changed = true;
    }
  }

  // An arc under a transform that skews it: SVGLoader turns the ellipse with it, but takes an arc that runs backwards
  // (its end angle below its start, as a sweep-flag 0 arc can) for a whole ellipse and leaves its angles as they
  // were, so the arc came out in the wrong place and the outline crossed itself (Antigravity round 39). Such an arc
  // is given to it as Bézier curves, which it transforms point by point. Arcs under any other transform stay arcs.
  if (hasSkewableArc) {
    const legacyRotatedArcs = Boolean(options.legacyRotatedArcs);
    for (const path of Array.from(root.getElementsByTagName("*")).filter((element) => element.localName === "path")) {
      const d = path.getAttribute("d");
      if (!d || !/[Aa]/.test(d)) continue;
      const linear = cumulativeSvgTransform(path);
      const skews = svgTransformSkews(linear);
      if (!skews && (legacyRotatedArcs || !svgTransformBreaksRotatedArc(linear))) continue;
      const curved = svgPathArcsAsCurves(d, !skews);
      if (curved === null || curved === d) continue;
      path.setAttribute("d", curved);
      changed = true;
      if (!skews) convertedRotatedArc = true;
    }
  }
  return { source: changed ? new XMLSerializer().serializeToString(document) : source, convertedRotatedArc, resolvedCompoundCss };
}

/** Whether `points` holds a pair of numbers as SVGLoader reads them: a digit, one comma or blank, the next number. Told without a capture it stays linear. */
const SVG_POINT_PAIR = /\d[,\s][+-]?\.?\d/;

/** The linear part [a, b, c, d] of an SVG transform list (x' = a·x + c·y, y' = b·x + d·y); translations do not matter here. */
type SvgLinear = [number, number, number, number];
const SVG_IDENTITY: SvgLinear = [1, 0, 0, 1];

function multiplySvgLinear(m: SvgLinear, n: SvgLinear): SvgLinear {
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3]];
}

function svgTransformLinear(value: string | null): SvgLinear {
  let out = SVG_IDENTITY;
  if (!value) return out;
  for (const match of value.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const args = (match[2].match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? []).map(Number);
    const radians = (args[0] ?? 0) * Math.PI / 180;
    let m: SvgLinear = SVG_IDENTITY;
    switch (match[1]) {
      case "matrix": if (args.length >= 4) m = [args[0], args[1], args[2], args[3]]; break;
      case "scale": m = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1]; break;
      case "rotate": m = [Math.cos(radians), Math.sin(radians), -Math.sin(radians), Math.cos(radians)]; break;
      case "skewX": m = [1, 0, Math.tan(radians), 1]; break;
      case "skewY": m = [1, Math.tan(radians), 0, 1]; break;
      default: break;
    }
    out = multiplySvgLinear(out, m);
  }
  return out;
}

/** The linear part of the transforms from the drawing down to `element`, its own last. */
function cumulativeSvgTransform(element: Element): SvgLinear {
  const chain: Element[] = [];
  for (let current: Element | null = element; current; current = current.parentElement) chain.unshift(current);
  return chain.reduce((m, node) => multiplySvgLinear(m, svgTransformLinear(node.getAttribute("transform"))), SVG_IDENTITY);
}

/** Whether SVGLoader takes this transform for a skewing one (its isTransformSkewed), only then reading arcs wrongly. */
function svgTransformSkews([a, b, c, d]: SvgLinear) {
  const basisDot = a * c + b * d;
  if (basisDot === 0) return false;
  return Math.abs(basisDot / (Math.hypot(a, b) * Math.hypot(c, d))) > Number.EPSILON;
}

/** Whether SVGLoader's transfEllipseNoSkew mis-transforms arcs whose x-axis rotation is non-zero (flip or non-uniform scale). */
function svgTransformBreaksRotatedArc([a, b, c, d]: SvgLinear) {
  if (a * d - b * c < 0) return true;
  const sx = Math.hypot(a, b);
  const sy = Math.hypot(c, d);
  return Math.abs(sx - sy) > 1e-6 * Math.max(sx, sy, 1);
}

const SVG_PATH_PARAMETERS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/**
 * The path data with every elliptical arc written as cubic Bézier curves (SVG implementation notes F.6, at most a
 * quarter turn each), the rest as it was, one command each. A smooth curve right after an arc keeps the current point
 * as its first control point, as it had after the arc. Null when the data cannot be read (SVGLoader then has it as it is).
 */
export function svgPathArcsAsCurves(d: string, onlyRotatedArcs = false): string | null {
  let at = 0;
  const skip = () => { while (at < d.length && /[\s,]/.test(d[at])) at += 1; };
  const numberPattern = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
  const numberAt = () => {
    skip();
    numberPattern.lastIndex = at;
    const match = numberPattern.exec(d);
    if (!match) return null;
    at = numberPattern.lastIndex;
    return Number(match[0]);
  };
  const flagAt = () => {
    skip();
    if (d[at] !== "0" && d[at] !== "1") return null;
    at += 1;
    return d[at - 1] === "1";
  };
  const out: string[] = [];
  let x = 0, y = 0, startX = 0, startY = 0;
  let command = "";
  let afterArc = false;
  let convertedAny = false;
  for (;;) {
    skip();
    if (at >= d.length) break;
    if (/[A-Za-z]/.test(d[at])) {
      command = d[at];
      at += 1;
    } else if (!command || command === "z" || command === "Z") return null;
    const lower = command.toLowerCase();
    const count = SVG_PATH_PARAMETERS[lower];
    if (count === undefined) return null;
    const relative = command !== command.toUpperCase();
    if (lower === "z") {
      out.push(command);
      x = startX;
      y = startY;
      afterArc = false;
      continue;
    }
    if (lower === "a") {
      const rx = numberAt(), ry = numberAt(), turn = numberAt(), large = flagAt(), sweep = flagAt(), ex = numberAt(), ey = numberAt();
      if (rx === null || ry === null || turn === null || large === null || sweep === null || ex === null || ey === null) return null;
      const toX = relative ? x + ex : ex, toY = relative ? y + ey : ey;
      if (onlyRotatedArcs && Math.abs(Math.sin((turn % 180) * Math.PI / 180)) <= 1e-9) {
        out.push(`${command} ${rx} ${ry} ${turn} ${large ? 1 : 0} ${sweep ? 1 : 0} ${ex} ${ey}`);
        x = toX;
        y = toY;
        afterArc = false;
        continue;
      }
      const curves = svgArcCubics(x, y, rx, ry, turn, large, sweep, toX, toY);
      out.push(curves.length ? curves.map((c) => `C ${c.join(" ")}`).join(" ") : `L ${toX} ${toY}`);
      x = toX;
      y = toY;
      afterArc = true;
      convertedAny = true;
      continue;
    }
    const values: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const value = numberAt();
      if (value === null) return null;
      values.push(value);
    }
    let written = command;
    if (afterArc && lower === "s") {
      // After an arc a smooth curve's first control point is the current point: written out, as after a C it would not be.
      written = relative ? "c" : "C";
      values.unshift(relative ? 0 : x, relative ? 0 : y);
    }
    out.push(`${written} ${values.join(" ")}`);
    const endX = lower === "v" ? x : values[values.length - (lower === "h" ? 1 : 2)];
    const endY = lower === "h" ? y : values[values.length - 1];
    x = relative ? x + (lower === "v" ? 0 : endX) : endX;
    y = relative ? y + (lower === "h" ? 0 : endY) : endY;
    if (lower === "m") {
      startX = x;
      startY = y;
      // Further pairs after a move are lines.
      command = relative ? "l" : "L";
    }
    afterArc = false;
  }
  if (onlyRotatedArcs && !convertedAny) return d;
  return out.join(" ");
}

/** An elliptical arc from (x1, y1) to (x2, y2) as cubic Bézier curves [c1x, c1y, c2x, c2y, x, y]; none for a straight piece. */
function svgArcCubics(x1: number, y1: number, rxIn: number, ryIn: number, turnDegrees: number, large: boolean, sweep: boolean, x2: number, y2: number): number[][] {
  if (x1 === x2 && y1 === y2) return [];
  let rx = Math.abs(rxIn), ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) return [];
  const phi = (turnDegrees % 360) * Math.PI / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let coefficient = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) coefficient = -coefficient;
  const cxp = coefficient * rx * y1p / ry, cyp = -coefficient * ry * x1p / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)))));
    return ux * vy - uy * vx < 0 ? -a : a;
  };
  const theta = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  else if (sweep && delta < 0) delta += 2 * Math.PI;
  const pieces = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const point = (t: number) => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
  const tangent = (t: number) => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
  const out: number[][] = [];
  for (let i = 0; i < pieces; i += 1) {
    const t0 = theta + i * step, t1 = t0 + step;
    const [p0x, p0y] = point(t0), [p1x, p1y] = i === pieces - 1 ? [x2, y2] : point(t1);
    const [d0x, d0y] = tangent(t0), [d1x, d1y] = tangent(t1);
    out.push([p0x + k * d0x, p0y + k * d0y, p1x - k * d1x, p1y - k * d1y, p1x, p1y]);
  }
  return out;
}

function numericStyleValue(value: unknown, fallback = 1) {
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function fillAlpha(fill: string | undefined) {
  const normalized = fill?.trim().toLowerCase();
  if (!normalized || normalized === "none" || normalized === "transparent") return normalized ? 0 : 1;

  const shortHexAlpha = normalized.match(/^#[0-9a-f]{3}([0-9a-f])$/i)?.[1];
  if (shortHexAlpha) return Number.parseInt(shortHexAlpha + shortHexAlpha, 16) / 255;
  const longHexAlpha = normalized.match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i)?.[1];
  if (longHexAlpha) return Number.parseInt(longHexAlpha, 16) / 255;

  const functional = normalized.match(/^(?:rgba|hsla)\([^,]+,[^,]+,[^,]+,\s*([^)]+)\)$/i)?.[1]
    ?? normalized.match(/^(?:rgba?|hsla?)\([^/]+\/\s*([^)]+)\)$/i)?.[1];
  if (!functional) return 1;
  const parsed = functional.trim().endsWith("%") ? Number.parseFloat(functional) / 100 : Number.parseFloat(functional);
  return Number.isFinite(parsed) ? parsed : 0;
}

function strokeAlpha(stroke: string | undefined) {
  return stroke ? fillAlpha(stroke) : 0;
}

function elementStyleValue(element: Element, property: string) {
  const style = (element as Element & { style?: CSSStyleDeclaration }).style;
  const fromStyle = style?.getPropertyValue(property);
  if (fromStyle) return fromStyle;
  const camelCase = property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  const direct = style?.[camelCase as keyof CSSStyleDeclaration];
  // An empty inline style says nothing: the presentation attribute (display="none") still counts.
  return typeof direct === "string" && direct ? direct : element.getAttribute(property);
}

/**
 * Elements whose content is never drawn where it stands: a clip path, mask, pattern or marker is only a template
 * for something else. SVGLoader skips only what lies in `<defs>`, and design tools (Figma, SVGO, Canva, Affinity)
 * put clip paths straight under `<svg>` or `<g>`: their rectangle became a solid block (Antigravity, round 35).
 */
const NON_RENDERED_CONTAINERS = new Set(["defs", "clippath", "mask", "pattern", "marker", "symbol", "foreignobject"]);

function elementOrAncestorSuppressesRendering(element: Element | null | undefined) {
  let current = element;
  while (current) {
    if (NON_RENDERED_CONTAINERS.has(current.localName.toLowerCase())) return true;
    const display = elementStyleValue(current, "display")?.trim().toLowerCase();
    if (display === "none" || current.hasAttribute("hidden")) return true;
    const opacity = elementStyleValue(current, "opacity");
    if (opacity !== null && opacity !== undefined && numericStyleValue(opacity) <= MIN_VISIBLE_ALPHA) return true;
    current = current.parentElement;
  }
  return false;
}

function pathStyleAndNode(path: THREE.ShapePath) {
  const userData = (path as THREE.ShapePath & { userData?: { style?: SvgPathStyle; node?: Element } }).userData;
  return { style: userData?.style ?? {}, node: userData?.node };
}

function pathIsVisible(path: THREE.ShapePath) {
  const { style, node } = pathStyleAndNode(path);
  const visibility = style.visibility?.trim().toLowerCase();
  if (visibility === "hidden" || visibility === "collapse") return false;
  if (numericStyleValue(style.opacity) <= MIN_VISIBLE_ALPHA) return false;
  return !elementOrAncestorSuppressesRendering(node);
}

function pathHasVisibleFill(path: THREE.ShapePath) {
  if (!pathIsVisible(path)) return false;
  const { style } = pathStyleAndNode(path);
  if (numericStyleValue(style.fillOpacity) <= MIN_VISIBLE_ALPHA) return false;
  return fillAlpha(style.fill) > MIN_VISIBLE_ALPHA;
}

function pathHasVisibleStroke(path: THREE.ShapePath) {
  if (!pathIsVisible(path)) return false;
  const { style } = pathStyleAndNode(path);
  if (numericStyleValue(style.strokeOpacity) <= MIN_VISIBLE_ALPHA) return false;
  if (numericStyleValue(style.strokeWidth, 0) <= MIN_VISIBLE_ALPHA) return false;
  return strokeAlpha(style.stroke) > MIN_VISIBLE_ALPHA;
}

function subPathIsClosed(path: THREE.Path) {
  const points = path.getPoints(SVG_CURVE_SEGMENTS);
  if (points.length < 3) return false;
  if (path.autoClose) return true;
  const extent = points.reduce((largest, point) => Math.max(largest, Math.abs(point.x), Math.abs(point.y)), 1);
  const tolerance = extent * 1e-9;
  return points[0].distanceToSquared(points[points.length - 1]) <= tolerance * tolerance;
}

/** A curve run the other way; null for a kind the outlines do not use. */
function reversedCurve(curve: THREE.Curve<THREE.Vector2>): THREE.Curve<THREE.Vector2> | null {
  if (curve instanceof THREE.LineCurve) return new THREE.LineCurve(curve.v2, curve.v1);
  if (curve instanceof THREE.QuadraticBezierCurve) return new THREE.QuadraticBezierCurve(curve.v2, curve.v1, curve.v0);
  if (curve instanceof THREE.CubicBezierCurve) return new THREE.CubicBezierCurve(curve.v3, curve.v2, curve.v1, curve.v0);
  if (curve instanceof THREE.EllipseCurve) {
    return new THREE.EllipseCurve(curve.aX, curve.aY, curve.xRadius, curve.yRadius, curve.aEndAngle, curve.aStartAngle, !curve.aClockwise, curve.aRotation);
  }
  return null;
}

/**
 * The closed outlines that open strokes of one path make together (#2045): Affinity wrote a cat as two curves whose
 * ends meet. A chain is only followed where an end meets exactly one other end, so a drawing of crossing lines, where
 * it would be a guess, makes none.
 */
function closedChains(open: readonly THREE.Path[]): THREE.Path[] {
  const strokes = open.filter((path) => path.curves.length > 0).map((path) => ({
    path,
    ends: [path.curves[0].getPoint(0), path.curves[path.curves.length - 1].getPoint(1)] as const,
  }));
  if (strokes.length < 2) return [];
  let extent = 1;
  strokes.forEach(({ ends }) => ends.forEach((end) => { extent = Math.max(extent, Math.abs(end.x), Math.abs(end.y)); }));
  const near = (extent * 1e-6) ** 2;
  // The ends sorted into squares four times as wide as two ends may lie apart: the ends that meet one are then in its
  // square or one beside it, and a path of thousands of single strokes does not hold every end against every other.
  // Ends that are not numbers have no square; the plain search answers for them.
  const square = extent * 4e-6;
  const squareKey = (column: number, row: number) => (column + 1048576) * 2097152 + (row + 1048576);
  const squares = Number.isFinite(extent) ? new Map<number, number[]>() : null;
  if (squares) {
    strokes.forEach(({ ends }, index) => ends.forEach((end, which) => {
      const key = squareKey(Math.floor(end.x / square), Math.floor(end.y / square));
      const list = squares.get(key);
      if (list) list.push(index * 2 + which);
      else squares.set(key, [index * 2 + which]);
    }));
  }
  const partner = (stroke: number, end: 0 | 1) => {
    const own = strokes[stroke].ends[end];
    let found: { stroke: number; end: 0 | 1 } | null = null;
    let count = 0;
    const meet = (index: number, otherEnd: 0 | 1) => {
      if (index === stroke && otherEnd === end) return;
      if (!(strokes[index].ends[otherEnd].distanceToSquared(own) <= near)) return;
      count += 1;
      found = { stroke: index, end: otherEnd };
    };
    if (squares) {
      const column = Math.floor(own.x / square);
      const row = Math.floor(own.y / square);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (const entry of squares.get(squareKey(column + dx, row + dy)) ?? []) meet(entry >> 1, (entry & 1) as 0 | 1);
        }
      }
    } else {
      for (let index = 0; index < strokes.length; index += 1) {
        meet(index, 0);
        meet(index, 1);
      }
    }
    // Only an end that meets exactly one other is followed, so the order they were found in does not matter.
    return count === 1 ? (found as { stroke: number; end: 0 | 1 } | null) : null;
  };
  const used = new Set<number>();
  const chains: THREE.Path[] = [];
  for (let first = 0; first < strokes.length; first += 1) {
    if (used.has(first)) continue;
    const run: Array<{ stroke: number; reversed: boolean }> = [];
    let current: { stroke: number; reversed: boolean } | null = { stroke: first, reversed: false };
    let closed = false;
    while (current) {
      run.push(current);
      used.add(current.stroke);
      const next: { stroke: number; end: 0 | 1 } | null = partner(current.stroke, current.reversed ? 0 : 1);
      if (next && next.stroke === first && next.end === 0) {
        closed = run.length > 1;
        break;
      }
      current = next && !used.has(next.stroke) ? { stroke: next.stroke, reversed: next.end === 1 } : null;
    }
    if (!closed) continue;
    const joined = new THREE.Path();
    const curves = run.flatMap(({ stroke, reversed }) => {
      const own = strokes[stroke].path.curves as THREE.Curve<THREE.Vector2>[];
      return reversed ? [...own].reverse().map(reversedCurve) : own;
    });
    if (curves.some((curve) => !curve)) continue;
    joined.curves.push(...(curves as THREE.Curve<THREE.Vector2>[]));
    joined.autoClose = true;
    chains.push(joined);
  }
  return chains;
}

function extrusionProfileFromPath(path: THREE.ShapePath) {
  if (pathHasVisibleFill(path)) return path;
  if (!pathHasVisibleStroke(path)) return null;
  const closedSubPaths = [...path.subPaths.filter(subPathIsClosed), ...closedChains(path.subPaths.filter((subPath) => !subPathIsClosed(subPath)))];
  if (!closedSubPaths.length) return null;

  const profile = new THREE.ShapePath();
  profile.color.copy(path.color);
  profile.subPaths.push(...closedSubPaths);
  const userData = (path as THREE.ShapePath & { userData?: { style?: SvgPathStyle; node?: Element } }).userData;
  // A closed-stroke path has fill="none", so fill-rule was never visually relevant in the drawing; ShapePath.toShapes
  // defaults to "nonzero" and would drop a same-winding inner hole unless we default stroke profiles to "evenodd"
  // (matching pre-r185 SVGLoader.createShapes and separate closed-stroke elements).
  (profile as THREE.ShapePath & { userData?: { style?: SvgPathStyle; node?: Element } }).userData = {
    ...userData,
    style: { ...userData?.style, fillRule: userData?.style?.fillRule ?? "evenodd" },
  };
  return profile;
}

function cleanRingPoints(points: THREE.Vector2[]) {
  const finite = points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  // Points closer than a billionth of the drawing's size are the same point. Inkscape closes an
  // outline of arcs 0.0000002 mm short of its start; with a fixed 1e-20 that sliver stayed, and the
  // crossing test took every point for lying on it - a hole inside became a body of its own (#197).
  const extent = finite.reduce((largest, point) => Math.max(largest, Math.abs(point.x), Math.abs(point.y)), 1);
  const same = (extent * 1e-9) ** 2;
  const cleaned: THREE.Vector2[] = [];
  for (const point of finite) {
    if (!cleaned.length || cleaned[cleaned.length - 1].distanceToSquared(point) > same) cleaned.push(point.clone());
  }
  if (cleaned.length > 1 && cleaned[0].distanceToSquared(cleaned[cleaned.length - 1]) <= same) cleaned.pop();
  // An outline written with rounded numbers rarely ends exactly where it began: Affinity's relative
  // steps leave the last point 0.001 beside the first. The closing edge between them is a sliver the
  // extrusion cannot triangulate, which dropped the whole letter without a word (#258, the T of a
  // traced logo). A last point within a hundred-thousandth of the drawing's size of the first is the
  // first.
  const closeEnough = (extent * 1e-5) ** 2;
  if (cleaned.length > 3 && cleaned[0].distanceToSquared(cleaned[cleaned.length - 1]) <= closeEnough) cleaned.pop();
  return withoutStraightPoints(cleaned, extent * 1e-7);
}

/**
 * A point that lies on the straight line between its two neighbours - font outlines, LightBurn and
 * Inkscape text have many - adds nothing to the outline but makes the extrusion put a triangle of no
 * area there, and a letter with such a triangle was left out of the import as no solid (#304, the
 * letters of a LightBurn text). A spike that runs out and back along the same line goes with it.
 * `tolerance` is how far from the line a point may lie and still count as on it.
 */
function withoutStraightPoints(points: THREE.Vector2[], tolerance: number) {
  let result = points;
  for (let pass = 0; pass < 8; pass += 1) {
    const kept: THREE.Vector2[] = [];
    for (let index = 0; index < result.length; index += 1) {
      const point = result[index];
      const before = kept.length ? kept[kept.length - 1] : result[result.length - 1];
      const after = result[(index + 1) % result.length];
      const line = after.clone().sub(before);
      const length = line.length();
      const offset = length > 0 ? Math.abs(line.cross(point.clone().sub(before))) / length : point.distanceTo(before);
      // Never below a triangle: what is left after dropping this point is what is kept so far and what is still to come.
      if (kept.length + (result.length - index - 1) >= 3 && offset <= tolerance) continue;
      kept.push(point);
    }
    if (kept.length === result.length || kept.length < 3) return kept.length < 3 ? result : kept;
    result = kept;
  }
  return result;
}

/**
 * The first triangle three.js (earcut) cuts off a ring, without cutting off the rest: the same start, the same direction
 * and the same test for each corner, number for number. Null when no corner passes that test as the ring stands; earcut
 * then goes on by other means. An outline of 5,000 points that crosses itself kept the page busy for a minute with
 * triangles nobody reads.
 */
function firstTriangleOf(points: readonly THREE.Vector2[], count: number): [number, number, number] | null {
  let turn = 0;
  for (let index = 0, before = count - 1; index < count; before = index, index += 1) {
    turn += (points[before].x - points[index].x) * (points[index].y + points[before].y);
  }
  // The corners in the order they are walked, from the last one of the list on.
  let ring = Array.from({ length: count }, (_, step) => (turn > 0 ? (count - 1 + step) % count : (count - step) % count));
  if (count > 1 && points[ring[0]].equals(points[ring[1]])) ring = ring.slice(1);
  const corners = ring.length;
  if (corners < 3) return null;
  for (let step = 0; step < corners; step += 1) {
    const a = ring[(step + corners - 1) % corners], b = ring[step], c = ring[(step + 1) % corners];
    const ax = points[a].x, ay = points[a].y, bx = points[b].x, by = points[b].y, cx = points[c].x, cy = points[c].y;
    if ((by - ay) * (cx - bx) - (bx - ax) * (cy - by) >= 0) continue;
    const minX = Math.min(ax, bx, cx), minY = Math.min(ay, by, cy), maxX = Math.max(ax, bx, cx), maxY = Math.max(ay, by, cy);
    let free = true;
    for (let other = step + 2; free && other < step + corners - 1; other += 1) {
      const { x, y } = points[ring[other % corners]];
      if (!(x >= minX && x <= maxX && y >= minY && y <= maxY) || (x === ax && y === ay)) continue;
      const within = (cx - x) * (ay - y) >= (ax - x) * (cy - y) && (ax - x) * (by - y) >= (bx - x) * (ay - y) && (bx - x) * (cy - y) >= (cx - x) * (by - y);
      if (!within) continue;
      const before = points[ring[(other - 1) % corners]], after = points[ring[(other + 1) % corners]];
      free = !((y - before.y) * (after.x - x) - (x - before.x) * (after.y - y) >= 0);
    }
    if (free) return [a, b, c];
  }
  return null;
}

export function ringSamplePoint(points: THREE.Vector2[]) {
  // The triangulation takes a last point that repeats the first out of the ring itself; so does this.
  const closed = points.length > 2 && points[points.length - 1].equals(points[0]);
  const first = firstTriangleOf(points, closed ? points.length - 1 : points.length);
  if (first && closed) points.pop();
  const triangle = first ?? THREE.ShapeUtils.triangulateShape(points, [])[0];
  if (!triangle) return points[0].clone();
  return points[triangle[0]].clone().add(points[triangle[1]]).add(points[triangle[2]]).multiplyScalar(1 / 3);
}

function pointOnSegment(point: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2, tolerance: number) {
  // Plain numbers, in the order the vectors worked them out: no vector is made per edge.
  const abX = b.x - a.x;
  const abY = b.y - a.y;
  const apX = point.x - a.x;
  const apY = point.y - a.y;
  const lengthSq = abX * abX + abY * abY;
  // A segment of no length holds only its own point - not every point along the line through it.
  if (lengthSq <= tolerance * tolerance) return Math.sqrt(apX * apX + apY * apY) <= tolerance;
  const cross = Math.abs(abX * apY - abY * apX);
  if (cross > tolerance * Math.max(1, Math.sqrt(lengthSq))) return false;
  const dot = apX * abX + apY * abY;
  return dot >= -tolerance && dot <= lengthSq + tolerance;
}

/** What the nesting test reads of a ring once instead of for every pair: its box, its size, and its shortest and longest edge. */
type RingBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  extent: number;
  shortest: number;
  longestX: number;
  longestY: number;
};

function ringBoxOf(points: THREE.Vector2[]): RingBox {
  const box: RingBox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, extent: 1, shortest: Infinity, longestX: 0, longestY: 0 };
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    const next = points[(index + 1) % points.length];
    if (point.x < box.minX) box.minX = point.x;
    if (point.x > box.maxX) box.maxX = point.x;
    if (point.y < box.minY) box.minY = point.y;
    if (point.y > box.maxY) box.maxY = point.y;
    box.extent = Math.max(box.extent, Math.abs(point.x), Math.abs(point.y));
    const dx = Math.abs(next.x - point.x);
    const dy = Math.abs(next.y - point.y);
    box.shortest = Math.min(box.shortest, Math.sqrt(dx * dx + dy * dy));
    box.longestX = Math.max(box.longestX, dx);
    box.longestY = Math.max(box.longestY, dy);
  }
  return box;
}

/**
 * How far outside a ring's box a point can lie and still count as on one of its edges (pointOnSegment): the tolerance
 * itself, but for an edge shorter than 1 up to the tolerance divided by its length, which stays below 1. Two and a half
 * times that, to be on the safe side of the rounding, is what the boxes are widened by before they rule anything out.
 */
function ringReach(box: RingBox, tolerance: number) {
  return 2.5 * Math.max(tolerance, Math.min(1, tolerance / box.shortest));
}

function pointInRing(point: THREE.Vector2, ring: THREE.Vector2[], box: RingBox) {
  let inside = false;
  const tolerance = box.extent * 1e-9;
  // A point well outside the ring's box lies on none of its edges, and a ray from it crosses an even number of them.
  const reach = ringReach(box, tolerance);
  if (point.x < box.minX - reach || point.x > box.maxX + reach || point.y < box.minY - reach || point.y > box.maxY + reach) return false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[j];
    const b = ring[i];
    if (pointOnSegment(point, a, b, tolerance)) return true;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function orientation(a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** The one corner two rings share, or null when they share none or several. */
function sharedCorner(a: THREE.Vector2[], b: THREE.Vector2[], tolerance: number) {
  const near = (one: THREE.Vector2, other: THREE.Vector2) => Math.abs(one.x - other.x) <= tolerance && Math.abs(one.y - other.y) <= tolerance;
  let found: THREE.Vector2 | null = null;
  for (const point of a) {
    if (!b.some((other) => near(point, other)) || (found && near(found, point))) continue;
    if (found) return null;
    found = point;
  }
  return found;
}

/** Whether two rings cross or touch; what they do in the point `except` alone does not count as touching. */
function ringsIntersect(a: THREE.Vector2[], b: THREE.Vector2[], boxA: RingBox, boxB: RingBox, except: THREE.Vector2 | null = null) {
  const scale = Math.max(boxA.extent, boxB.extent);
  const tolerance = scale * 1e-9;
  // Two edges can only cross or touch where their boxes, widened by the reach, meet; the other pairs need no test. That
  // holds as long as the side of an edge a point lies on is certain: the rounding of that product grows with the longest
  // edge times the size of both rings, and where it could come near the tolerance (coordinates in the tens of thousands
  // with edges as long as the drawing) nothing is ruled out and every pair is tested.
  const width = Math.max(boxA.maxX, boxB.maxX) - Math.min(boxA.minX, boxB.minX);
  const height = Math.max(boxA.maxY, boxB.maxY) - Math.min(boxA.minY, boxB.minY);
  const certain = Math.max(boxA.longestX, boxB.longestX) * height + Math.max(boxA.longestY, boxB.longestY) * width <= tolerance * 2e14;
  const reach = certain ? Math.max(ringReach(boxA, tolerance), ringReach(boxB, tolerance)) : Infinity;
  if (boxA.minX - reach > boxB.maxX || boxB.minX - reach > boxA.maxX || boxA.minY - reach > boxB.maxY || boxB.minY - reach > boxA.maxY) return false;
  // The edges of b that come near a at all.
  const nearB: number[] = [];
  for (let bi = 0; bi < b.length; bi += 1) {
    const b0 = b[bi];
    const b1 = b[(bi + 1) % b.length];
    if (Math.min(b0.x, b1.x) - reach > boxA.maxX || boxA.minX - reach > Math.max(b0.x, b1.x)) continue;
    if (Math.min(b0.y, b1.y) - reach > boxA.maxY || boxA.minY - reach > Math.max(b0.y, b1.y)) continue;
    nearB.push(bi);
  }
  if (!nearB.length) return false;
  const excepted = (point: THREE.Vector2) => except !== null && Math.abs(point.x - except.x) <= tolerance && Math.abs(point.y - except.y) <= tolerance;
  for (let ai = 0; ai < a.length; ai += 1) {
    const a0 = a[ai];
    const a1 = a[(ai + 1) % a.length];
    const aMinX = Math.min(a0.x, a1.x) - reach;
    const aMaxX = Math.max(a0.x, a1.x) + reach;
    const aMinY = Math.min(a0.y, a1.y) - reach;
    const aMaxY = Math.max(a0.y, a1.y) + reach;
    if (aMinX > boxB.maxX || boxB.minX > aMaxX || aMinY > boxB.maxY || boxB.minY > aMaxY) continue;
    for (let near = 0; near < nearB.length; near += 1) {
      const bi = nearB[near];
      const b0 = b[bi];
      const b1 = b[(bi + 1) % b.length];
      if (aMinX > Math.max(b0.x, b1.x) || Math.min(b0.x, b1.x) > aMaxX || aMinY > Math.max(b0.y, b1.y) || Math.min(b0.y, b1.y) > aMaxY) continue;
      const o1 = orientation(a0, a1, b0);
      const o2 = orientation(a0, a1, b1);
      const o3 = orientation(b0, b1, a0);
      const o4 = orientation(b0, b1, a1);
      if (((o1 > tolerance && o2 < -tolerance) || (o1 < -tolerance && o2 > tolerance)) &&
          ((o3 > tolerance && o4 < -tolerance) || (o3 < -tolerance && o4 > tolerance))) return true;
      if (Math.abs(o1) <= tolerance && pointOnSegment(b0, a0, a1, tolerance) && !excepted(b0)) return true;
      if (Math.abs(o2) <= tolerance && pointOnSegment(b1, a0, a1, tolerance) && !excepted(b1)) return true;
      if (Math.abs(o3) <= tolerance && pointOnSegment(a0, b0, b1, tolerance) && !excepted(a0)) return true;
      if (Math.abs(o4) <= tolerance && pointOnSegment(a1, b0, b1, tolerance) && !excepted(a1)) return true;
    }
  }
  return false;
}

/** The longest piece of a curve is this fraction of the drawing's size (#420). */
const SVG_CURVE_CHORD_FRACTION = 1 / 200;
const SVG_MAX_CURVE_SEGMENTS = 400;

/**
 * The points of a path, each curve cut into pieces by its length: three.js cuts every curve into the same few
 * pieces, so a large circle had about 32 corners that could be seen. A short curve keeps the old number
 * of pieces, a long one gets as many as it needs to stay round.
 */
function pathPointsByLength(path: THREE.Path, longestPiece: number) {
  const points: THREE.Vector2[] = [];
  for (const curve of path.curves) {
    let pieces = 1;
    if (!(curve instanceof THREE.LineCurve)) {
      // three.js gave an ellipse twice the pieces of other curves; that stays the least it gets.
      const fewest = curve instanceof THREE.EllipseCurve ? SVG_CURVE_SEGMENTS * 2 : SVG_CURVE_SEGMENTS;
      pieces = Math.min(SVG_MAX_CURVE_SEGMENTS, Math.max(fewest, Math.ceil(curve.getLength() / longestPiece)));
    }
    for (const point of curve.getPoints(pieces)) {
      const last = points[points.length - 1];
      if (last && last.equals(point)) continue;
      points.push(point);
    }
  }
  if (path.autoClose && points.length > 1 && !points[0].equals(points[points.length - 1])) points.push(points[0]);
  return points;
}

/**
 * What a self-crossing outline encloses although its lobes, wound opposite ways, cancel out in the signed area (a
 * symmetric bow tie or figure 8). 0 for an outline that encloses nothing, and without the kernel, which alone builds a
 * body from such an outline.
 */
function selfCrossingArea(points: readonly THREE.Vector2[]): number {
  const runtime = loadedManifoldRuntime();
  if (!runtime || points.length < 4 || !points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) return 0;
  let section: InstanceType<typeof runtime.CrossSection> | null = null;
  try {
    section = new runtime.CrossSection([points.map((point): [number, number] => [point.x, point.y])], "EvenOdd");
    return section.isEmpty() ? 0 : section.area();
  } catch (error) {
    noteManifoldFault(error);
    return 0;
  } finally {
    freeManifold(section);
  }
}

/**
 * The outlines three.js leaves out because their signed area is 0 (ShapePath.toShapes), as shapes of their own: among
 * them the ones that cross themselves in the middle. Ones that enclose nothing are sorted out with the rings.
 */
function cancelledOutlines(paths: readonly THREE.ShapePath[]) {
  return paths.flatMap((path) => path.subPaths).flatMap((subPath) => {
    let points: THREE.Vector2[];
    try {
      points = subPath.getPoints();
    } catch {
      // A damaged outline is left out here as ShapePath.toShapes leaves it out.
      return [];
    }
    if (points.length < 4 || THREE.ShapeUtils.area(points) !== 0) return [];
    const shape = new THREE.Shape();
    shape.curves = subPath.curves;
    shape.autoClose = subPath.autoClose;
    return [shape];
  });
}

/** The outlines left out because they cross themselves in the middle and their halves cancel out, and what they enclose. */
export type CrossingOutlines = { count: number; area: number };

/**
 * The outlines as shapes with their holes; none when no outline encloses anything. `crossing`: also those whose halves
 * cancel out; without it they are counted in `leftOut`. `corners`: a ring that shares one corner with the ring round it is
 * a hole of it too, and counted there. Without it such a ring is a solid of its own, as saved designs read their files.
 */
function composeNestedRings(shapes: THREE.Shape[], crossing = false, leftOut: CrossingOutlines = { count: 0, area: 0 }, corners: { count: number } | null = null) {
  const rings: SvgRing[] = [];
  // The size of the drawing, from a rough reading of its outlines.
  let extentOfDrawing = 0;
  for (const shape of shapes) {
    for (const rough of shape.getPoints(SVG_CURVE_SEGMENTS)) extentOfDrawing = Math.max(extentOfDrawing, Math.abs(rough.x), Math.abs(rough.y));
  }
  const longestPiece = Math.max(extentOfDrawing * SVG_CURVE_CHORD_FRACTION, 1e-6);
  for (const shape of shapes) {
    const extracted = { shape: pathPointsByLength(shape, longestPiece), holes: shape.holes.map((hole) => pathPointsByLength(hole, longestPiece)) };
    for (const rawPoints of [extracted.shape, ...extracted.holes]) {
      const points = cleanRingPoints(rawPoints);
      if (points.length < 3) continue;
      const extent = points.reduce((largest, point) => Math.max(largest, Math.abs(point.x), Math.abs(point.y)), 1);
      const areaTolerance = (extent * 1e-9) ** 2;
      let area = Math.abs(THREE.ShapeUtils.area(points));
      if (!Number.isFinite(area) || area <= areaTolerance) {
        area = selfCrossingArea(points);
        if (!(area > areaTolerance)) continue;
        if (!crossing) {
          leftOut.count += 1;
          leftOut.area += area;
          continue;
        }
      }
      rings.push({ points, area, parent: null, depth: 0 });
    }
  }

  if (!rings.length) return [];
  rings.sort((a, b) => b.area - a.area);

  const boxes: RingBox[] = [];
  for (let index = 0; index < rings.length; index += 1) {
    const ring = rings[index];
    const sample = ringSamplePoint(ring.points);
    // Read after the sample is taken: the triangulation drops a last point that repeats the first.
    const box = ringBoxOf(ring.points);
    boxes.push(box);
    // The rings are sorted by area, so the candidates come smallest first and the first that holds the ring is its
    // parent: none after it is smaller.
    for (let candidate = index - 1; candidate >= 0; candidate -= 1) {
      const possibleParent = rings[candidate];
      if (possibleParent.area <= ring.area || !pointInRing(sample, possibleParent.points, boxes[candidate])) continue;
      if (ringsIntersect(ring.points, possibleParent.points, box, boxes[candidate])) {
        const corner = corners && sharedCorner(ring.points, possibleParent.points, Math.max(box.extent, boxes[candidate].extent) * 1e-9);
        if (!corner || ringsIntersect(ring.points, possibleParent.points, box, boxes[candidate], corner)) continue;
        corners.count += 1;
      }
      ring.parent = candidate;
      break;
    }
    ring.depth = ring.parent === null ? 0 : rings[ring.parent].depth + 1;
  }

  const composed: THREE.Shape[] = [];
  const shapeByRing = new Map<number, THREE.Shape>();
  for (let index = 0; index < rings.length; index += 1) {
    const ring = rings[index];
    if (ring.depth % 2 !== 0) continue;
    const shape = new THREE.Shape(ring.points);
    shape.autoClose = true;
    composed.push(shape);
    shapeByRing.set(index, shape);
  }
  for (let index = 0; index < rings.length; index += 1) {
    const ring = rings[index];
    if (ring.depth % 2 === 0 || ring.parent === null) continue;
    let solidParent: number | null = ring.parent;
    while (solidParent !== null && rings[solidParent].depth % 2 !== 0) solidParent = rings[solidParent].parent;
    const shape = solidParent === null ? undefined : shapeByRing.get(solidParent);
    if (!shape) continue;
    const hole = new THREE.Path(ring.points);
    hole.autoClose = true;
    shape.holes.push(hole);
  }
  return composed;
}

export function analyzeTriangleSoup(positions: readonly number[]): TriangleSoupAnalysis {
  if (positions.length < 9 || positions.length % 9 !== 0) {
    throw new Error("Mesh does not contain complete triangles");
  }
  if (positions.some((value) => !Number.isFinite(value))) throw new Error("Mesh contains non-finite coordinates");

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < positions.length; index += 3) {
    minX = Math.min(minX, positions[index]);
    minY = Math.min(minY, positions[index + 1]);
    minZ = Math.min(minZ, positions[index + 2]);
    maxX = Math.max(maxX, positions[index]);
    maxY = Math.max(maxY, positions[index + 1]);
    maxZ = Math.max(maxZ, positions[index + 2]);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  const depth = maxZ - minZ;
  const largestDimension = Math.max(width, height, depth);
  const quantization = Math.max(largestDimension * 1e-7, 1e-9);
  const areaTolerance = quantization * quantization;
  const volumeTolerance = Math.max(width * height * depth * 1e-9, quantization ** 3);

  // Corners on the same point of the grid share a number, counted up as they first come; no text is made per corner or edge.
  const { ids, count: vertexCount } = weldFlatOnGrid(positions, quantization);
  const parent = new Int32Array(vertexCount);
  for (let id = 0; id < vertexCount; id += 1) parent[id] = id;
  const find = (value: number): number => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== value) {
      const next = parent[value];
      parent[value] = root;
      value = next;
    }
    return root;
  };
  const union = (a: number, b: number) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };

  const triangleCount = positions.length / 9;
  const edges = new EdgeTable(triangleCount * 3);
  const edgeUses = new Int32Array(edges.capacity);
  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  // An edge is open while one triangle has it, neither with two, and shared by too many from the third on.
  const useEdge = (a: number, b: number) => {
    const uses = (edgeUses[edges.slot(a, b)] += 1);
    if (uses === 1) boundaryEdges += 1;
    else if (uses === 2) boundaryEdges -= 1;
    else if (uses === 3) nonManifoldEdges += 1;
  };
  const signedVolumes = new Float64Array(triangleCount);
  let surfaceArea = 0;
  let degenerateTriangles = 0;

  for (let index = 0, triangle = 0; index < positions.length; index += 9, triangle += 1) {
    const ax = positions[index];
    const ay = positions[index + 1];
    const az = positions[index + 2];
    const bx = positions[index + 3];
    const by = positions[index + 4];
    const bz = positions[index + 5];
    const cx = positions[index + 6];
    const cy = positions[index + 7];
    const cz = positions[index + 8];
    const a = ids[triangle * 3];
    const b = ids[triangle * 3 + 1];
    const c = ids[triangle * 3 + 2];
    union(a, b);
    union(b, c);

    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    const crossX = aby * acz - abz * acy;
    const crossY = abz * acx - abx * acz;
    const crossZ = abx * acy - aby * acx;
    const area = Math.hypot(crossX, crossY, crossZ) / 2;
    if (a === b || b === c || c === a || area <= areaTolerance) degenerateTriangles += 1;
    surfaceArea += area;

    useEdge(a, b);
    useEdge(b, c);
    useEdge(c, a);
    signedVolumes[triangle] = (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }

  // The volume of each connected part, added up triangle by triangle, and the parts in the order they first come:
  // the sums then round as they always did.
  const partVolumes = new Float64Array(vertexCount);
  const partSeen = new Uint8Array(vertexCount);
  const parts: number[] = [];
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const root = find(ids[triangle * 3]);
    if (!partSeen[root]) {
      partSeen[root] = 1;
      parts.push(root);
    }
    partVolumes[root] += signedVolumes[triangle];
  }
  let volume = 0;
  for (const root of parts) volume += Math.abs(partVolumes[root]);

  return {
    triangleCount,
    vertexCount,
    surfaceArea,
    volume,
    degenerateTriangles,
    boundaryEdges,
    nonManifoldEdges,
    width,
    height,
    depth,
    volumeTolerance,
  };
}

/**
 * What a measured mesh must be to count as a solid: not too large, watertight and with volume. Triangles of no area
 * are refused unless `sliversAllowed`.
 */
function checkClosedSolid(analysis: TriangleSoupAnalysis, label: string, sliversAllowed: boolean) {
  if (analysis.triangleCount > MAX_SVG_TRIANGLES) {
    throw new Error(`${label} is too complex (${analysis.triangleCount} triangles; maximum ${MAX_SVG_TRIANGLES})`);
  }
  if (!sliversAllowed && analysis.degenerateTriangles > 0) {
    throw new Error(`${label} contains ${analysis.degenerateTriangles} zero-area triangle${analysis.degenerateTriangles === 1 ? "" : "s"}`);
  }
  if (analysis.boundaryEdges > 0 || analysis.nonManifoldEdges > 0) {
    throw new Error(`${label} is not a watertight manifold (${analysis.boundaryEdges} open edge${analysis.boundaryEdges === 1 ? "" : "s"}, ${analysis.nonManifoldEdges} non-manifold edge${analysis.nonManifoldEdges === 1 ? "" : "s"})`);
  }
  if (analysis.width <= 0 || analysis.height <= 0 || analysis.depth <= 0 || analysis.surfaceArea <= 0 || analysis.volume <= analysis.volumeTolerance) {
    throw new Error(`${label} does not enclose a non-zero volume`);
  }
  return analysis;
}

export function validateClosedSolidTriangleSoup(positions: readonly number[], label = "SVG") {
  return checkClosedSolid(analyzeTriangleSoup(positions), label, false);
}

/**
 * The check of a body the kernel made: closed, watertight and with volume, as for any import, but a sliver
 * of no area is allowed - where two outlines meet at a single point the kernel's body has one, and it is
 * harmless (#420).
 */
function validateKernelSolid(analysis: TriangleSoupAnalysis) {
  return checkClosedSolid(analysis, "SVG", true);
}

/** The paths that make the body: visibly filled ones, and the closed parts of visibly stroked ones. */
export function svgProfilePaths(paths: readonly THREE.ShapePath[]) {
  return paths.map(extrusionProfileFromPath).filter((path): path is THREE.ShapePath => Boolean(path));
}

export type SvgSketchSubPath = { subPath: THREE.Path; closed: boolean };
/** A chain of open strokes joined where their ends meet, with the strokes it is made of. */
type JoinedStrokes = SvgSketchSubPath & { strokes: readonly THREE.Path[] };

/**
 * Joins open strokes whose ends meet uniquely within tolerance into connected chains (open or closed).
 * Used by sketch SVG import so a path split into several open pieces (e.g. from Affinity or multiple
 * touching `<line>`/`<path>` elements) comes in as one connected chain.
 */
function joinedOpenSubPaths(open: readonly THREE.Path[]): JoinedStrokes[] {
  const strokes = open.filter((path) => path.curves.length > 0).map((path) => ({
    path,
    ends: [path.curves[0].getPoint(0), path.curves[path.curves.length - 1].getPoint(1)] as const,
  }));
  if (strokes.length === 0) return [];
  if (strokes.length === 1) return [{ subPath: strokes[0].path, closed: false, strokes: [strokes[0].path] }];

  let extent = 1;
  strokes.forEach(({ ends }) => ends.forEach((end) => { extent = Math.max(extent, Math.abs(end.x), Math.abs(end.y)); }));
  const tolerance = Math.max(0.01, extent * 1e-6);
  const near = tolerance * tolerance;
  const square = tolerance * 4;
  const squareKey = (column: number, row: number) => (column + 1048576) * 2097152 + (row + 1048576);
  const squares = Number.isFinite(extent) ? new Map<number, number[]>() : null;
  if (squares) {
    strokes.forEach(({ ends }, index) => ends.forEach((end, which) => {
      const key = squareKey(Math.floor(end.x / square), Math.floor(end.y / square));
      const list = squares.get(key);
      if (list) list.push(index * 2 + which);
      else squares.set(key, [index * 2 + which]);
    }));
  }
  const partner = (stroke: number, end: 0 | 1) => {
    const own = strokes[stroke].ends[end];
    let found: { stroke: number; end: 0 | 1 } | null = null;
    let count = 0;
    const meet = (index: number, otherEnd: 0 | 1) => {
      if (index === stroke && otherEnd === end) return;
      if (!(strokes[index].ends[otherEnd].distanceToSquared(own) <= near)) return;
      count += 1;
      found = { stroke: index, end: otherEnd };
    };
    if (squares) {
      const column = Math.floor(own.x / square);
      const row = Math.floor(own.y / square);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (const entry of squares.get(squareKey(column + dx, row + dy)) ?? []) meet(entry >> 1, (entry & 1) as 0 | 1);
        }
      }
    } else {
      for (let index = 0; index < strokes.length; index += 1) {
        meet(index, 0);
        meet(index, 1);
      }
    }
    return count === 1 ? (found as { stroke: number; end: 0 | 1 } | null) : null;
  };

  const used = new Set<number>();
  const result: JoinedStrokes[] = [];
  const buildChain = (run: Array<{ stroke: number; reversed: boolean }>, closed: boolean): JoinedStrokes[] => {
    const curves = run.flatMap(({ stroke, reversed }) => {
      const own = strokes[stroke].path.curves as THREE.Curve<THREE.Vector2>[];
      return reversed ? [...own].reverse().map(reversedCurve) : own;
    });
    if (curves.some((curve) => !curve)) {
      return run.map(({ stroke }) => ({ subPath: strokes[stroke].path, closed: false, strokes: [strokes[stroke].path] }));
    }
    const joined = new THREE.Path();
    joined.curves.push(...(curves as THREE.Curve<THREE.Vector2>[]));
    joined.autoClose = closed;
    return [{ subPath: joined, closed, strokes: run.map(({ stroke }) => strokes[stroke].path) }];
  };

  // First follow open chains starting from any free end (no unique partner on that end).
  for (let first = 0; first < strokes.length; first += 1) {
    if (used.has(first)) continue;
    const p0 = partner(first, 0);
    const p1 = partner(first, 1);
    if (p0 && p1) continue;
    const startReversed = Boolean(p0 && !p1);
    const run: Array<{ stroke: number; reversed: boolean }> = [];
    let current: { stroke: number; reversed: boolean } | null = { stroke: first, reversed: startReversed };
    while (current) {
      run.push(current);
      used.add(current.stroke);
      const next = partner(current.stroke, current.reversed ? 0 : 1);
      current = next && !used.has(next.stroke) ? { stroke: next.stroke, reversed: next.end === 1 } : null;
    }
    result.push(...buildChain(run, false));
  }

  // Remaining unused strokes form closed loops (or cycles).
  for (let first = 0; first < strokes.length; first += 1) {
    if (used.has(first)) continue;
    const run: Array<{ stroke: number; reversed: boolean }> = [];
    let current: { stroke: number; reversed: boolean } | null = { stroke: first, reversed: false };
    let closed = false;
    while (current) {
      run.push(current);
      used.add(current.stroke);
      const next = partner(current.stroke, current.reversed ? 0 : 1);
      if (next && next.stroke === first && next.end === 0) {
        closed = run.length > 1;
        break;
      }
      current = next && !used.has(next.stroke) ? { stroke: next.stroke, reversed: next.end === 1 } : null;
    }
    result.push(...buildChain(run, closed));
  }

  return result;
}

/** Whether a sub-path left open has an area to fill: a straight line has none, although it inherits the black fill too. */
function openSubPathHasArea(path: THREE.Path) {
  const points = path.getPoints(SVG_CURVE_SEGMENTS);
  const [start] = points;
  let far = start;
  for (const point of points) if (point.distanceToSquared(start) > far.distanceToSquared(start)) far = point;
  const length = far.distanceTo(start);
  if (!(length > 0)) return false;
  const across = (far.x - start.x) / length;
  const down = (far.y - start.y) / length;
  // A hundredth of a millimetre to the side of the line, the least the sketch import keeps at all.
  return points.some((point) => Math.abs((point.x - start.x) * down - (point.y - start.y) * across) > 0.01);
}

/**
 * The visible sub-paths of a drawing for importing into the sketch editor (Discussion #2650): closed outlines and open
 * strokes, unlike {@link svgProfilePaths} which keeps only closed profiles for 3D extrusion.
 *
 * With `closeFilled`, a sub-path without a closing command whose path is filled is closed from its end to its start, as
 * every browser fills it; a path that says nothing of a fill is filled black. Open pieces that make one closed outline
 * together stay that outline: each closed on its own would leave the middle out. Strokes without a fill stay open.
 */
export function svgSketchPaths(paths: readonly THREE.ShapePath[], options: { closeFilled?: boolean } = {}): SvgSketchSubPath[] {
  const closed: SvgSketchSubPath[] = [];
  const open: THREE.Path[] = [];
  const filled = new Set<THREE.Path>();
  for (const path of paths) {
    const hasFill = pathHasVisibleFill(path);
    if (!hasFill && !pathHasVisibleStroke(path)) continue;
    for (const subPath of path.subPaths) {
      if (!subPath.curves.length) continue;
      if (subPathIsClosed(subPath)) closed.push({ subPath, closed: true });
      else {
        open.push(subPath);
        if (options.closeFilled && hasFill && openSubPathHasArea(subPath)) filled.add(subPath);
      }
    }
  }
  const joined = joinedOpenSubPaths(open);
  if (!filled.size) return [...closed, ...joined];
  const strokes: THREE.Path[] = [];
  for (const chain of joined) {
    if (chain.closed) closed.push(chain);
    else for (const stroke of chain.strokes) {
      if (filled.has(stroke)) closed.push({ subPath: stroke, closed: true });
      else strokes.push(stroke);
    }
  }
  return [...closed, ...joinedOpenSubPaths(strokes)];
}

/** The checked and parsed drawing, as both the mesh and the sketch import read it. */
export function parseSvgForImport(raw: string, options: SvgReadOptions = {}) {
  return parseSvgForImportInternal(raw, options).parsed;
}

function parseSvgForImportInternal(raw: string, options: SvgReadOptions = {}) {
  const source = resolveSvgTextEntities(raw);
  validateSvgSourcePreflight(source);
  const plain = normalizeSvgUseReferences(withSvgNamespace(normalizeSvgDocumentType(source)));
  const readable = options.legacyMarkup ? { source: plain, changed: false } : withReadableSvgMarkup(plain);
  const expanded = expandSvgUseElementsInternal(readable.source, options);
  const resolved = resolveSvgStylesAndRectsInternal(expanded.source, options);
  let parsed: ReturnType<typeof svgLoader.parse>;
  try {
    parsed = svgLoader.parse(resolved.source);
  } catch {
    throw new Error("SVG has no readable visible filled or closed-stroke paths");
  }
  const parsedXml = parsed.xml as unknown as XMLDocument | Element;
  const root = "documentElement" in parsedXml ? parsedXml.documentElement : parsedXml;
  if (root.localName !== "svg" || root.querySelector("parsererror")) {
    throw new Error("SVG is not valid XML");
  }
  return { parsed, usedModernReading: readable.changed || expanded.unwrappedNestedSvg || expanded.resolvedPercent || resolved.convertedRotatedArc || resolved.resolvedCompoundCss };
}

/**
 * Waits for the exact kernel before an SVG is built (#420): the build below then lets the kernel make the
 * bodies, which stay clean solids where outlines touch or overlap. Without a kernel (a test, a page that
 * has none) it returns at once, and the plain build is used.
 */
export async function prepareSvgImport(timeoutMs = 10_000) {
  if (loadedManifoldRuntime() || !manifoldLoaderKnown()) return;
  await new Promise<void>((resolve) => {
    const stop = onManifoldReady(() => {
      stop();
      resolve();
    });
    globalThis.setTimeout(() => {
      stop();
      resolve();
    }, timeoutMs);
    requestManifoldRuntime();
  });
}

/**
 * The shapes as one body, made by the kernel: every outline with its holes becomes a face (even-odd, as a
 * drawing is filled), is extruded, and all of them are joined. Outlines that touch or lie over each other come
 * out as one clean solid, where the caps built from each outline alone can overlap or turn the wrong way and
 * leave a body that no cut can use (#420). Null when the kernel cannot make it; the plain build then goes on.
 */
export const SVG_TOUCH_CLOSING = 0.05;
const SVG_TOUCH_SIMPLIFY = 0.002;
export const SVG_TOUCH_CLOSING_LARGER = [0.1, 0.2, 0.35];
// A part drawn no nearer to the rest than this, and no thinner, is safe as it is drawn: the closing's own measure,
// five hundred times what the later steps weld.
const SVG_PLAIN_CLEARANCE = SVG_TOUCH_CLOSING;

/**
 * Whether outlines keep clear of each other and of themselves: no corner nearer than {@link SVG_PLAIN_CLEARANCE} to an
 * edge of another outline, or to a far part of its own, and no edge shorter than the closing would leave. Outlines
 * that touch, nearly touch or leave a neck thinner than that fail: the later steps weld corners a ten-thousandth
 * apart, and a body with such a neck lost a part of itself there. With `only`, just those rings are tested, against all.
 */
function outlinesKeepApart(rings: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, only: ReadonlySet<number> | null = null) {
  const clearance = SVG_PLAIN_CLEARANCE;
  let edgeCount = 0;
  for (const ring of rings) edgeCount += ring.length;
  if (!edgeCount) return true;
  // Every edge: its ends, its ring, how far along the ring it starts, and its length.
  const ax = new Float64Array(edgeCount), ay = new Float64Array(edgeCount), bx = new Float64Array(edgeCount), by = new Float64Array(edgeCount);
  const along = new Float64Array(edgeCount), length = new Float64Array(edgeCount);
  const ringOf = new Int32Array(edgeCount);
  const around = new Float64Array(rings.length);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let ring = 0, edge = 0; ring < rings.length; ring += 1) {
    const points = rings[ring];
    let run = 0;
    for (let index = 0; index < points.length; index += 1, edge += 1) {
      const from = points[index], to = points[(index + 1) % points.length];
      ax[edge] = from[0];
      ay[edge] = from[1];
      bx[edge] = to[0];
      by[edge] = to[1];
      ringOf[edge] = ring;
      along[edge] = run;
      length[edge] = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (length[edge] < clearance && (!only || only.has(ring))) return false;
      run += length[edge];
      minX = Math.min(minX, from[0]);
      minY = Math.min(minY, from[1]);
      maxX = Math.max(maxX, from[0]);
      maxY = Math.max(maxY, from[1]);
    }
    around[ring] = run;
  }
  if (![minX, minY, maxX, maxY].every(Number.isFinite)) return false;
  // A grid of cells, each with the edges that pass within the clearance of it; coarser while long edges would fill too many.
  let cells = Math.min(256, Math.max(1, Math.ceil(Math.sqrt(edgeCount))));
  let cellWidth = 0, cellHeight = 0, columns = 0, rows = 0;
  const column = (x: number) => Math.min(columns - 1, Math.max(0, Math.floor((x - minX) / cellWidth)));
  const row = (y: number) => Math.min(rows - 1, Math.max(0, Math.floor((y - minY) / cellHeight)));
  let starts: Int32Array;
  for (;;) {
    cellWidth = Math.max((maxX - minX) / cells, clearance);
    cellHeight = Math.max((maxY - minY) / cells, clearance);
    columns = Math.floor((maxX - minX) / cellWidth) + 1;
    rows = Math.floor((maxY - minY) / cellHeight) + 1;
    starts = new Int32Array(columns * rows + 1);
    let entries = 0;
    for (let edge = 0; edge < edgeCount; edge += 1) {
      const c0 = column(Math.min(ax[edge], bx[edge]) - clearance), c1 = column(Math.max(ax[edge], bx[edge]) + clearance);
      const r0 = row(Math.min(ay[edge], by[edge]) - clearance), r1 = row(Math.max(ay[edge], by[edge]) + clearance);
      entries += (c1 - c0 + 1) * (r1 - r0 + 1);
      for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) starts[r * columns + c + 1] += 1;
    }
    if (entries <= 4_000_000 || cells === 1) break;
    cells = Math.max(1, cells >> 2);
  }
  for (let cell = 0; cell < columns * rows; cell += 1) starts[cell + 1] += starts[cell];
  const filled = starts.slice(0, columns * rows);
  const listed = new Int32Array(starts[columns * rows]);
  for (let edge = 0; edge < edgeCount; edge += 1) {
    const c0 = column(Math.min(ax[edge], bx[edge]) - clearance), c1 = column(Math.max(ax[edge], bx[edge]) + clearance);
    const r0 = row(Math.min(ay[edge], by[edge]) - clearance), r1 = row(Math.max(ay[edge], by[edge]) + clearance);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) listed[filled[r * columns + c]++] = edge;
  }
  // Every corner (the start of its edge) against the edges near it.
  for (let corner = 0; corner < edgeCount; corner += 1) {
    const px = ax[corner], py = ay[corner], ring = ringOf[corner];
    const cell = row(py) * columns + column(px);
    for (let at = starts[cell]; at < starts[cell + 1]; at += 1) {
      const edge = listed[at];
      if (only && !only.has(ring) && !only.has(ringOf[edge])) continue;
      const dx = bx[edge] - ax[edge], dy = by[edge] - ay[edge];
      const span = dx * dx + dy * dy;
      const t = span > 0 ? Math.min(1, Math.max(0, ((px - ax[edge]) * dx + (py - ay[edge]) * dy) / span)) : 0;
      if (Math.hypot(px - (ax[edge] + t * dx), py - (ay[edge] + t * dy)) >= clearance) continue;
      if (ringOf[edge] !== ring) return false;
      // Near on its own ring is every corner to its neighbours; only a part that is far along the ring counts.
      const apart = Math.abs(along[corner] - (along[edge] + t * length[edge]));
      if (Math.min(apart, around[ring] - apart) > 3 * clearance) return false;
    }
  }
  return true;
}

function extrudeShapesWithKernel(
  runtime: ManifoldToplevel,
  shapes: readonly THREE.Shape[],
): { positions: number[]; analysis: TriangleSoupAnalysis; skippedShapes: number } | null {
  const made: Array<{ delete(): void }> = [];
  try {
    const sections: InstanceType<typeof runtime.CrossSection>[] = [];
    let skippedShapes = 0;
    for (const shape of shapes) {
      const points = shape.extractPoints(SVG_CURVE_SEGMENTS);
      const rings = [points.shape, ...points.holes]
        .map((ring) => ring.map((point) => [point.x, point.y] as [number, number]))
        .filter((ring) => ring.length >= 3);
      if (!rings.length) {
        skippedShapes += 1;
        continue;
      }
      const section = new runtime.CrossSection(rings, "EvenOdd");
      made.push(section);
      if (section.isEmpty()) {
        skippedShapes += 1;
        continue;
      }
      sections.push(section);
    }
    if (!sections.length) return null;
    // The outlines are joined as flat areas first, then extruded once: two bodies that touch along a line or at a
    // point (the islands of a traced picture meeting its outline) made edges of four triangles when joined as bodies (#584).
    const joined = sections.length === 1 ? sections[0] : runtime.CrossSection.union(sections);
    made.push(joined);
    // Areas that meet in a single corner still pinch there and make an edge of four triangles. Shrinking them a hair and
    // growing them back with rounded corners parts the corner for good.
    const closeBy = (closing: number) => {
      const grown = joined.offset(-closing, "Miter", 2, 0);
      made.push(grown);
      const rounded = grown.offset(closing, "Round", 2, 8);
      made.push(rounded);
      // The rounding leaves points a hair apart; the checks below merge those and see edges of four triangles.
      const closed = rounded.simplify(SVG_TOUCH_SIMPLIFY);
      made.push(closed);
      return closed;
    };
    // The same turn as the plain build (extrude along z, then rotate about x by -90 degrees): (x, y, z) -> (x, z, -y).
    const extrudeArea = (face: InstanceType<typeof runtime.CrossSection>): number[] | null => {
      const merged = runtime.Manifold.extrude(face, SVG_EXTRUSION_DEPTH);
      made.push(merged);
      if (merged.status() !== "NoError" || merged.numTri() < 1) return null;
      const mesh = merged.getMesh();
      const stride = mesh.numProp;
      const result: number[] = [];
      for (let index = 0; index < mesh.triVerts.length; index += 1) {
        const base = mesh.triVerts[index] * stride;
        result.push(mesh.vertProperties[base], mesh.vertProperties[base + 2], -mesh.vertProperties[base + 1]);
      }
      return result;
    };
    // Each candidate is measured once and its measure goes back with it: the checks after this need not read every triangle again.
    const isClean = (measured: TriangleSoupAnalysis) => measured.boundaryEdges === 0 && measured.nonManifoldEdges === 0;
    let plainBuilt: { positions: number[]; analysis: TriangleSoupAnalysis } | null | undefined;
    const plainBody = () => {
      if (plainBuilt === undefined) {
        const plain = extrudeArea(joined);
        plainBuilt = plain ? { positions: plain, analysis: analyzeTriangleSoup(plain) } : null;
      }
      return plainBuilt;
    };
    // The closing takes a part thinner than twice its measure away altogether. Such a part is put back as it is drawn
    // where it keeps clear of the rest; where it does not, it counts as left out, and the import says so.
    let parts: InstanceType<typeof runtime.CrossSection>[] | null = null;
    const withLostParts = (closed: InstanceType<typeof runtime.CrossSection>, built: { positions: number[]; analysis: TriangleSoupAnalysis }) => {
      if (!parts) {
        parts = joined.decompose();
        made.push(...parts);
      }
      if (parts.length < 2) return { ...built, skippedShapes };
      const lost = parts.filter((part) => {
        const kept = part.intersect(closed);
        made.push(kept);
        return kept.isEmpty();
      });
      if (!lost.length) return { ...built, skippedShapes };
      const closedRings = closed.toPolygons();
      const lostRings = lost.flatMap((part) => part.toPolygons());
      const lostIndices = new Set(lostRings.map((_, index) => closedRings.length + index));
      if (outlinesKeepApart([...closedRings, ...lostRings], lostIndices)) {
        const whole = runtime.CrossSection.union([closed, ...lost]);
        made.push(whole);
        const positions = extrudeArea(whole);
        const analysis = positions ? analyzeTriangleSoup(positions) : null;
        if (positions && analysis && isClean(analysis)) return { positions, analysis, skippedShapes };
      }
      return { ...built, skippedShapes: skippedShapes + lost.length };
    };
    const firstClosed = closeBy(SVG_TOUCH_CLOSING);
    const positions = extrudeArea(firstClosed);
    if (!positions) {
      // Nothing is left of a drawing whose every part is thinner than twice the closing. Its joined outlines are then
      // used as they are, if they make a clean body: thin bars that cross come out as one solid, not as bodies that
      // run through each other.
      const thin = plainBody();
      return thin && isClean(thin.analysis) ? { ...thin, skippedShapes } : null;
    }
    const analysis = analyzeTriangleSoup(positions);
    if (isClean(analysis)) return withLostParts(firstClosed, { positions, analysis });
    // A drawing traced from a picture has many corners where outlines meet; a little more closing parts those that the
    // first one left as an edge of four triangles (#584). The picture loses a few hundredths of a millimetre at its thinnest.
    for (const closing of SVG_TOUCH_CLOSING_LARGER) {
      const widerClosed = closeBy(closing);
      const wider = extrudeArea(widerClosed);
      if (!wider) continue;
      const widerAnalysis = analyzeTriangleSoup(wider);
      if (isClean(widerAnalysis)) return withLostParts(widerClosed, { positions: wider, analysis: widerAnalysis });
    }
    // The closing can leave edges of four triangles on an outline with many fine holes (a stencil, #626) that the
    // plain join does not have. Then the joined outlines are used as they are; if they are no cleaner, the result stays as it was.
    const plain = plainBody();
    return plain && isClean(plain.analysis) ? { ...plain, skippedShapes } : { positions, analysis, skippedShapes };
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

function holeRingKey(hole: THREE.Path): string {
  const pts = hole.getPoints(SVG_CURVE_SEGMENTS);
  let n = pts.length;
  if (n > 1 && pts[0].x === pts[n - 1].x && pts[0].y === pts[n - 1].y) n -= 1;
  if (n === 0) return "";
  let minIdx = 0;
  for (let i = 1; i < n; i += 1) {
    if (pts[i].x < pts[minIdx].x || (pts[i].x === pts[minIdx].x && pts[i].y < pts[minIdx].y)) minIdx = i;
  }
  const forward: string[] = [];
  const backward: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const pf = pts[(minIdx + i) % n];
    forward.push(`${pf.x},${pf.y}`);
    const pb = pts[(minIdx - i + n) % n];
    backward.push(`${pb.x},${pb.y}`);
  }
  const fKey = forward.join(";");
  const bKey = backward.join(";");
  return fKey < bKey ? fKey : bKey;
}

/**
 * Resolves exact coincident holes under EvenOdd parity before passing a shape to Three.js ExtrudeGeometry (Earcut).
 * Repeated identical holes otherwise hang Earcut (>20 s on 4x repeats) and fail solid validation; cancelling even
 * multiplicities and deduplicating odd ones matches Manifold's EvenOdd CrossSection (e.g. stacked bodies exported by
 * toSvgTopEdges where the base's cutout coincides with the boss's outer ring). Shapes without duplicate holes are
 * returned unchanged.
 */
function shapeWithEvenOddHoles(shape: THREE.Shape): THREE.Shape | null {
  if (shape.holes.length <= 1) return null;
  const counts = new Map<string, { hole: THREE.Path; count: number }>();
  let hasDuplicates = false;
  for (const hole of shape.holes) {
    const key = holeRingKey(hole);
    const entry = counts.get(key);
    if (entry) {
      entry.count += 1;
      hasDuplicates = true;
    } else {
      counts.set(key, { hole, count: 1 });
    }
  }
  if (!hasDuplicates) return null;
  const resolved = shape.clone();
  resolved.holes = [];
  for (const { hole, count } of counts.values()) {
    if (count % 2 === 1) resolved.holes.push(hole);
  }
  return resolved;
}

/** Whether the parsed SVG XML holds visible `<text>` elements with text content (not inside defs/hidden containers). */
export function svgHasVisibleText(xml: unknown): boolean {
  if (!xml || typeof xml !== "object") return false;
  const root = "documentElement" in xml ? (xml as Document).documentElement : (xml as Element);
  if (!root || typeof root.getElementsByTagName !== "function") return false;
  for (const element of Array.from(root.getElementsByTagName("*"))) {
    if (element.localName.toLowerCase() !== "text") continue;
    if (!(element.textContent ?? "").trim()) continue;
    if (elementOrAncestorSuppressesRendering(element)) continue;
    const visibility = elementStyleValue(element, "visibility")?.trim().toLowerCase();
    if (visibility === "hidden" || visibility === "collapse") continue;
    return true;
  }
  return false;
}

/**
 * `holesInCorners`: also cuts out a hole that shares a corner with its outline; a saved design reads its file without it,
 * and keeps its body. Where no sound body comes of that (without the kernel, say), the drawing is built as before.
 */
export function buildSvgExtrusionFromPaths(paths: readonly THREE.ShapePath[], { holesInCorners = false, xml = null }: { holesInCorners?: boolean; xml?: unknown } = {}) {
  if (!holesInCorners) return extrudeSvgPaths(paths, null, xml);
  const corners = { count: 0 };
  try {
    const built = extrudeSvgPaths(paths, corners, xml);
    if (corners.count === 0 || built.skippedShapes === 0) return built;
  } catch (error) {
    if (corners.count === 0) throw error;
  }
  return extrudeSvgPaths(paths, null, xml);
}

function extrudeSvgPaths(paths: readonly THREE.ShapePath[], corners: { count: number } | null, xml: unknown = null) {
  const profilePaths = svgProfilePaths(paths);
  if (!profilePaths.length) {
    if (paths.some(pathHasVisibleStroke)) {
      throw new Error("SVG contains only open strokes. Close the paths or convert the strokes to filled outlines before importing");
    }
    if (svgHasVisibleText(xml)) {
      throw new Error("SVG contains only text. Convert the text to paths before importing");
    }
    throw new Error("SVG has no readable visible filled or closed-stroke paths");
  }

  // A damaged path that cannot be read is left out and counted with the others below. three.js before r185 threw on
  // one whose numbers run out of range (a radius of 1e400); ShapePath.toShapes gives it back with points at infinity.
  let unreadablePaths = 0;
  const finite = (outline: THREE.Path) => outline.getPoints().every((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  const sourceShapes = profilePaths.flatMap((path) => {
    try {
      const pathShapes = path.toShapes();
      if (!pathShapes.every((shape) => finite(shape) && shape.holes.every(finite))) throw new Error("The path has points out of range");
      return pathShapes;
    } catch {
      unreadablePaths += 1;
      return [];
    }
  });
  let crossingOutlines: CrossingOutlines = { count: 0, area: 0 };
  let shapes = composeNestedRings(sourceShapes, false, crossingOutlines, corners);
  // Only a drawing that would be refused is read once more with the outlines whose halves cancel out (a bow tie). In
  // one that is taken they stay out as before: a saved design reads its SVG again when it opens, and must not change.
  // They are counted, so that the import can say so.
  const cancelled = cancelledOutlines(profilePaths);
  if (shapes.length) {
    for (const shape of cancelled) {
      // As three.js read it: read finer, the halves of a curved one need not cancel out to the last digit.
      const points = cleanRingPoints(shape.getPoints(SVG_CURVE_SEGMENTS));
      const extent = points.reduce((largest, point) => Math.max(largest, Math.abs(point.x), Math.abs(point.y)), 1);
      const area = points.length < 3 ? 0 : selfCrossingArea(points);
      if (!(area > (extent * 1e-9) ** 2)) continue;
      crossingOutlines.count += 1;
      crossingOutlines.area += area;
    }
  } else {
    shapes = composeNestedRings([...sourceShapes, ...cancelled], true, undefined, corners);
    crossingOutlines = { count: 0, area: 0 };
  }
  if (!shapes.length) throw new Error("SVG has no readable filled paths");
  const rawPositions: number[] = [];
  const acceptedAnalyses: TriangleSoupAnalysis[] = [];
  // Shapes that do not build into a solid are left out; the import says how many (#258).
  let skippedShapes = 0;

  const runtime = loadedManifoldRuntime();
  const kernelBuild = runtime ? extrudeShapesWithKernel(runtime, shapes) : null;
  let kernelAnalysis: TriangleSoupAnalysis | null = null;
  if (kernelBuild) {
    try {
      kernelAnalysis = validateKernelSolid(kernelBuild.analysis);
    } catch {
      kernelAnalysis = null;
    }
  }
  if (kernelBuild && kernelAnalysis) {
    for (let index = 0; index < kernelBuild.positions.length; index += 1) rawPositions.push(kernelBuild.positions[index]);
    acceptedAnalyses.push(kernelAnalysis);
    skippedShapes = kernelBuild.skippedShapes;
  }

  const extrudeFallbackShape = (shape: THREE.Shape): boolean => {
    const rawGeometry = new THREE.ExtrudeGeometry(shape, {
      depth: SVG_EXTRUSION_DEPTH,
      bevelEnabled: false,
      curveSegments: SVG_CURVE_SEGMENTS,
      steps: 1,
    });
    rawGeometry.rotateX(-Math.PI / 2);
    const geometry = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry;
    const position = geometry.getAttribute("position");
    const candidatePositions: number[] = [];
    for (let index = 0; index < position.count; index += 1) {
      candidatePositions.push(position.getX(index), position.getY(index), position.getZ(index));
    }
    let candidateAnalysis: TriangleSoupAnalysis | null = null;
    try {
      candidateAnalysis = validateClosedSolidTriangleSoup(candidatePositions);
    } catch {
      candidateAnalysis = null;
    }
    if (candidateAnalysis && rawPositions.length / 9 + candidateAnalysis.triangleCount > MAX_SVG_TRIANGLES) {
      if (geometry !== rawGeometry) geometry.dispose();
      rawGeometry.dispose();
      throw new Error(`SVG is too complex (maximum ${MAX_SVG_TRIANGLES} triangles)`);
    }
    if (candidateAnalysis) {
      // A loop, not push(...list): a detailed outline has more numbers than a call can take (#340).
      for (let index = 0; index < candidatePositions.length; index += 1) rawPositions.push(candidatePositions[index]);
      acceptedAnalyses.push(candidateAnalysis);
    }
    if (geometry !== rawGeometry) geometry.dispose();
    rawGeometry.dispose();
    return Boolean(candidateAnalysis);
  };

  const duplicateHoleShapes: THREE.Shape[] = [];
  for (const shape of kernelAnalysis ? [] : shapes) {
    const resolved = shapeWithEvenOddHoles(shape);
    if (resolved) {
      duplicateHoleShapes.push(resolved);
      skippedShapes += 1;
      continue;
    }
    if (!extrudeFallbackShape(shape)) skippedShapes += 1;
  }
  // Only when skipping duplicate-hole shapes left nothing at all (e.g. stacked bodies exported by toSvgTopEdges where
  // the base's cutout coincides with the boss's outer ring), retry them with EvenOdd-resolved holes as Manifold does.
  if (!rawPositions.length && duplicateHoleShapes.length) {
    for (const resolved of duplicateHoleShapes) {
      if (extrudeFallbackShape(resolved)) skippedShapes -= 1;
    }
  }

  if (!rawPositions.length) throw new Error("SVG has no filled contours that can be converted into a solid");
  // A single accepted body is the whole, number for number, so its own measure is the measure of the whole.
  const combinedAnalysis = acceptedAnalyses.length === 1 ? acceptedAnalyses[0] : analyzeTriangleSoup(rawPositions);
  const analysis: TriangleSoupAnalysis = {
    ...combinedAnalysis,
    surfaceArea: acceptedAnalyses.reduce((total, entry) => total + entry.surfaceArea, 0),
    volume: acceptedAnalyses.reduce((total, entry) => total + entry.volume, 0),
    degenerateTriangles: 0,
    boundaryEdges: 0,
    nonManifoldEdges: 0,
  };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(rawPositions, 3));
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  const rawNormals: number[] = [];
  for (let index = 0; index < normal.count; index += 1) rawNormals.push(normal.getX(index), normal.getY(index), normal.getZ(index));
  geometry.dispose();
  return { rawPositions, rawNormals, analysis, skippedShapes: skippedShapes + unreadablePaths, crossingOutlines, cornerHoles: corners?.count ?? 0 };
}

export function importedShapeFromSvg(fileName: string, source: string, options: SvgReadOptions = {}): WorkplaneShape {
  return importedShapeFromSvgWithReport(fileName, source, options).shape;
}

/** The page a drawing is made on, in its own units: its viewBox, or a width and a height in pixels. */
export type SvgPage = { x: number; y: number; width: number; height: number };

/**
 * The page of a drawing, or null when it states none (a width of 100 % says nothing). Drawings that
 * belong together, like the layers of one Affinity document exported as separate files, share a
 * page, and their place on it is what keeps them lined up (#258).
 */
export function svgPageOfDrawing(source: string): SvgPage | null {
  const tag = openingSvgTag(source);
  if (!tag) return null;
  // The attribute itself, after a space: \b also matched behind the hyphen of stroke-width, and a drawing with
  // stroke-width="1.5" and no viewBox took a page 1.5 wide (Antigravity, round 34).
  const attribute = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tag)?.[1];
  const viewBox = attribute("viewBox");
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
    }
  }
  const pixels = (value: string | undefined) => {
    const match = value === undefined ? null : /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(?:px)?\s*$/i.exec(value);
    const parsed = match ? Number(match[1]) : Number.NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const width = pixels(attribute("width"));
  const height = pixels(attribute("height"));
  return width && height ? { x: 0, y: 0, width, height } : null;
}

/**
 * The imported shape, how many of the drawing's shapes could not be built and were left out, how many outlines were left
 * out because they cross themselves in the middle and their halves cancel out (`crossingOutlines`), and what became of a wish to keep the drawing's place on its page: true when it was kept, false when
 * the drawing states no page and was centred as usual, null when it was not asked for.
 */
export function importedShapeFromSvgWithReport(
  fileName: string,
  source: string,
  options: ({ keepPagePosition?: boolean } & SvgReadOptions) = {},
): { shape: WorkplaneShape; skippedShapes: number; crossingOutlines: CrossingOutlines; pageKept: boolean | null; middle: { x: number; y: number }; usedModernReading: boolean } {
  const { parsed, usedModernReading } = parseSvgForImportInternal(source, options);
  const built = buildSvgExtrusionFromPaths(parsed.paths, { holesInCorners: !options.legacyMarkup, xml: parsed.xml });
  const { shape, skippedShapes, middle } = svgMeshShape(fileName, built);
  let pageKept: boolean | null = null;
  if (options.keepPagePosition) {
    const page = svgPageOfDrawing(source);
    if (page) {
      // The drawing's middle, and the middle of its page, in the drawing's own units with y running
      // down; the page's middle goes where a centred drawing's middle goes, so every file of a page
      // meets there and the drawing sits where it was drawn. The mesh lies mirrored (z = -y) until
      // the import turns it back, so a drawing's y is the shape's z.
      const dx = middle.x - (page.x + page.width / 2);
      const dz = middle.y - (page.y + page.height / 2);
      if (Number.isFinite(dx) && Number.isFinite(dz)) {
        shape.x += dx;
        shape.z += dz;
        pageKept = true;
      } else {
        pageKept = false;
      }
    } else {
      pageKept = false;
    }
  }
  return { shape, skippedShapes, crossingOutlines: built.crossingOutlines, pageKept, middle, usedModernReading: usedModernReading || built.cornerHoles > 0 };
}

/** More colours than this and a drawing is not split by colour (#818): a traced or shaded picture has a colour for every shade. */
export const MAX_SVG_COLOUR_PARTS = 12;

/** Converts CSS Color 4 alpha forms (#rgba, #rrggbbaa, rgb/hsl with `/ alpha`) that THREE.Color rejects to #rrggbb. */
function cssAlphaColorToHex(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const shortHex = /^#([0-9a-f])([0-9a-f])([0-9a-f])[0-9a-f]$/i.exec(trimmed);
  if (shortHex) return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`.toLowerCase();
  const longHex = /^#([0-9a-f]{6})[0-9a-f]{2}$/i.exec(trimmed);
  if (longHex) return `#${longHex[1]}`.toLowerCase();
  const slash = /^(rgba?|hsla?)\(\s*([^/,]+)\s+([^/,]+)\s+([^/,]+?)\s*\/\s*[^)]+\)$/i.exec(trimmed);
  if (slash) {
    const fn = slash[1].toLowerCase().startsWith("rgb") ? "rgb" : "hsl";
    try {
      return `#${new THREE.Color(`${fn}(${slash[2]}, ${slash[3]}, ${slash[4]})`).getHexString()}`;
    } catch {
      return null;
    }
  }
  return null;
}

/** The colour a profile path is drawn in: its fill, or for an outline its stroke. */
function profilePathColour(path: THREE.ShapePath) {
  const style = (path as THREE.ShapePath & { userData?: { style?: SvgPathStyle } }).userData?.style;
  if (pathHasVisibleFill(path)) return cssAlphaColorToHex(style?.fill) ?? `#${path.color.getHexString()}`;
  const stroke = style?.stroke;
  const parsed = cssAlphaColorToHex(stroke);
  if (parsed) return parsed;
  try {
    return `#${new THREE.Color(stroke ?? "#000000").getHexString()}`;
  } catch {
    return "#000000";
  }
}

/** The drawing's profile paths sorted by their colour, in the order the colours first appear; one entry for a drawing of one colour. */
export function svgColourGroups(paths: readonly THREE.ShapePath[]) {
  const groups = new Map<string, THREE.ShapePath[]>();
  for (const path of svgProfilePaths(paths)) {
    const colour = profilePathColour(path);
    const group = groups.get(colour);
    if (group) group.push(path);
    else groups.set(colour, [path]);
  }
  return [...groups.entries()].map(([colour, profilePaths]) => ({ colour, paths: profilePaths }));
}

/**
 * A drawing of several colours as one body per colour (#818), each in its colour and where it lies in the drawing, placed
 * from `whole` - the import of the whole drawing - so that a kept page holds for them as well. Null for a drawing of one
 * colour, or of more than {@link MAX_SVG_COLOUR_PARTS}. A colour that builds no solid is left out and counted.
 */
export function importedColourShapesFromSvg(
  fileName: string,
  source: string,
  whole: { shape: WorkplaneShape; middle: { x: number; y: number } },
): { parts: Array<{ shape: WorkplaneShape; paths: THREE.ShapePath[]; crossingOutlines: CrossingOutlines }>; skippedShapes: number } | null {
  const groups = svgColourGroups(parseSvgForImport(source).paths);
  if (groups.length < 2 || groups.length > MAX_SVG_COLOUR_PARTS) return null;
  const baseName = whole.shape.name;
  const parts: Array<{ shape: WorkplaneShape; paths: THREE.ShapePath[]; crossingOutlines: CrossingOutlines }> = [];
  let skippedShapes = 0;
  for (const group of groups) {
    let built: ReturnType<typeof buildSvgExtrusionFromPaths>;
    try {
      built = buildSvgExtrusionFromPaths(group.paths, { holesInCorners: true });
    } catch {
      skippedShapes += group.paths.length;
      continue;
    }
    const { shape, middle, skippedShapes: skipped } = svgMeshShape(fileName, built);
    skippedShapes += skipped;
    parts.push({
      shape: {
        ...shape,
        name: `${baseName} ${group.colour}`,
        color: group.colour,
        x: whole.shape.x + middle.x - whole.middle.x,
        z: whole.shape.z + middle.y - whole.middle.y,
      },
      paths: group.paths,
      crossingOutlines: built.crossingOutlines,
    });
  }
  return parts.length ? { parts, skippedShapes } : null;
}

/** The mesh body of a built drawing, centred, and the drawing's middle in its own units with y running down. */
function svgMeshShape(fileName: string, built: ReturnType<typeof buildSvgExtrusionFromPaths>) {
  const { rawPositions, rawNormals, analysis, skippedShapes } = built;
  const centerX = analysis.width / 2;
  const centerZ = analysis.depth / 2;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  for (let index = 0; index < rawPositions.length; index += 3) {
    minX = Math.min(minX, rawPositions[index]);
    minY = Math.min(minY, rawPositions[index + 1]);
    minZ = Math.min(minZ, rawPositions[index + 2]);
  }

  const positions: number[] = [];
  for (let index = 0; index < rawPositions.length; index += 3) {
    positions.push(rawPositions[index] - minX - centerX, rawPositions[index + 1] - minY, rawPositions[index + 2] - minZ - centerZ);
  }

  const shape: WorkplaneShape = {
    id: createLocalId("uploaded-svg"),
    name: fileName.replace(/\.[^.]+$/, "") || "Imported SVG",
    kind: "mesh",
    color: "#0098c7",
    x: 10,
    z: -10,
    size: Math.max(analysis.width, analysis.depth),
    width: analysis.width,
    depth: analysis.depth,
    height: analysis.height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions,
      normals: rawNormals,
      baseWidth: analysis.width,
      baseDepth: analysis.depth,
      baseHeight: analysis.height,
      triangleCount: analysis.triangleCount,
      sourceFormat: "svg",
    },
    locked: false,
    hidden: false,
  };
  return { shape, skippedShapes, middle: { x: minX + analysis.width / 2, y: -(minZ + analysis.depth / 2) } };
}

export function invalidSvgMeshReason(shape: WorkplaneShape) {
  if (shape.importedMesh?.sourceFormat !== "svg") return null;
  try {
    // The same rule as the import: the kernel's body may hold triangles of no area, which close it where three
    // corners lie on one line. Refusing them here kept a drawing that came in whole from every export.
    checkClosedSolid(analyzeTriangleSoup(shape.importedMesh.positions), `SVG mesh "${shape.name}"`, true);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : `SVG mesh "${shape.name}" is invalid`;
  }
}
