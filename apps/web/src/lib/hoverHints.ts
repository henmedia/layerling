import { holdTitle } from "@/lib/penHoverTip";

/**
 * Switches the browser's own hover hints (the `title` of buttons, handles and arrows, and the `<title>` inside SVG
 * pictures) off for a page (Discussion #2400). A browser cannot be told to stop showing them, so while the mouse is over a
 * control its title - and that of every control around it, or the browser would show the nearest one up the tree - is held
 * back and given back when the mouse leaves. A title React sets meanwhile is held back as well (holdTitle), and Interactive
 * Help and the settings search still read it (HELD_TITLE). A finger on the screen has no hover: touch is left alone.
 * Nodes are tested by their type number, not with instanceof, so a page in another window (the second view) works too.
 */
const ELEMENT_NODE = 1;

function isElement(node: unknown): node is Element {
  return !!node && (node as Node).nodeType === ELEMENT_NODE;
}

/** The SVG `<title>` texts directly inside `element`, whose text is blanked while held: a text node is changed, not replaced, so React's own stays valid. */
function holdSvgTitles(element: Element) {
  const restores: Array<() => void> = [];
  if (element.namespaceURI !== "http://www.w3.org/2000/svg") return restores;
  for (const child of Array.from(element.children)) {
    if (child.localName !== "title") continue;
    const text = child.firstChild;
    if (!text || text.nodeType !== 3 || !(text as Text).data) continue;
    const original = (text as Text).data;
    (text as Text).data = "";
    restores.push(() => {
      if (child.isConnected && (text as Text).data === "") (text as Text).data = original;
    });
  }
  return restores;
}

/** Returns the function that puts everything back and stops. */
export function suppressHoverHints(root: Document = document): () => void {
  const held = new Map<Element, () => void>();
  const release = (element: Element) => {
    held.get(element)?.();
    held.delete(element);
  };
  const releaseAll = () => [...held.keys()].forEach(release);
  const take = (event: Event) => {
    if ((event as PointerEvent).pointerType === "touch") return;
    const target = event.target;
    if (!isElement(target)) return;
    const wanted = new Set<Element>();
    for (let element: Element | null = target; element; element = element.parentElement) {
      if (element.hasAttribute("title") || element.hasAttribute("data-hover-title") || element.querySelector(":scope > title")) wanted.add(element);
    }
    for (const element of [...held.keys()]) if (!wanted.has(element)) release(element);
    for (const element of wanted) {
      if (held.has(element)) continue;
      const stops: Array<() => void> = element.hasAttribute("title") && (element as HTMLElement).setAttribute ? [holdTitle(element as HTMLElement)] : [];
      stops.push(...holdSvgTitles(element));
      held.set(element, () => stops.forEach((stop) => stop()));
    }
  };
  const leave = (event: Event) => {
    const related = (event as MouseEvent).relatedTarget as Node | null;
    if (!related || related.nodeType === undefined) return releaseAll();
    for (const element of [...held.keys()]) if (!element.contains(related)) release(element);
  };
  root.addEventListener("pointerover", take, true);
  root.addEventListener("pointerout", leave, true);
  root.addEventListener("pointercancel", releaseAll, true);
  return () => {
    root.removeEventListener("pointerover", take, true);
    root.removeEventListener("pointerout", leave, true);
    root.removeEventListener("pointercancel", releaseAll, true);
    releaseAll();
  };
}
