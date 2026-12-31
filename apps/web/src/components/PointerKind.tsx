"use client";

import { useEffect } from "react";
import { installKeyboardViewportGuard } from "@/lib/keyboardViewport";
import { currentPointerType } from "@/lib/pointerReach";
import { installRangeTouch } from "@/lib/rangeTouch";

/** Marks on <html> whether a finger, a pen or a mouse was last in use, drives sliders for a finger or pen (Discussion #2019), and keeps focused fields above an on-screen keyboard; draws nothing. */
export function PointerKind() {
  useEffect(() => {
    const pointer = currentPointerType();
    if (pointer) document.documentElement.dataset.pointer = pointer;
    installRangeTouch();
    installKeyboardViewportGuard();
  }, []);
  return null;
}
