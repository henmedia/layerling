"use client";

import { useSyncExternalStore } from "react";
import { getConfirmTabClose, subscribeToConfirmTabClose } from "@/lib/confirmTabClose";

/** The browser's "Ask before closing the tab", or null when it never chose (Discussion #2450). */
export function useConfirmTabClose(): boolean | null {
  return useSyncExternalStore(subscribeToConfirmTabClose, getConfirmTabClose, () => null);
}
