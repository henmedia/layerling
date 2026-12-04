/**
 * Switches the browser's own hover hints (the `title` of buttons and handles) off for the whole page (Discussion #2400).
 * A browser cannot be told to stop showing them, so while the mouse is over an element the `title` is taken away and
 * given back when the mouse leaves; the aria-label stays for screen readers. Returns the function that undoes it.
 */
export function suppressHoverHints(root: Document = document): () => void {
  let held: { element: Element; title: string } | null = null;
  const give = () => {
    if (!held) return;
    if (!held.element.hasAttribute("title")) held.element.setAttribute("title", held.title);
    held = null;
  };
  const take = (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const element = target.closest("[title]");
    if (!element || element === held?.element) return;
    give();
    const title = element.getAttribute("title");
    if (!title) return;
    held = { element, title };
    element.removeAttribute("title");
  };
  const leave = (event: Event) => {
    const related = (event as MouseEvent).relatedTarget;
    if (held && related instanceof Node && held.element.contains(related)) return;
    give();
  };
  root.addEventListener("pointerover", take, true);
  root.addEventListener("pointerout", leave, true);
  root.addEventListener("pointerdown", give, true);
  return () => {
    root.removeEventListener("pointerover", take, true);
    root.removeEventListener("pointerout", leave, true);
    root.removeEventListener("pointerdown", give, true);
    give();
  };
}
