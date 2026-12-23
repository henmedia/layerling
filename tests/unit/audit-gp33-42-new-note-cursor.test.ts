// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NoteOverlay } from "@/components/workplane/ViewportOverlays";
import { keepFocusFromPress } from "@/lib/blurActiveTextField";
import { useEditorNotes } from "@/lib/useEditorNotes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneNote } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Audit gp33-42: a new note has the cursor at once", () => {
  let root: Root;
  let host: HTMLDivElement;
  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  const note = (id: string) => ({ id, index: 1, text: "", collapsed: false, attached: false, point: false, forAi: false, reply: "", x: 0, y: 0, z: 0, screenX: 1, screenY: 1, behind: false, flipped: false });
  const overlay = (ids: string[], editingId: string | null, more: Partial<ComponentProps<typeof NoteOverlay>> = {}) => {
    const nothing = () => undefined;
    act(() => root.render(createElement(NoteOverlay, {
      overlay: { notes: ids.map(note) } as ComponentProps<typeof NoteOverlay>["overlay"], editingId, workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onPinPointerDown: nothing, onPinPointerMove: nothing, onPinPointerUp: nothing, onToggle: nothing, onTextChange: nothing, onTextCommit: nothing,
      onRemove: nothing, onEditingIdChange: nothing, onPointChange: nothing, pointCardOffset: { x: 0, y: 0 }, pointCardOffsets: {}, onPointCardOffsetChange: nothing, ...more,
    })));
    return [...host.querySelectorAll<HTMLTextAreaElement>(".note-text")];
  };

  it("opens the card of the note just placed with the cursor in it, without scrolling the view, and no other", () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    overlay(["a"], null);
    expect(document.activeElement).toBe(document.body);
    const [, placed] = overlay(["a", "b"], "b");
    expect(document.activeElement).toBe(placed);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });

  it("is what both views ask for: the 3D view takes the id of the note it placed", () => {
    const viewport = source("apps/web/src/components/WorkplaneViewport.tsx");
    const start = viewport.indexOf("if (noteModeRef.current) {\n        event.preventDefault();");
    expect(start).toBeGreaterThan(0);
    const press = viewport.slice(start, viewport.indexOf("onNoteModeChange?.(false);", start));
    expect(press).toMatch(/const placed = anchor \? onNoteAdd\?\.\(anchor\) : null;\s+if \(placed\) \{[^}]*setEditingNoteId\(placed\);\s+keepFocusFromPress\(\);/);
    expect(source("apps/web/src/components/SketchWorkspace.tsx")).toMatch(/setEditingNoteId\(onAddNote!\(notePoint\)\);\s+keepFocusFromPress\(\);/);
  });

  it("keeps the mousedown of that press from taking the cursor away, and of that press only", () => {
    const press = () => {
      const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      host.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(press()).toBe(false);
    keepFocusFromPress();
    expect(press()).toBe(true);
    host.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(press()).toBe(false);
  });

  it("left without a word typed, adds no step, and the first text is still one step with the note", () => {
    vi.useFakeTimers();
    try {
      const history: WorkplaneNote[][] = [[]];
      const commits: boolean[] = [];
      const notesRef = { current: [] as WorkplaneNote[] };
      let api!: ReturnType<typeof useEditorNotes>;
      const Editor = () => {
        api = useEditorNotes({
          notesRef,
          setNotes: () => undefined,
          commitNotes: (next, _message, replaceLatest = false) => {
            notesRef.current = next;
            commits.push(replaceLatest);
            if (replaceLatest) history[history.length - 1] = next;
            else history.push(next);
          },
          setNotice: () => undefined,
          setNotesVisible: () => undefined,
          getLatestHistoryEntry: () => history[history.length - 1],
        });
        return null;
      };
      act(() => root.render(createElement(Editor)));
      const id = api.addNote({ x: 0, y: 0, z: 0 })!;
      // The cursor is in the field, one clicks elsewhere and comes back later.
      api.updateNote(id, {});
      expect(commits).toEqual([false]);
      api.updateNote(id, { text: "Lid" }, true);
      api.updateNote(id, {});
      expect(commits).toEqual([false, true]);
      expect(history).toHaveLength(2);
      expect(history[1][0].text).toBe("Lid");
    } finally {
      vi.useRealTimers();
    }
  });
});
