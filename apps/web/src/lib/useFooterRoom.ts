"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the editor's footer has room for the memory bar beside its links (PR #2817). Below this width, on a small
 * tablet or a phone, the links fill it already and are cut short: there the bar stands over the foot of the view, as it
 * does in the focus mode. From this width on the links fit beside it in most languages, drawn a little closer together
 * (globals.css).
 */
export const FOOTER_ROOM_QUERY = "(min-width: 1001px)";

function subscribe(listener: () => void) {
  const query = window.matchMedia?.(FOOTER_ROOM_QUERY);
  query?.addEventListener("change", listener);
  return () => query?.removeEventListener("change", listener);
}

const hasRoom = () => window.matchMedia?.(FOOTER_ROOM_QUERY).matches ?? true;

export function useFooterRoom(): boolean {
  return useSyncExternalStore(subscribe, hasRoom, () => true);
}
