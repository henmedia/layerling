// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TagBackFields } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { TagBack } from "@/lib/tagBack";
import type { TextLayer } from "@/lib/textLayers";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.useRealTimers();
});

const layers: TextLayer[] = [
  { grow: 0, height: 1, color: "#ffffff" },
  { grow: 2, height: 3, color: "#000000" },
];

function render(back: TagBack | null, onChange: (back: TagBack | null) => void) {
  act(() => {
    root!.render(createElement(TagBackFields, { back, layers, flush: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange }));
  });
}

function type(area: HTMLTextAreaElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  act(() => {
    setter.call(area, text);
    area.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp4-08a: TagBackFields keeps typing that is newer than a build landing late", () => {
  it("does not throw away the text typed after the pause when the build of the earlier text arrives", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onChange = vi.fn();
    render(null, onChange);
    const area = host.querySelector<HTMLTextAreaElement>("textarea")!;

    type(area, "ABC");
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    const written = onChange.mock.calls[0][0] as TagBack;
    expect(written.text).toBe("ABC");

    // The user goes on typing while the tag (an icon tag: a debounce and a kernel build later) is still being built.
    type(area, "ABCD");
    // The build of "ABC" lands now.
    render(written, onChange);
    expect(area.value).toBe("ABCD");

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect((onChange.mock.calls[1][0] as TagBack).text).toBe("ABCD");
  });

  it("writes the waiting change with the newest back and onChange, not those of the render that started its timer", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const first = vi.fn();
    render(null, first);
    const area = host.querySelector<HTMLTextAreaElement>("textarea")!;

    type(area, "A");
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(first).toHaveBeenCalledTimes(1);
    const written = first.mock.calls[0][0] as TagBack;

    // The box is cleared while "A" is still being built; then the build lands, with a new onChange for the new body.
    type(area, "");
    const second = vi.fn();
    render(written, second);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    // The empty box takes the back off: compared against the back that landed, and sent through the newest onChange.
    expect(second).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith(null);
    expect(first).toHaveBeenCalledTimes(1);
  });

  it("still takes a back changed from outside while nothing waits to be written", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onChange = vi.fn();
    render({ text: "OLD", size: 4, depth: 0.8 }, onChange);
    const area = host.querySelector<HTMLTextAreaElement>("textarea")!;
    expect(area.value).toBe("OLD");
    render({ text: "NEW", size: 5, depth: 0.8 }, onChange);
    expect(area.value).toBe("NEW");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("takes an external change (such as Undo) while a local timer is pending and cancels the pending write", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onChange = vi.fn();
    render({ text: "OLD", size: 4, depth: 0.8 }, onChange);
    const area = host.querySelector<HTMLTextAreaElement>("textarea")!;

    type(area, "TYPED");
    expect(area.value).toBe("TYPED");

    // Before the 350 ms timer fires, Undo changes back from outside.
    render({ text: "UNDONE", size: 5, depth: 0.8 }, onChange);
    expect(area.value).toBe("UNDONE");

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(area.value).toBe("UNDONE");
  });
});
