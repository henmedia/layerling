/** px per unit at standard CSS 96 DPI (SVG 2 / CSS Values 3) and SVGLoader's legacy 90 DPI. */
export const SVG_CSS_DPI = 96;
const SVG_LOADER_DPI = 90;
const PX_PER_UNIT_96: Record<string, number> = { mm: SVG_CSS_DPI / 25.4, cm: SVG_CSS_DPI / 2.54, in: SVG_CSS_DPI, pt: SVG_CSS_DPI / 72, pc: SVG_CSS_DPI / 6, px: 1 };
const PX_PER_UNIT_90: Record<string, number> = { mm: SVG_LOADER_DPI / 25.4, cm: SVG_LOADER_DPI / 2.54, in: SVG_LOADER_DPI, pt: SVG_LOADER_DPI / 72, pc: SVG_LOADER_DPI / 6, px: 1 };

/** A length attribute in px (user units), its unit taken into account; null when absent, a percentage or not a number. */
export function svgLength(value: string | null, dpi: 90 | 96 = SVG_CSS_DPI): number | null {
  const match = value?.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc|px)?$/i);
  if (!match) return null;
  const table = dpi === 90 ? PX_PER_UNIT_90 : PX_PER_UNIT_96;
  const length = Number(match[1]) * table[(match[2] ?? "px").toLowerCase()];
  return Number.isFinite(length) ? length : null;
}

/** A physical length (`mm`, `cm`, `in`, `pt`, `pc`) written as CSS 96-DPI user units; null for unitless, px or anything else. */
export function svgPhysicalLengthToUserUnits(value: string | null): string | null {
  const match = value?.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc)$/i);
  if (!match) return null;
  const length = Number(match[1]) * PX_PER_UNIT_96[match[2].toLowerCase()];
  return Number.isFinite(length) ? String(Number(length.toPrecision(12))) : null;
}

export type SvgViewport = { width: number; height: number };

/** The viewport established by an `<svg>` or `<symbol>` element itself (`viewBox`, else `width`/`height`). Null when none. */
export function svgViewportOf(element: Element, boxSource: Element = element, dpi: 90 | 96 = SVG_CSS_DPI): SvgViewport | null {
  const box = element.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (box && box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) {
    return { width: box[2], height: box[3] };
  }
  if (element.localName === "svg" || boxSource !== element) {
    const width = svgLength(boxSource.getAttribute("width"), dpi) ?? (boxSource !== element ? svgLength(element.getAttribute("width"), dpi) : null);
    const height = svgLength(boxSource.getAttribute("height"), dpi) ?? (boxSource !== element ? svgLength(element.getAttribute("height"), dpi) : null);
    if (width !== null && height !== null && width > 0 && height > 0) return { width, height };
  }
  return null;
}

/** The viewport the percentages inside `element` refer to: that of the nearest <svg> or <symbol> round it. Null when it states no size. */
export function viewportRoundSvgElement(element: Element, known = new Map<Element, SvgViewport | null>(), dpi: 90 | 96 = SVG_CSS_DPI): SvgViewport | null {
  let holder = element.parentElement;
  while (holder && holder.localName !== "svg" && holder.localName !== "symbol") holder = holder.parentElement;
  if (!holder) return null;
  const kept = known.get(holder);
  if (kept !== undefined) return kept;
  const found = svgViewportOf(holder, holder, dpi);
  known.set(holder, found);
  return found;
}

/** The lengths of the drawn elements that may be a percentage: across, down, or of the viewport's diagonal. */
const PERCENT_LENGTHS: Record<string, Record<string, "across" | "down" | "diagonal">> = {
  rect: { x: "across", y: "down", width: "across", height: "down", rx: "across", ry: "down" },
  circle: { cx: "across", cy: "down", r: "diagonal" },
  ellipse: { cx: "across", cy: "down", rx: "across", ry: "down" },
  line: { x1: "across", y1: "down", x2: "across", y2: "down" },
  use: { x: "across", y: "down", width: "across", height: "down" },
  svg: { x: "across", y: "down", width: "across", height: "down" },
  symbol: { width: "across", height: "down" },
};

/** Resolves percentage length attributes on a single element against `viewport`. */
export function resolveElementPercentLengths(element: Element, viewport: SvgViewport): boolean {
  const lengths = Object.hasOwn(PERCENT_LENGTHS, element.localName) ? PERCENT_LENGTHS[element.localName] : null;
  if (!lengths) return false;
  let changed = false;
  for (const [name, way] of Object.entries(lengths)) {
    const share = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*%\s*$/i.exec(element.getAttribute(name) ?? "");
    if (!share) continue;
    const whole = way === "across" ? viewport.width : way === "down" ? viewport.height : Math.hypot(viewport.width, viewport.height) / Math.SQRT2;
    const length = (Number(share[1]) * whole) / 100;
    if (!Number.isFinite(length)) continue;
    element.setAttribute(name, String(length));
    changed = true;
  }
  return changed;
}

/**
 * Resolves percentage lengths on descendants of `container` whose nearest viewport is `container` itself (stopping at
 * nested `<svg>`/`<symbol>` and non-drawn template holders, while resolving a nested `<svg>`'s own placement box).
 */
export function resolveViewportPercentLengths(container: Element, viewport: SvgViewport): boolean {
  let changed = false;
  const walk = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      const name = child.localName;
      if (TEMPLATE_HOLDERS.has(name)) continue;
      if (resolveElementPercentLengths(child, viewport)) changed = true;
      if (name === "svg" || name === "symbol") continue;
      walk(child);
    }
  };
  walk(container);
  return changed;
}

/** What is drawn elsewhere, on the page of whatever takes it, or not at all: a percentage in it is not one of the page round it. */
const TEMPLATE_HOLDERS = new Set(["defs", "symbol", "clipPath", "mask", "pattern", "marker", "foreignObject"]);
const NON_DEFS_TEMPLATE_HOLDERS = new Set(["symbol", "clipPath", "mask", "pattern", "marker", "foreignObject"]);

const SVG_PERCENT_ATTRIBUTE = /\s(?:x|y|width|height|rx|ry|cx|cy|r|x1|y1|x2|y2)\s*=\s*(["'])\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\s*%\s*\1/i;

/**
 * Percentages of the drawn elements written as plain lengths, each of the viewport it refers to. SVGLoader reads "100%"
 * as 100: a background of width="100%" came in 100 wide whatever the page, a corner of rx="50%" as a loop.
 * Percentages in a template stay as they are, and so do those of a drawn element a <use> takes where the drawing has
 * pages in it: which page such a one is of shows only where it is used.
 * With `resolveRootDefs` (used by `scaleSvgText` before scaling the root viewBox), `<defs>` templates used exclusively
 * inside the root viewport are also resolved against the original root viewport so scaling does not double-scale them.
 */
export function resolveSvgPercentLengths(root: Element, options: { resolveRootDefs?: boolean } = {}): boolean {
  let changed = false;
  const known = new Map<Element, SvgViewport | null>();
  const elements = Array.from(root.getElementsByTagName("*"));
  const taken = new Set<string>();
  const hasNestedViewport = elements.some((element) => element.localName === "svg" || element.localName === "symbol");
  const rootUsedOnly = new Set<string>();
  const nonRootUsed = new Set<string>();
  if (hasNestedViewport || options.resolveRootDefs) {
    for (const element of elements) {
      if (element.localName !== "use") continue;
      let underNested = false;
      for (let holder = element.parentElement; holder && holder !== root; holder = holder.parentElement) {
        if (holder.localName === "svg" || holder.localName === "symbol") { underNested = true; break; }
      }
      for (const { localName, value } of Array.from(element.attributes)) {
        if (!localName.endsWith("href") || !/^#./.test(value.trim())) continue;
        const id = value.trim().slice(1);
        if (hasNestedViewport) taken.add(id);
        if (options.resolveRootDefs) {
          if (underNested) nonRootUsed.add(id);
          else rootUsedOnly.add(id);
        }
      }
    }
    for (const id of nonRootUsed) rootUsedOnly.delete(id);
  }
  const inTemplate = (element: Element) => {
    let insideDefs = false;
    let matchedRootDef = false;
    for (let holder: Element | null = element; holder && holder !== root; holder = holder.parentElement) {
      if (NON_DEFS_TEMPLATE_HOLDERS.has(holder.localName)) return true;
      if (holder.localName === "defs") insideDefs = true;
      if (options.resolveRootDefs && rootUsedOnly.has(holder.getAttribute("id") ?? "")) matchedRootDef = true;
      if (taken.size > 0 && taken.has(holder.getAttribute("id") ?? "") && !matchedRootDef) return true;
    }
    return insideDefs && !matchedRootDef;
  };
  for (const element of elements) {
    if (element.localName === "symbol") continue;
    const lengths = Object.hasOwn(PERCENT_LENGTHS, element.localName) ? PERCENT_LENGTHS[element.localName] : null;
    if (!lengths || !Object.keys(lengths).some((name) => element.getAttribute(name)?.includes("%")) || inTemplate(element)) continue;
    const viewport = viewportRoundSvgElement(element, known);
    if (!viewport) continue;
    if (resolveElementPercentLengths(element, viewport)) changed = true;
  }
  return changed;
}

/** The pairs SVGLoader finds in `points`: one comma or one blank between the two numbers, a small e only. */
const LOADER_POINT_PAIR = /([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)(?:,|\s)([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)/g;

/**
 * `points` as pairs SVGLoader reads, or null when it reads them right as they are or they are no list of numbers.
 * Between two numbers SVG allows blanks with one comma among them, or nothing before a sign.
 */
export function readableSvgPoints(points: string): string | null {
  const numberPattern = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
  const betweenPattern = /\s*,?\s*/y;
  const values: number[] = [];
  const text = points.trim();
  let at = 0;
  while (at < text.length) {
    if (values.length) {
      betweenPattern.lastIndex = at;
      at += betweenPattern.exec(text)![0].length;
    }
    numberPattern.lastIndex = at;
    const match = numberPattern.exec(text);
    if (!match) return null;
    values.push(Number(match[0]));
    at = numberPattern.lastIndex;
  }
  if (values.length < 2 || !values.every(Number.isFinite)) return null;
  const even = values.length - (values.length % 2);
  let read = 0;
  let same = true;
  for (const pair of points.matchAll(LOADER_POINT_PAIR)) {
    if (read + 2 > even || Number.parseFloat(pair[1]) !== values[read] || Number.parseFloat(pair[2]) !== values[read + 1]) {
      same = false;
      break;
    }
    read += 2;
  }
  if (same && read === even) return null;
  const pairs: string[] = [];
  for (let index = 0; index < even; index += 2) pairs.push(`${values[index]},${values[index + 1]}`);
  return pairs.join(" ");
}

const SVG_PHYSICAL_UNIT_ATTRS: Record<string, readonly string[]> = {
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  use: ["x", "y", "width", "height"],
  svg: ["x", "y", "width", "height"],
  symbol: ["width", "height"],
};

const SVG_PHYSICAL_UNIT_TEXT = /\d\s*(?:mm|cm|in|pt|pc)\b/i;

function normalizeInlineStrokeWidthUnits(style: string): string | null {
  if (!/stroke-width/i.test(style) || !SVG_PHYSICAL_UNIT_TEXT.test(style)) return null;
  let changed = false;
  const replaced = style.replace(/(^|;\s*)(stroke-width\s*:\s*)([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc)(\s*(?:!\s*important)?\s*(?:;|$))/gi,
    (full, prefix: string, prop: string, rawNum: string, unit: string, suffix: string) => {
      const length = Number(rawNum) * PX_PER_UNIT_96[unit.toLowerCase()];
      if (!Number.isFinite(length)) return full;
      changed = true;
      return `${prefix}${prop}${Number(length.toPrecision(12))}${suffix}`;
    });
  return changed ? replaced : null;
}

/**
 * Converts physical CSS length units (`mm`, `cm`, `in`, `pt`, `pc`) on elements inside `root` (and `stroke-width` /
 * inline `style` stroke-width anywhere, including `root`) to standard CSS 96-DPI user units. Root `<svg>` `width`
 * and `height` stay untouched so the page viewport remains intact.
 */
export function resolveSvgPhysicalUnits(root: Element): boolean {
  let changed = false;
  for (const element of [root, ...Array.from(root.getElementsByTagName("*"))]) {
    if (element !== root) {
      const attrs = Object.hasOwn(SVG_PHYSICAL_UNIT_ATTRS, element.localName) ? SVG_PHYSICAL_UNIT_ATTRS[element.localName] : null;
      if (attrs) {
        for (const name of attrs) {
          const converted = svgPhysicalLengthToUserUnits(element.getAttribute(name));
          if (converted !== null) {
            element.setAttribute(name, converted);
            changed = true;
          }
        }
      }
    }
    if (element.localName === "style" && element.textContent && /stroke-width/i.test(element.textContent) && SVG_PHYSICAL_UNIT_TEXT.test(element.textContent)) {
      const normalizedCss = element.textContent.replace(/(stroke-width\s*:\s*)([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc)\b/gi,
        (full, prop: string, rawNum: string, unit: string) => {
          const length = Number(rawNum) * PX_PER_UNIT_96[unit.toLowerCase()];
          return Number.isFinite(length) ? `${prop}${Number(length.toPrecision(12))}` : full;
        });
      if (normalizedCss !== element.textContent) {
        element.textContent = normalizedCss;
        changed = true;
      }
      continue;
    }
    const strokeWidth = svgPhysicalLengthToUserUnits(element.getAttribute("stroke-width"));
    if (strokeWidth !== null) {
      element.setAttribute("stroke-width", strokeWidth);
      changed = true;
    }
    const inlineStyle = element.getAttribute("style");
    if (inlineStyle) {
      const normalizedStyle = normalizeInlineStrokeWidthUnits(inlineStyle);
      if (normalizedStyle !== null) {
        element.setAttribute("style", normalizedStyle);
        changed = true;
      }
    }
    const transform = element.getAttribute("transform");
    const plain = transform === null ? null : readableSvgTransform(transform);
    if (plain !== null) {
      element.setAttribute("transform", plain);
      changed = true;
    }
  }
  return changed;
}

const TRANSFORM_TOKEN_PATTERN = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
const TRANSFORM_ARG_PATTERN = /([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc|px|deg|rad|grad|turn)?/gi;

function convertTransformLength(rawNumber: string, unit: string | undefined): number {
  const value = Number(rawNumber);
  if (!unit) return value;
  const factor = PX_PER_UNIT_96[unit.toLowerCase()];
  return factor !== undefined ? value * factor : value;
}

function convertTransformAngle(rawNumber: string, unit: string | undefined): number {
  const value = Number(rawNumber);
  switch (unit?.toLowerCase()) {
    case "rad": return (value * 180) / Math.PI;
    case "grad": return value * 0.9;
    case "turn": return value * 360;
    default: return value;
  }
}

/**
 * A transform list as SVGLoader reads it: no comma between two functions, no blank before a bracket,
 * `translateX`/`translateY` written as `translate`, and CSS length/angle units converted to SVG user units (96 DPI) /
 * degrees. Null when it is already readable as-is.
 */
export function readableSvgTransform(transform: string): string | null {
  let plain = transform.replace(/\)\s*,\s*(?=[a-zA-Z])/g, ") ").replace(/([a-zA-Z])\s+\(/g, "$1(");
  if (/(?:mm|cm|in|pt|pc|px|deg|rad|grad|turn)\b|translate[XY]\s*\(/i.test(plain)) {
    plain = plain.replace(TRANSFORM_TOKEN_PATTERN, (full, fn: string, argsText: string) => {
      const lower = fn.toLowerCase();
      const tokens = Array.from(argsText.matchAll(TRANSFORM_ARG_PATTERN));
      if (!tokens.length) return full;
      const fmt = (n: number) => String(Number(n.toPrecision(12)));
      if (lower === "translatex" && tokens.length >= 1) {
        return `translate(${fmt(convertTransformLength(tokens[0][1], tokens[0][2]))}, 0)`;
      }
      if (lower === "translatey" && tokens.length >= 1) {
        return `translate(0, ${fmt(convertTransformLength(tokens[0][1], tokens[0][2]))})`;
      }
      if (!tokens.some((tok) => Boolean(tok[2]))) return full;
      if (lower === "translate") {
        const vals = tokens.map((tok) => fmt(convertTransformLength(tok[1], tok[2])));
        return `translate(${vals.join(", ")})`;
      }
      if (lower === "rotate") {
        const vals = tokens.map((tok, index) => fmt(index === 0 ? convertTransformAngle(tok[1], tok[2]) : convertTransformLength(tok[1], tok[2])));
        return `rotate(${vals.join(", ")})`;
      }
      if (lower === "skewx" || lower === "skewy") {
        return `${fn}(${fmt(convertTransformAngle(tokens[0][1], tokens[0][2]))})`;
      }
      if (lower === "matrix" && tokens.length >= 6) {
        const vals = tokens.map((tok, index) => fmt(index >= 4 ? convertTransformLength(tok[1], tok[2]) : Number(tok[1])));
        return `matrix(${vals.join(", ")})`;
      }
      return full;
    });
  }
  return plain === transform ? null : plain;
}

/** Path data without a single move command: it draws nothing, and SVGLoader threw over it, which lost the whole file. */
function drawsNothing(d: string) {
  return d !== "" && d !== "none" && !/m/i.test(d);
}

function attributeIn(source: string, name: string, unread: (value: string) => boolean) {
  for (const match of source.matchAll(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "g"))) {
    if (unread(match[1] ?? match[2] ?? "")) return true;
  }
  return false;
}

/**
 * Valid markup that SVGLoader reads wrongly or not at all, written the way it reads it: points with a comma and a blank
 * between two numbers, commas or blanks in a transform list, percentages, and paths without a move command. A drawing
 * without any of these is given back as it is, letter by letter.
 */
export function withReadableSvgMarkup(source: string): { source: string; changed: boolean } {
  const same = { source, changed: false };
  if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") return same;
  // A character reference (&#10; for a line end, as some writers put it) shows only when parsed what it stands for.
  const needed = source.includes("&#")
    || SVG_PERCENT_ATTRIBUTE.test(source)
    || SVG_PHYSICAL_UNIT_TEXT.test(source)
    || attributeIn(source, "points", (value) => readableSvgPoints(value) !== null)
    || attributeIn(source, "transform", (value) => readableSvgTransform(value) !== null)
    || attributeIn(source, "d", drawsNothing);
  if (!needed) return same;
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  if (!root || root.localName !== "svg" || document.getElementsByTagName("parsererror").length > 0) return same;
  let changed = resolveSvgPercentLengths(root);
  if (resolveSvgPhysicalUnits(root)) changed = true;
  for (const element of [root, ...Array.from(root.getElementsByTagName("*"))]) {
    if (element.localName === "polygon" || element.localName === "polyline") {
      const points = readableSvgPoints(element.getAttribute("points") ?? "");
      if (points !== null) {
        element.setAttribute("points", points);
        changed = true;
      }
    } else if (element.localName === "path" && drawsNothing(element.getAttribute("d") ?? "")) {
      element.parentNode?.removeChild(element);
      changed = true;
    }
  }
  return changed ? { source: new XMLSerializer().serializeToString(document), changed } : same;
}
