import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");

function between(source: string, from: string, to: string) {
  const start = source.indexOf(from);
  expect(start, from).toBeGreaterThan(-1);
  const end = source.indexOf(to, start + from.length);
  expect(end, to).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-53: W and Alt+W stay quiet during every active drag", () => {
  it("guards W and Alt+W with all 9 active drag refs checked by Escape", () => {
    const block = between(viewport, "const editsHeld = editorEditKeysHeld();", "if (event.key === \"Escape\"");
    const refs = [
      "transformRef.current",
      "dragRef.current",
      "marqueeRef.current",
      "moldDragRef.current",
      "splitDragRef.current",
      "pivotDragCleanupRef.current",
      "paintBrushRef.current",
      "paintLassoRef.current",
      "gridfinityDividerDragRef.current",
    ];
    for (const ref of refs) {
      expect(block, `missing ${ref} in dragging guard`).toContain(ref);
    }
    const keys = between(viewport, "isLetterPressed(event, \"w\")", "} else if (key === \"f\" && (event.ctrlKey");
    expect(viewport).toContain("} else if (!editsHeld && !dragging && event.altKey && !event.ctrlKey && !event.metaKey && isLetterPressed(event, \"w\")) {");
    expect(keys).toContain("} else if (!editsHeld && !dragging && key === \"w\"");
  });
});
