/**
 * Scrolls an element into view smoothly, or jumps there at once when the
 * system asks for reduced motion.
 */
export function scrollIntoViewSmooth(
  element: Element | null | undefined,
  options: Omit<ScrollIntoViewOptions, "behavior"> = {},
): void {
  if (!element || typeof element.scrollIntoView !== "function") return;
  const reduced = typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ ...options, behavior: reduced ? "auto" : "smooth" });
}
