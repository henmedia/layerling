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
export function scaleSvgText(source: string, factor: number): string {
  if (!(factor > 0) || !Number.isFinite(factor) || Math.abs(factor - 1) < 1e-9) return source;
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  if (!root || root.localName !== "svg" || root.querySelector("parsererror")) return source;
  const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (viewBox && viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0) {
    root.setAttribute("viewBox", viewBox.map((value) => Number((value * factor).toFixed(6))).join(" "));
  }
  for (const name of ["width", "height"]) {
    const scaled = scaledSvgLength(root.getAttribute(name), factor);
    if (scaled) root.setAttribute(name, scaled);
  }
  const group = document.createElementNS(root.namespaceURI, "g");
  group.setAttribute("transform", `scale(${factor})`);
  while (root.firstChild) group.appendChild(root.firstChild);
  root.appendChild(group);
  return new XMLSerializer().serializeToString(document);
}
