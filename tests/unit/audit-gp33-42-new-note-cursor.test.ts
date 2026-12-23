// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { act, createElement, useEffect, useRef, useState, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NoteOverlay, PointCoordinateField, syncNoteOverlay, type NoteOverlayState, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { keepFocusFromPress } from "@/lib/blurActiveTextField";
import { useEditorNotes } from "@/lib/useEditorNotes";
import { useNewNoteInView } from "@/lib/useNewNoteInView";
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

  it("does not fold the new note shut with the click of the finger that placed it, only with a press on its pin", () => {
    const onToggle = vi.fn();
    overlay(["a"], "a", { onToggle });
    const pin = host.querySelector(".note-pin")!;
    const click = (detail: number) => act(() => void pin.dispatchEvent(new MouseEvent("click", { bubbles: true, detail })));
    // The browser sends the tap's click to the pin that stands under the finger by then.
    click(1);
    expect(onToggle).not.toHaveBeenCalled();
    act(() => void pin.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })));
    click(1);
    expect(onToggle).toHaveBeenCalledTimes(1);
    // Enter or Space on the pin.
    click(0);
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it("puts a view back that typing at its lower edge has scrolled, once the field is left", () => {
    const [field] = overlay(["a"], "a");
    host.style.overflow = "hidden";
    host.scrollTop = 50;
    act(() => field.blur());
    expect(host.scrollTop).toBe(0);
  });

  it("puts the view back too when the note goes while one types in it", () => {
    overlay(["a", "b"], "a");
    host.style.overflow = "hidden";
    host.scrollTop = 35;
    // Another note going, with the cursor elsewhere, leaves the view as it is.
    overlay(["a"], "a");
    expect(host.scrollTop).toBe(35);
    overlay([], null);
    expect(host.scrollTop).toBe(0);
  });

  it("puts the view back after a coordinate of a reference point, left or gone with it, each direction only where it is clipped", () => {
    const field = () => host.querySelector<HTMLInputElement>("input")!;
    const show = (shown: boolean) => act(() => root.render(shown ? createElement(PointCoordinateField, { label: "X", value: 1, workspace: DEFAULT_WORKPLANE_WORKSPACE, onCommit: () => undefined }) : null));
    const scrollTo = (x: string, y: string) => {
      host.style.overflowX = x;
      host.style.overflowY = y;
      host.scrollTop = 42;
      host.scrollLeft = 7;
      act(() => field().focus());
    };
    const scrolled = () => [host.scrollTop, host.scrollLeft];
    show(true);
    scrollTo("hidden", "hidden");
    act(() => field().blur());
    expect(scrolled()).toEqual([0, 0]);
    scrollTo("auto", "hidden");
    act(() => field().blur());
    expect(scrolled()).toEqual([0, 7]);
    scrollTo("hidden", "auto");
    act(() => field().blur());
    expect(scrolled()).toEqual([42, 0]);
    scrollTo("hidden", "hidden");
    show(false);
    expect(scrolled()).toEqual([0, 0]);
  });

  it("is what both views ask for: the 3D view takes the id of the note it placed", () => {
    const viewport = source("apps/web/src/components/WorkplaneViewport.tsx");
    const start = viewport.indexOf("if (noteModeRef.current) {\n        event.preventDefault();");
    expect(start).toBeGreaterThan(0);
    const press = viewport.slice(start, viewport.indexOf("onNoteModeChange?.(false);", start));
    expect(press).toMatch(/const placed = anchor \? onNoteAdd\?\.\(anchor\) : null;\s+if \(placed\) \{[^}]*setEditingNoteId\(placed\);\s+keepFocusFromPress\(\);/);
    expect(source("apps/web/src/components/SketchWorkspace.tsx")).toMatch(/const placed = onAddNote!\(notePoint\);\s+setEditingNoteId\(placed\);\s+if \(placed\) keepFocusFromPress\(\);/);
    expect(viewport).toContain("useNewNoteInView(threeRef, notes, notesVisible, editingNoteId, noteOverlayRef, setNoteOverlay);");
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
    // A second one without a press before it, as a script or a pen sends it, is not held.
    expect(press()).toBe(false);
    // On a touch screen the press may have no mousedown at all: the next press ends it.
    keepFocusFromPress();
    host.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(press()).toBe(false);
  });

  it("has the field of the 3D view up and the cursor in it before the browser goes on after the press", async () => {
    const camera = new THREE.PerspectiveCamera(45, 4 / 3, 0.1, 6000);
    camera.position.set(0, 0, 50);
    const state = {
      camera, scene: new THREE.Scene(), shapeLayer: new THREE.Group(), shapeRecords: new Map(),
      renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) }, getSize: (size: THREE.Vector2) => size.set(800, 600) },
    } as unknown as ThreeState;
    const nothing = () => undefined;
    const View = () => {
      const [notes, setNotes] = useState<WorkplaneNote[]>([{ id: "a", text: "First", x: 0, y: 0, z: 0 }]);
      const [editingId, setEditingId] = useState<string | null>(null);
      const [shown, setShown] = useState<NoteOverlayState | null>(null);
      const stateRef = useRef<ThreeState | null>(state);
      const shownRef = useRef<NoteOverlayState | null>(null);
      useNewNoteInView(stateRef, notes, true, editingId, shownRef, setShown);
      // As the view does it for every change of the notes.
      useEffect(() => syncNoteOverlay(state, notes, true, shownRef, setShown), [notes]);
      return createElement("div", { id: "view", onPointerDown: () => {
        setNotes((before) => [...before, { id: "b", text: "", x: 1, y: 0, z: 0 }]);
        setEditingId("b");
      } }, shown && createElement(NoteOverlay, {
        overlay: shown, editingId, workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onPinPointerDown: nothing, onPinPointerMove: nothing, onPinPointerUp: nothing, onToggle: nothing, onTextChange: nothing, onTextCommit: nothing,
        onRemove: nothing, onEditingIdChange: nothing, onPointChange: nothing, pointCardOffset: { x: 0, y: 0 }, pointCardOffsets: {}, onPointCardOffsetChange: nothing,
      }));
    };
    act(() => root.render(createElement(View)));
    expect(host.querySelectorAll(".note-text")).toHaveLength(1);
    const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    flags.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      host.querySelector("#view")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      // Only what is still part of the press runs here: no timer, no task.
      for (let index = 0; index < 5; index += 1) await Promise.resolve();
      const fields = host.querySelectorAll(".note-text");
      expect(fields).toHaveLength(2);
      expect(document.activeElement).toBe(fields[1]);
    } finally {
      flags.IS_REACT_ACT_ENVIRONMENT = true;
    }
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
