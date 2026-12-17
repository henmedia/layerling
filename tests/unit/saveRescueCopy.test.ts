import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { editorHistoryForExport, type EditorHistoryEntry } from "@/lib/editorHistory";

/*
 * "Save a copy to this computer" in the note "This design is not saved" (Facebook user group, 16.12.2026). The editor
 * hands the note a save of the design as it is now, without its history, as a download: small, and on the disk instead
 * of in the browser's full storage.
 */
const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function rescueCopyBody() {
  const start = editorSource.indexOf("const saveRescueCopy = useCallback(");
  expect(start).toBeGreaterThan(0);
  return editorSource.slice(start, editorSource.indexOf("}, []);", start));
}

describe("the rescue copy of a design that cannot be saved", () => {
  it("is a download of the design with no history steps", () => {
    expect(rescueCopyBody()).toMatch(/exportLylDesignRef\.current\(projectInfoRef\.current\.projectName, 0, "download"\)/);
  });

  it("closes the History view first, so the copy is of the design and not of the state it shows", () => {
    const body = rescueCopyBody();
    expect(body.indexOf("historyViewStateRef.current = null")).toBeGreaterThan(0);
    expect(body.indexOf("historyViewStateRef.current = null")).toBeLessThan(body.indexOf("exportLylDesignRef.current("));
  });

  it("is what the note's button runs, and waits while a save runs", () => {
    expect(editorSource).toMatch(/<UnsavedDesignBanner [^>]*onSaveCopy=\{saveRescueCopy\} savingCopy=\{lylExporting\}/);
  });

  it("keeps only the state the design stands at: no step to go back to", () => {
    const entry = (id: string) => ({ shapes: [{ id }] }) as unknown as EditorHistoryEntry;
    const entries = [entry("a"), entry("b"), entry("c"), entry("d")];
    expect(editorHistoryForExport(entries, 3, 0)).toEqual({ entries: [entries[3]], index: 0 });
    expect(editorHistoryForExport(entries, 1, 0)).toEqual({ entries: [entries[1]], index: 0 });
  });
});
