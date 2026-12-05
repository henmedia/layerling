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

const SVG_NS = "http://www.w3.org/2000/svg";

/** Whether `element` is an SVG element with a `<title>` of its own: a scan of its children, as a selector would walk the whole subtree on every move. */
function hasSvgTitle(element: Element) {
  if (element.namespaceURI !== SVG_NS) return false;
  for (const child of Array.from(element.children)) if (child.localName === "title") return true;
  return false;
}

/**
 * The SVG `<title>` texts directly inside `element`, whose text is blanked while held: each text node is changed, not
 * replaced, so React's own stay valid. A title may hold several text nodes (`{name} {size}` in JSX), and React may add
 * one meanwhile: all of them are held.
 */
function holdSvgTitles(element: Element) {
  const restores: Array<() => void> = [];
  if (element.namespaceURI !== SVG_NS) return restores;
  for (const child of Array.from(element.children)) {
    if (child.localName !== "title") continue;
    const latest = new Map<Text, string>();
    const blank = () => {
      for (const node of Array.from(child.childNodes)) {
        if (node.nodeType !== 3) continue;
        const text = node as Text;
        if (!text.data) continue;
        latest.set(text, text.data);
        text.data = "";
      }
    };
    blank();
    // A text React sets meanwhile is kept for the release and blanked again.
    const observer = new MutationObserver(blank);
    observer.observe(child, { characterData: true, childList: true, subtree: true });
    restores.push(() => {
      observer.disconnect();
      for (const [text, data] of latest) if (text.parentNode === child && text.data === "") text.data = data;
    });
  }
  return restores;
}

/**
 * Whether `element` is on the workplane itself - the plate of the 3D view with its handles and sizes, the sketch's plate,
 * the second view - and not on a bar, the view cube, a note card or a window floating there: those keep their hints when the hints are
 * off only on the workplane (Discussion #2459).
 */
const WORKPLANE_AREAS = ".workplane-wrap, .sketch-plate-wrap, .second-view-stage";
const KEPT_ON_THE_WORKPLANE = ".camera-controls, .view-cube, .grid-settings, .shape-inspector, .sketch-point-actions, .plate-bar, .note-card";
export function onTheWorkplane(element: Element) {
  return !!element.closest(WORKPLANE_AREAS) && !element.closest(KEPT_ON_THE_WORKPLANE);
}

/** Returns the function that puts everything back and stops. `only`, when given, limits it to the controls it accepts. */
export function suppressHoverHints(root: Document = document, only?: (element: Element) => boolean): () => void {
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
    // Outside the area it is limited to, every title is given back and none held.
    if (only && !only(target)) return releaseAll();
    for (let element: Element | null = target; element; element = element.parentElement) {
      if (element.hasAttribute("title") || element.hasAttribute("data-hover-title") || hasSvgTitle(element)) wanted.add(element);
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
  // Switched on with the mouse already over a control (the setting's own checkbox): its title is held at once, not only
  // after the next move.
  try {
    const hovered = root.querySelectorAll(":hover");
    const under = hovered[hovered.length - 1];
    if (under) take({ target: under } as unknown as Event);
  } catch {
    // A page that cannot answer ":hover" holds the titles from the next move on.
  }
  return () => {
    root.removeEventListener("pointerover", take, true);
    root.removeEventListener("pointerout", leave, true);
    root.removeEventListener("pointercancel", releaseAll, true);
    releaseAll();
  };
}
