// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoteOverlay, PointCoordinateField } from "@/components/workplane/ViewportOverlays";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("audit gp14-18: NoteText and PointCoordinateField IME composing Escape guard", () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
  });

  it("NoteText ignores Escape while IME is composing and still cancels when not composing", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onTextChange = vi.fn();
    const onTextCommit = vi.fn();

    act(() => {
      root!.render(createElement(NoteOverlay, {
        overlay: {
          notes: [{
            id: "note-1",
            index: 0,
            text: "Original",
            collapsed: false,
            attached: false,
            point: false,
            forAi: false,
            reply: "",
            x: 0,
            y: 0,
            z: 0,
            screenX: 100,
            screenY: 100,
            behind: false,
            flipped: false,
          }],
        },
        editingId: "note-1",
        onPinPointerDown: vi.fn(),
        onPinPointerMove: vi.fn(),
        onPinPointerUp: vi.fn(),
        onToggle: vi.fn(),
        onTextChange,
        onTextCommit,
        onRemove: vi.fn(),
        onEditingIdChange: vi.fn(),
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onPointChange: vi.fn(),
        pointCardOffset: { x: 0, y: 0 },
        pointCardOffsets: {},
        onPointCardOffsetChange: vi.fn(),
      }));
    });

    const area = host.querySelector<HTMLTextAreaElement>("textarea.note-text")!;
    expect(area).not.toBeNull();
    act(() => area.focus());
    act(() => setNativeValue(area, "Updated"));
    expect(area.value).toBe("Updated");
    onTextChange.mockClear();

    // Composing Escape must NOT revert or blur
    act(() => {
      area.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true }));
    });
    expect(document.activeElement).toBe(area);
    expect(area.value).toBe("Updated");
    expect(onTextChange).not.toHaveBeenCalled();

    // Non-composing Escape still reverts and blurs
    act(() => {
      area.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: false, bubbles: true }));
    });
    expect(document.activeElement).not.toBe(area);
    expect(onTextChange).toHaveBeenCalledWith("note-1", "Original");
  });

  it("PointCoordinateField ignores Escape and Enter while IME is composing and still cancels on plain Escape", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onCommit = vi.fn();

    act(() => {
      root!.render(createElement(PointCoordinateField, {
        label: "X",
        value: 10,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onCommit,
      }));
    });

    const input = host.querySelector<HTMLInputElement>("input")!;
    expect(input).not.toBeNull();
    act(() => input.focus());
    act(() => setNativeValue(input, "25"));
    expect(input.value).toBe("25");

    // Composing Escape must NOT cancel or blur
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true }));
    });
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("25");
    expect(onCommit).not.toHaveBeenCalled();

    // Composing Enter must NOT commit or blur
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }));
    });
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("25");
    expect(onCommit).not.toHaveBeenCalled();

    // Non-composing Escape still cancels and blurs without committing
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: false, bubbles: true }));
    });
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe("10.00");
    expect(onCommit).not.toHaveBeenCalled();
  });
});
