import { resolveSvgPercentLengths, resolveSvgPhysicalUnits, SVG_CSS_DPI, svgLength } from "@/lib/svgMarkup";

/** A width or height of the page scaled with the drawing; a share of the window (100 %) or anything else unread stays. */
function scaledSvgLength(value: string | null, factor: number): string | null {
  const match = value === null ? null : /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(px|mm|cm|in|pt|pc)?\s*$/i.exec(value);
  if (!match) return null;
  const scaled = Number(match[1]) * factor;
  return Number.isFinite(scaled) && scaled > 0 ? `${Number(scaled.toFixed(6))}${match[2] ?? ""}` : null;
}

/**
 * An SVG drawn larger or smaller: everything inside the root element is wrapped in one group that
 * scales it, so the mesh and the sketch of the outlines, both read from the same text, come out in
 * the same size (#448). The page grows with the drawing - its viewBox, its width and its height - so
 * a drawing that keeps its place on the page (#258) stays where it was drawn on it, at the new size.
 */
export function scaleSvgText(source: string, factor: number, keepPageSize = false): string {
  if (!(factor > 0) || !Number.isFinite(factor) || Math.abs(factor - 1) < 1e-9) return source;
  const parseSvg = (markup: string) => new DOMParser().parseFromString(markup, "image/svg+xml");
  let document = parseSvg(source);
  if ((!document.documentElement || document.documentElement.localName !== "svg" || document.documentElement.querySelector("parsererror"))
    && /\bxlink:/i.test(source) && !/\bxmlns:xlink\s*=/i.test(source)) {
    const opening = openingSvgTagAt(source);
    if (opening) document = parseSvg(`${source.slice(0, opening.index)}<svg xmlns:xlink="http://www.w3.org/1999/xlink"${source.slice(opening.index + 4)}`);
  }
  const root = document.documentElement;
  if (!root || root.localName !== "svg" || root.querySelector("parsererror")) return source;
  // Percentages first: they refer to the page as it is drawn, and it grows below while the group scales what is on it.
  resolveSvgPercentLengths(root, { resolveRootDefs: true });
  // Physical element units (mm, cm, in, pt, pc) convert to 96-DPI user units before the outer scale group wraps them.
  resolveSvgPhysicalUnits(root);
  const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const hasViewBox = Boolean(viewBox && viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0);
  if (hasViewBox) {
    root.setAttribute("viewBox", viewBox!.map((value) => Number((value * factor).toFixed(6))).join(" "));
  } else if (keepPageSize) {
    const rootWidth = svgLength(root.getAttribute("width"), SVG_CSS_DPI);
    const rootHeight = svgLength(root.getAttribute("height"), SVG_CSS_DPI);
    if (rootWidth !== null && rootWidth > 0 && rootHeight !== null && rootHeight > 0) {
      root.setAttribute("viewBox", `0 0 ${Number((rootWidth * factor).toFixed(6))} ${Number((rootHeight * factor).toFixed(6))}`);
    } else {
      for (const name of ["width", "height"]) {
        const raw = root.getAttribute(name);
        if (raw && /^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\s*(?:mm|cm|in|pt|pc)\s*$/i.test(raw)) {
          const px = svgLength(raw, SVG_CSS_DPI);
          if (px !== null && px > 0) root.setAttribute(name, String(Number((px * factor).toFixed(6))));
        }
      }
    }
  }
  for (const name of keepPageSize ? [] : ["width", "height"]) {
    const scaled = scaledSvgLength(root.getAttribute(name), factor);
    if (scaled) root.setAttribute(name, scaled);
  }
  const group = document.createElementNS(root.namespaceURI, "g");
  group.setAttribute("transform", `scale(${factor})`);
  group.setAttribute("data-layerling-scale", "1");
  while (root.firstChild) group.appendChild(root.firstChild);
  root.appendChild(group);
  return new XMLSerializer().serializeToString(document);
}

const MM_PER_UNIT: Record<string, number> = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6 };
const MM_PER_CSS_PX = 25.4 / SVG_CSS_DPI;
const SHAPE_PHYSICAL_ATTR = /\s(?:x|y|width|height|rx|ry|cx|cy|r|x1|y1|x2|y2)\s*=\s*(["'])\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?\s*(?:mm|cm|in|pt|pc)\s*\1/i;
const MEASURED_SHAPES = new Set(["rect", "circle", "ellipse", "line", "use", "svg"]);
const NOT_DRAWN_HERE = new Set(["defs", "symbol", "clippath", "mask", "pattern", "marker", "style", "title", "desc", "metadata", "text", "foreignobject"]);

/**
 * Whether a shape that is drawn states a place or size of its own in mm, cm, in, pt or pc. A stroke of "1pt", a pattern or a
 * clip in mm says nothing about the drawing's size: many files drawn in px carry one, and they come in as they always did.
 */
function bodyUsesPhysicalUnits(body: string): boolean {
  if (!/\d\s*(?:mm|cm|in|pt|pc)\b/i.test(body)) return false;
  let hidden = 0;
  for (const tag of body.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z][\w.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi)) {
    const name = tag[2]?.toLowerCase();
    if (!name) continue;
    if (NOT_DRAWN_HERE.has(name)) {
      if (tag[1]) hidden = Math.max(0, hidden - 1);
      else if (!tag[3].endsWith("/")) hidden += 1;
    } else if (!hidden && !tag[1] && MEASURED_SHAPES.has(name) && SHAPE_PHYSICAL_ATTR.test(tag[3])) return true;
  }
  return false;
}

/** The first opening `<svg ...>` tag outside XML comments, without copying the full SVG string. */
export function openingSvgTag(source: string): string | null {
  return openingSvgTagAt(source)?.tag ?? null;
}

/** The first opening `<svg ...>` tag outside XML comments and where it starts, for who writes into it. */
export function openingSvgTagAt(source: string): { tag: string; index: number } | null {
  const pattern = /<!--[\s\S]*?-->|<svg(?=[\s/>])[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    if (match[0][1] !== "!") return { tag: match[0], index: match.index };
  }
  return null;
}

/**
 * The factor that brings a drawing to the size its page or elements state in physical units (#2694):
 * - With a `viewBox` and a physical root `width`/`height` (`mm`, `cm`, `in`, `pt`, `pc`): `width_mm / viewBox[2]`
 *   (or height / `preserveAspectRatio`). Element physical units inside a `viewBox` convert at CSS 96 px/in to user units
 *   first and then scale by this factor.
 * - Without a `viewBox`: when the root `width`/`height` or the measures of a drawn shape use physical units (`mm`, `cm`, `in`, `pt`, `pc`),
 *   SVG's initial user space is CSS px at 96 DPI, so the factor is `25.4 / 96` mm per user unit.
 * - Null when the file states no physical size (only unitless, `px`, or percentages) or the factor is already 1.
 */
export function physicalSvgFactor(source: string): number | null {
  const opening = openingSvgTagAt(source);
  if (!opening) return null;
  const tag = opening.tag;
  const attribute = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tag)?.[1];
  const length = (name: string) => {
    const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc)\s*$/i.exec(attribute(name) ?? "");
    return match ? Number(match[1]) * MM_PER_UNIT[match[2].toLowerCase()] : null;
  };
  const width = length("width");
  const height = length("height");
  const viewBox = attribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!viewBox || viewBox.length !== 4 || !viewBox.every(Number.isFinite) || viewBox[2] <= 0 || viewBox[3] <= 0) {
    if ((width !== null && width > 0) || (height !== null && height > 0) || bodyUsesPhysicalUnits(source.slice(opening.index + tag.length))) {
      return MM_PER_CSS_PX;
    }
    return null;
  }
  const across = width !== null && width > 0 ? width / viewBox[2] : null;
  const down = height !== null && height > 0 ? height / viewBox[3] : null;
  let factor = across ?? down;
  const fit = attribute("preserveAspectRatio") ?? "";
  if (across !== null && down !== null && Math.abs(across - down) > 0.01 * Math.max(across, down) && !/\bnone\b/.test(fit)) {
    factor = /\bslice\b/.test(fit) ? Math.max(across, down) : Math.min(across, down);
  }
  return factor !== null && Number.isFinite(factor) && factor > 0 && Math.abs(factor - 1) > 1e-6 ? factor : null;
}
