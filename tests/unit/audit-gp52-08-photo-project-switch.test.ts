import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

/* Reading a photo takes a moment: a design opened meanwhile must not get the shape (or the change) meant for the one before. */
describe("a photo read for the AI bridge", () => {
  it("is used only in the design it was asked for", () => {
    const reads = [...editor.matchAll(/await (?:shadePhotosFromRequest|lithophaneFromRequest)\(/g)];
    expect(reads).toHaveLength(4);
    for (const { index } of reads) {
      expect(editor.slice(index - 260, index)).toContain("const photoProjectId = projectInfoRef.current.projectId;");
      expect(editor.slice(index, index + 1100)).toMatch(/if \(projectInfoRef\.current\.projectId !== photoProjectId\) throw new Error\("The project changed while (?:creating|updating) the object"\)/);
    }
  });
});
