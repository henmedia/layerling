import { resolveSvgPercentLengths } from "@/lib/svgMarkup";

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
  const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (viewBox && viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0) {
    root.setAttribute("viewBox", viewBox.map((value) => Number((value * factor).toFixed(6))).join(" "));
  }
  for (const name of keepPageSize ? [] : ["width", "height"]) {
    const scaled = scaledSvgLength(root.getAttribute(name), factor);
    if (scaled) root.setAttribute(name, scaled);
  }
  const group = document.createElementNS(root.namespaceURI, "g");
  group.setAttribute("transform", `scale(${factor})`);
  while (root.firstChild) group.appendChild(root.firstChild);
  root.appendChild(group);
  return new XMLSerializer().serializeToString(document);
}

const MM_PER_UNIT: Record<string, number> = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6 };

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
 * The factor that brings a drawing to the size its page states in physical units (#2694): width="14.9906mm" on a
 * viewBox 229.78 wide gives 14.9906 / 229.78, so the drawing is 14.9906 mm wide, not 229.78. Null when the file
 * states no such size (no unit, px, a percentage, no viewBox) or the factor would change nothing: those drawings
 * keep one unit as one millimetre. Only mm, cm, in, pt and pc count; a px width is left alone on purpose.
 * A page of other proportions than its viewBox (100 x 50 mm for 100 x 100) holds the whole drawing, as every viewer shows it:
 * the smaller of the two factors then, or the larger with "slice". Within 1 % the two are one size, rounded; the width counts.
 */
export function physicalSvgFactor(source: string): number | null {
  const tag = openingSvgTag(source);
  if (!tag) return null;
  const attribute = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tag)?.[1];
  const viewBox = attribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!viewBox || viewBox.length !== 4 || !viewBox.every(Number.isFinite) || viewBox[2] <= 0 || viewBox[3] <= 0) return null;
  const length = (name: string) => {
    const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc)\s*$/i.exec(attribute(name) ?? "");
    return match ? Number(match[1]) * MM_PER_UNIT[match[2].toLowerCase()] : null;
  };
  const width = length("width");
  const height = length("height");
  const across = width !== null && width > 0 ? width / viewBox[2] : null;
  const down = height !== null && height > 0 ? height / viewBox[3] : null;
  let factor = across ?? down;
  const fit = attribute("preserveAspectRatio") ?? "";
  if (across !== null && down !== null && Math.abs(across - down) > 0.01 * Math.max(across, down) && !/\bnone\b/.test(fit)) {
    factor = /\bslice\b/.test(fit) ? Math.max(across, down) : Math.min(across, down);
  }
  return factor !== null && Number.isFinite(factor) && factor > 0 && Math.abs(factor - 1) > 1e-6 ? factor : null;
}
