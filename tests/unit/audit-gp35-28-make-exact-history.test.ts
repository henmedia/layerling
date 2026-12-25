import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/*
 * Audit gp35-28: Make exact may take minutes, and the history can be opened meanwhile. Nothing is laid into the design
 * under the history view; that the work is dropped is said, or the body stays a mesh without a word. No CAD worker runs
 * in a unit test, so the source is read here, as in makeExactWorkingNotice.test.ts.
 */
const editor = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8");

describe("audit gp35-28: Make exact ends while the history is open", () => {
  it.each(["const makeSelectedExact = useCallback(", "const takeExactOffer = useCallback("])("%s says that nothing was changed", (start) => {
    const from = editor.indexOf("await makeExactShape(", editor.indexOf(start));
    const after = editor.slice(from, editor.indexOf("commitShapes(", from)).replace(/\s+/g, " ");
    expect(after).toContain("if (projectInfoRef.current.projectId !== sourceProjectId) return;");
    expect(after).toContain('if (historyViewStateRef.current) { setNotice(t("status.historyViewBlocksEdits"), true); return; }');
  });
});
