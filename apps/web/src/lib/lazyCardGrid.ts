import { useCallback, useEffect, useState, type RefObject } from "react";

/** Initial number of design cards mounted when a list holds many designs. */
export const INITIAL_CARD_BATCH = 48;
/** Number of additional cards revealed each time the user scrolls or tabs near the end. */
export const CARD_BATCH_STEP = 48;

const observersByRoot = new WeakMap<Element, IntersectionObserver>();
let viewportObserver: IntersectionObserver | null = null;
let sharedObserverCtor: typeof IntersectionObserver | null = null;
const viewportCallbacks = new WeakMap<Element, () => void>();

function scrollRootFor(element: Element): Element | null {
  return element.closest(".dashboard-shell");
}

function getViewportObserver(root: Element | null): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;
  if (sharedObserverCtor !== IntersectionObserver) {
    viewportObserver?.disconnect();
    viewportObserver = null;
    sharedObserverCtor = IntersectionObserver;
  }
  const existing = root ? observersByRoot.get(root) : viewportObserver;
  if (existing) return existing;
  const created = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const callback = viewportCallbacks.get(entry.target);
        if (!callback) continue;
        viewportCallbacks.delete(entry.target);
        created.unobserve(entry.target);
        callback();
      }
    },
    { root, rootMargin: "300px 0px" },
  );
  if (root) observersByRoot.set(root, created);
  else viewportObserver = created;
  return created;
}

/**
 * Fires `onVisible` once when `element` enters within 300 px of its scroll viewport, using a shared
 * IntersectionObserver per scroll container. In environments without IntersectionObserver, fires immediately.
 */
export function observeNearViewport(element: Element, onVisible: () => void): () => void {
  const observer = getViewportObserver(scrollRootFor(element));
  if (!observer) {
    onVisible();
    return () => {};
  }
  viewportCallbacks.set(element, onVisible);
  observer.observe(element);
  return () => {
    viewportCallbacks.delete(element);
    observer.unobserve(element);
  };
}

/** Whether a card preview is near the viewport and ready to mount/decode its thumbnail image. */
export function useNearViewport(ref: RefObject<Element | null>, active: boolean): boolean {
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (!active || visible) return;
    const element = ref.current;
    if (!element) return;
    return observeNearViewport(element, () => setVisible(true));
  }, [active, ref, visible]);

  return visible;
}

/**
 * Renders large card grids incrementally so the start page stays responsive with hundreds of designs
 * without hiding any design from search, sort, selection, scrolling, or keyboard navigation.
 */
export function useIncrementalCardCount(
  totalCount: number,
  resetKey: string,
  initialBatch = INITIAL_CARD_BATCH,
  step = CARD_BATCH_STEP,
) {
  const hasObserver = typeof IntersectionObserver !== "undefined";
  const [state, setState] = useState(() => ({ key: resetKey, limit: initialBatch }));
  if (state.key !== resetKey) {
    setState({ key: resetKey, limit: initialBatch });
  }
  const limit = state.key === resetKey ? state.limit : initialBatch;
  const visibleCount = hasObserver ? Math.min(totalCount, limit) : totalCount;
  const hasMore = visibleCount < totalCount;
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);

  const revealMore = useCallback(() => {
    setState((current) => {
      const base = current.key === resetKey ? current.limit : initialBatch;
      const next = Math.min(totalCount, base + step);
      return current.key === resetKey && current.limit === next ? current : { key: resetKey, limit: next };
    });
  }, [initialBatch, resetKey, step, totalCount]);

  useEffect(() => {
    if (!hasMore || !sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) revealMore();
      },
      { root: scrollRootFor(sentinel), rootMargin: "800px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, revealMore, sentinel, visibleCount]);

  return { visibleCount, hasMore, sentinelRef: setSentinel, revealMore };
}
