import { describe, expect, it } from "vitest";
import { editorSource } from "./editorPiece";

describe("a drag computes from the newest scene", () => {
  it("brings the scene ref up to date with the drawing, not in a passive effect that can run after the next pointer event", () => {
    const before = editorSource('window.addEventListener("storage", onStorage);', "shapesRef.current = shapes;\n  }, [shapes]);");
    expect(before.slice(before.lastIndexOf("use"))).toMatch(/^useLayoutEffect\(\(\) => \{\s*$/);
  });
});
