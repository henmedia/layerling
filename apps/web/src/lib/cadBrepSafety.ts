import type { OcctKernel, ShapeHandle } from "occt-wasm";

/**
 * Checks that an ASCII OCCT BREP string has no NUL bytes and closes every entry in its
 * `TShapes N` table with a standalone `*` terminator. OpenCascade's `BRepTools::Read`
 * loops looking for `*` without stopping at EOF, so a truncated or NUL-clipped stored
 * `cadBrep` spins for ~20 s allocating until WebAssembly hits OOM.
 */
export function isCompleteBrepText(text: string): boolean {
  if (!text || text.includes("\0")) return false;
  const header = /(?:^|[\r\n])TShapes\s+(\d+)(?=[\r\n\s]|$)/.exec(text);
  if (!header) return false;
  const expected = Number(header[1]);
  if (!Number.isSafeInteger(expected) || expected < 0) return false;
  let stars = 0;
  let i = header.index + header[0].length;
  const len = text.length;
  while (i < len && stars < expected) {
    if (text.charCodeAt(i) === 42 /* '*' */) {
      const prev = i > 0 ? text.charCodeAt(i - 1) : 32;
      const next = i + 1 < len ? text.charCodeAt(i + 1) : 32;
      if (prev <= 32 && next <= 32) stars += 1;
    }
    i += 1;
  }
  return stars >= expected;
}

export function fromBrepSafe(cad: OcctKernel, text: string): ShapeHandle {
  if (!isCompleteBrepText(text)) {
    throw new Error("Stored B-Rep data is truncated or incomplete");
  }
  return cad.fromBREP(text);
}
