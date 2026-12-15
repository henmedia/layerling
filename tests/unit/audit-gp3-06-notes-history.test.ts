import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useEditorNotes } from "@/lib/useEditorNotes";
import type { WorkplaneNote } from "@/types/layerling";

describe("audit gp3-06: fresh note transient typing + onTextCommit", () => {
  it("replaces the creation history step when onTextCommit ({}) fires within the 700ms debounce window", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const editorHistory: { notes: WorkplaneNote[] }[] = [{ notes: [] }];
      const notesRef = { current: [] as WorkplaneNote[] };
      const commits: Array<{ notes: WorkplaneNote[]; replaceLatest?: boolean }> = [];
      let editorApi!: ReturnType<typeof useEditorNotes>;
      function EditorHarness() {
        editorApi = useEditorNotes({
          notesRef,
          setNotes: () => undefined,
          commitNotes: (next, _message, replaceLatest) => {
            notesRef.current = next;
            commits.push({ notes: next, replaceLatest });
            if (replaceLatest) editorHistory[editorHistory.length - 1] = { notes: next };
            else editorHistory.push({ notes: next });
          },
          setNotice: () => undefined,
          setNotesVisible: () => undefined,
          getLatestHistoryEntry: () => editorHistory[editorHistory.length - 1],
        });
        return null;
      }
      renderToString(React.createElement(EditorHarness));

      const id = editorApi.addNote({ x: 1, y: 2, z: 3 });
      expect(id).toBeTruthy();
      expect(editorHistory).toHaveLength(2);

      // Simulate WorkplaneViewport onTextChange (transient=true) then blur/Escape onTextCommit ({}) within 700ms.
      editorApi.updateNote(id!, { text: "H" }, true);
      editorApi.updateNote(id!, { text: "Hello" }, true);
      editorApi.updateNote(id!, {});

      expect(commits.at(-1)?.replaceLatest).toBe(true);
      expect(editorHistory).toHaveLength(2);
      expect(editorHistory[1].notes[0].text).toBe("Hello");

      // A later non-text edit or second text edit must append a new history step.
      editorApi.updateNote(id!, { text: "Hello again" }, true);
      editorApi.updateNote(id!, {});
      expect(commits.at(-1)?.replaceLatest).toBe(false);
      expect(editorHistory).toHaveLength(3);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
