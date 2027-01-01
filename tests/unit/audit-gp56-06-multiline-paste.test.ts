// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TextBlockCard, TextProperty, type TextBlockNewLine } from "@/components/workplane/ShapeInspector";
import { offersTextBlock } from "@/lib/textBlock";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pasteInto(input: HTMLInputElement, text: string, start: number, end = start) {
  let event!: Event;
  act(() => {
    input.focus();
    input.setSelectionRange(start, end);
    event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { getData: (type: string) => (type === "text/plain" ? text : "") },
    });
    input.dispatchEvent(event);
  });
  return event;
}

describe("multi-line paste in TextProperty (GP56-06)", () => {
  it("hands multi-line paste to onNewLine with cursor/selection replaced and normalized newlines", () => {
    const onNewLine = vi.fn();
    const onChange = vi.fn();
    act(() => root.render(createElement(TextProperty, { type: "text", label: "Text", value: "HELLO", onNewLine, onChange })));
    const input = host.querySelector("input")!;

    const ev1 = pasteInto(input, "A\nB", 3, 3);
    expect(ev1.defaultPrevented).toBe(true);
    expect(onNewLine).toHaveBeenCalledWith("HEL", "LO", "A\nB");
    expect(onChange).not.toHaveBeenCalled();

    const ev2 = pasteInto(input, "Line 1\r\n\r\nLine 2\r\n", 1, 4);
    expect(ev2.defaultPrevented).toBe(true);
    expect(onNewLine).toHaveBeenLastCalledWith("H", "O", "Line 1\n\nLine 2\n");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("leaves single-line pastes (even with trailing/leading newlines) as normal paste", () => {
    const onNewLine = vi.fn();
    act(() => root.render(createElement(TextProperty, { type: "text", label: "Text", value: "HELLO", onNewLine, onChange: vi.fn() })));
    const input = host.querySelector("input")!;

    for (const single of ["WORLD", "WORLD\n", "WORLD\r\n", "\n  WORLD  \n", "\n\n   \n"]) {
      const ev = pasteInto(input, single, 5);
      expect(ev.defaultPrevented, JSON.stringify(single)).toBe(false);
    }
    expect(onNewLine).not.toHaveBeenCalled();
  });

  it("does not intercept paste when onNewLine is unset or field is disabled", () => {
    const onNewLine = vi.fn();
    act(() => root.render(createElement(TextProperty, { type: "text", label: "Text", value: "HELLO", onChange: vi.fn() })));
    const plainInput = host.querySelector("input")!;
    expect(pasteInto(plainInput, "A\nB", 2).defaultPrevented).toBe(false);

    act(() => root.render(createElement(TextProperty, { type: "text", label: "Text", value: "HELLO", disabled: true, onNewLine, onChange: vi.fn() })));
    const disabledInput = host.querySelector("input")!;
    expect(pasteInto(disabledInput, "A\nB", 2).defaultPrevented).toBe(false);
    expect(onNewLine).not.toHaveBeenCalled();
  });

  it("does not offer text block (and thus onNewLine) for locked or curved text", () => {
    const textAsset = toolbarShapeAssets.find((entry) => entry.kind === "text")!;
    const base = makeShapeFromAsset(textAsset, { x: 0, z: 0 });
    expect(offersTextBlock(base)).toBe(true);
    expect(offersTextBlock({ ...base, locked: true })).toBe(false);
    expect(offersTextBlock({ ...base, textCurved: true })).toBe(false);
  });

  it("opens TextBlockCard with pasted lines spliced at cursor and cursor after inserted text", () => {
    const onTextChange = vi.fn();
    const onTextBlock = vi.fn();
    let held: TextBlockNewLine | null = null;
    const render = () => act(() => root.render(createElement("div", null,
      createElement(TextProperty, {
        type: "text",
        label: "Text",
        value: "HELLO",
        onNewLine: (before, after, inserted = "\n") => {
          held = { shapeId: "t", value: `${before}${inserted}${after}`, cursor: before.length + inserted.length };
        },
        onChange: vi.fn(),
      }),
      createElement(TextBlockCard, {
        shapeId: "t",
        text: "HELLO",
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        disabled: false,
        newLine: held,
        onNewLineTaken: () => { held = null; },
        onTextChange,
        onTextBlock,
      }),
    )));
    render();
    const input = host.querySelector("input")!;
    pasteInto(input, "one\ntwo", 1, 4);
    render();
    const area = host.querySelector<HTMLTextAreaElement>("textarea")!;
    expect(area).not.toBeNull();
    expect(area.value).toBe("Hone\ntwoO");
    expect(area.selectionStart).toBe(8);
    expect(document.activeElement).toBe(area);
  });

  it("wires inserted text in ShapeInspector onNewLine callback", () => {
    const source = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");
    expect(source).toContain('onNewLine: (before: string, after: string, inserted = "\\n") => setTextNewLine({ shapeId: shape.id, value: `${before}${inserted}${after}`, cursor: before.length + inserted.length })');
  });
});
