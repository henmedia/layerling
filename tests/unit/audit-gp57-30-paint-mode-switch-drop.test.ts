import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import type { PaintToolMode } from "@/lib/paint";

const viewportSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");

describe("audit gp57-30: PaintPanel drops in-progress brush/circle/smooth/fill drag on any mode switch", () => {
  it("drops an active paintBrushRef drag when switching between brush, circle, smooth, or fill", () => {
    const src = viewportSource();
    const startAnchor = "// The tool closed or turned to another mode: a brush line or a magnetic lasso half drawn goes with it.";
    const endAnchor = "// What a drag with the fill has lit shows the colour";
    const start = src.indexOf(startAnchor);
    const end = src.indexOf(endAnchor, start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);

    const snippet = ts.transpileModule(
      src.slice(start, end),
      { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
    ).outputText;

    const runEffect = (activeMode: PaintToolMode, nextMode: PaintToolMode | "pick" | undefined) => {
      const dropPaintStroke = vi.fn();
      const endPaintMagnet = vi.fn();
      let captured: (() => void) | null = null;
      const paintBrushRef = {
        current: {
          mode: activeMode,
          pointerId: 1,
          samples: [],
          marks: [],
          ...(activeMode === "fill" ? { fill: {} } : {}),
        },
      };
      const paintMagnetRef = { current: null };
      const paintPick = nextMode ? { mode: nextMode } : null;
      new Function(
        "useEffect", "paintBrushRef", "paintPick", "dropPaintStroke", "paintMagnetRef", "endPaintMagnet",
        snippet,
      )(
        (fn: () => void) => { captured = fn; },
        paintBrushRef,
        paintPick,
        dropPaintStroke,
        paintMagnetRef,
        endPaintMagnet,
      );
      captured!();
      return dropPaintStroke;
    };

    // Switching across brush-like modes MUST drop the in-progress stroke!
    for (const [from, to] of [
      ["circle", "brush"],
      ["brush", "circle"],
      ["brush", "smooth"],
      ["smooth", "brush"],
      ["circle", "smooth"],
      ["fill", "brush"],
      ["brush", "fill"],
      ["brush", undefined],
    ] as const) {
      expect(runEffect(from, to), `switch ${from} -> ${String(to)}`).toHaveBeenCalledWith("brush");
    }

    // Staying in the same mode must NOT drop the stroke.
    for (const same of ["brush", "circle", "smooth", "fill"] as const) {
      expect(runEffect(same, same), `same mode ${same}`).not.toHaveBeenCalled();
    }

    // Both paintBrushRef creation sites must record the starting mode.
    expect(src).toMatch(/paintBrushRef\.current\s*=\s*\{\s*mode:\s*paintPickRef\.current\.mode,/);
    expect(src).toMatch(/paintBrushRef\.current\s*=\s*\{\s*mode:\s*"fill",/);
  });
});
