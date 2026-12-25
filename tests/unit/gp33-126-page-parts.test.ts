import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Audit gp33-126 (Antigravity A6): the start page loads parts of the program when they are needed. A file of the program
 * damaged in this browser is replaced only where the loading goes through loadRepairing (lib/programFileRepair.ts), so
 * a part loaded past it kept a design from opening for good.
 */
describe("the parts the start page loads later", () => {
  it("all come through loadRepairing, or through lazyPanel and the editor's loader, which use it", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8").replaceAll(/typeof import\("[^"]+"\)/g, "");
    const editor = page.match(/async function loadEditorModule[\s\S]*?\n}|function loadEditorModule[\s\S]*?\n}|const loadEditorModule[\s\S]*?\n};/)?.[0] ?? "";
    expect(editor).toContain("LayerlingEditor");
    expect(page).toContain("loadRepairing(loadEditorModule)");
    const loose = page.replace(editor, "").split("\n").flatMap((line) => {
      const rest = line.replaceAll(/(?:loadRepairing|lazyPanel)\(\(\) => import\("[^"]+"\)/g, "");
      return /\bimport\("/.test(rest) ? [line.trim()] : [];
    });
    expect(loose).toEqual([]);
  });
});
