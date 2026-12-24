import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sharedProjectSaveTarget } from "@/lib/sharedProjectTarget";

const source = (path: string) => readFileSync(resolve(__dirname, "../../apps/web/src", path), "utf8");

/** The text from `start` up to the next `end`. */
function slice(text: string, start: string, end: string) {
  const from = text.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = text.indexOf(end, from + start.length);
  expect(to).toBeGreaterThan(from);
  return text.slice(from, to);
}

const editor = source("components/LayerlingEditor.tsx");
const page = source("app/page.tsx");

describe("#11 a state from the History view never takes the design's file or server copy", () => {
  const run = slice(editor, "const runLylExport = useCallback(", "const exportLylDesign = useCallback(");

  it("turns Ctrl+S in the History view into Save as, before the linked file is looked up", () => {
    const turn = run.indexOf('if (savingHistoryView && target === "file") target = "fileAs";');
    expect(turn).toBeGreaterThan(-1);
    expect(turn).toBeLessThan(run.indexOf("linkedLylFile(projectId)"));
  });

  it("neither remembers, forgets nor offers to rename for the viewed state", () => {
    expect(run).toContain("if (!partShapes && !savingHistoryView) rememberLylFile(");
    expect(run).toContain("if (!partShapes && !savingHistoryView) forgetLylFile(");
    expect(run).toContain("const offerRename = !partShapes && !savingHistoryView && pickedNewFile");
    expect(run).toContain("detached: savingHistoryView");
  });

  it("a detached server save writes a new file and leaves the binding", () => {
    const save = slice(page, "const saveActiveProjectToShared = useCallback(", "const saveExportFileToShared = useCallback(");
    expect(save).toContain("binding: detached ? undefined : activeProject.sharedProject");
    expect(save).toMatch(/if \(!detached\) \{\s*setSharedBindingNow\(/);
    // Without a binding the same name is never "back to the source": the server refuses to write over it (If-None-Match).
    expect(sharedProjectSaveTarget({ projectName: "Gearbox", exportName: "Gearbox", binding: undefined })).toEqual({ fileName: "Gearbox.lyl", saveBackToSource: false });
  });
});

describe("#12 attached files count as a change", () => {
  it("the backup restore compares attachments", () => {
    const fingerprint = slice(page, "function designContentFingerprint(", "\n}\n");
    expect(fingerprint).toContain("attachmentsFingerprint(entry.attachments ?? [])");
  });

  it("the timed snapshot looks at the attachments too", () => {
    expect(editor).toContain("derefOrValue(previous.attachments) === source.attachments");
    expect(editor).toContain("attachments: projectAttachmentsRef.current };\n      const previous = snapshotSourceRef.current;");
  });
});

describe("#13 the bug report packs with less history when the whole does not fit", () => {
  it("goes through saveWithLessHistoryIfNeeded", () => {
    const report = slice(editor, "const saveBugReport = useCallback(", "\n  }, [");
    expect(report).toContain("saveWithLessHistoryIfNeeded(exportedHistory.entries, exportedHistory.index,");
    expect(report).toContain("status.savedWithLessHistory");
  });
});

describe("#14 a backup that cannot be opened keeps the window open with the reason", () => {
  it("closes only after onOpen succeeded", () => {
    const dialog = source("components/FileBackupsDialog.tsx");
    const open = slice(dialog, "const open = (backup: FileBackupMeta) =>", "const save = ");
    expect(open.indexOf("await onOpen(file, name)")).toBeLessThan(open.indexOf("onClose()"));
    expect(open).toContain(".ok === false");
  });
});

describe("#3, #10, #18 editor halves", () => {
  it("passes a round plate to both layer checks", () => {
    expect(editor.match(/round: Boolean\(printer\?\.round\)/g)?.length).toBe(2);
  });

  it("a stencil group made again keeps its own settings", () => {
    const build = slice(editor, "const buildStencilBridgeGroup = useCallback(", "\n  }, []);");
    expect(build).toContain("groupLinksOf(previous,");
    expect(build).toContain("pinnedSelections: previous.pinnedSelections");
    expect(build).not.toContain("paint:");
  });

  it("Done keeps formulas, the shape lock and the texture mask", () => {
    const rebuild = slice(editor, "const rebuildGroupFromParts = useCallback(", "\n  }, []);");
    expect(rebuild).toContain("formulas: original.formulas");
    expect(rebuild).toContain("shapeLocked: original.shapeLocked");
    expect(rebuild).toContain("surfaceTextureMask: original.surfaceTextureMask");
  });
});
