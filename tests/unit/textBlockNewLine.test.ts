// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TextBlockCard, TextProperty, type TextBlockNewLine } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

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

const onTextChange = vi.fn();
const onTextBlock = vi.fn();

function card(text: string, newLine: TextBlockNewLine | null = null) {
  act(() => root.render(createElement(TextBlockCard, { shapeId: "t", text, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, newLine, onTextChange, onTextBlock })));
}

const area = () => host.querySelector<HTMLTextAreaElement>("textarea")!;
const button = () => host.querySelector<HTMLButtonElement>(".inspector-action-button")!;

function type(value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area(), value);
    area().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("text block: one line, and Alt+Enter in the Text field (Discussion #3321)", () => {
  beforeEach(() => {
    onTextChange.mockClear();
    onTextBlock.mockClear();
  });

  it("changes the text itself with a single line, and makes a block of several", () => {
    card("2");
    act(() => host.querySelector<HTMLButtonElement>(".property-card-header")!.click());
    expect(button().disabled).toBe(true);
    type("3");
    expect(button().disabled).toBe(false);
    act(() => button().click());
    expect(onTextChange).toHaveBeenCalledWith("3");
    expect(onTextBlock).not.toHaveBeenCalled();
    type("3\n4");
    act(() => button().click());
    expect(onTextBlock.mock.calls[0][0]).toEqual(["3", "4"]);
    expect(onTextChange).toHaveBeenCalledTimes(1);
  });

  it("follows the Text field, but keeps lines being written", () => {
    card("A");
    act(() => host.querySelector<HTMLButtonElement>(".property-card-header")!.click());
    card("AB");
    expect(area().value).toBe("AB\n");
    type("AB\nC");
    card("ABD");
    expect(area().value).toBe("AB\nC");
  });

  it("opens with the new line and puts the cursor there, each time anew", () => {
    card("HELLO");
    expect(area()).toBeNull();
    card("HELLO", { shapeId: "t", value: "HEL\nLO", cursor: 4 });
    expect(area().value).toBe("HEL\nLO");
    expect(document.activeElement).toBe(area());
    expect(area().selectionStart).toBe(4);
    act(() => area().blur());
    card("HELLO", { shapeId: "t", value: "HEL\nLO", cursor: 4 });
    expect(document.activeElement).toBe(area());
  });

  it("puts the cursor at the new line in a card that is open already", () => {
    card("HELLO");
    act(() => host.querySelector<HTMLButtonElement>(".property-card-header")!.click());
    card("HELLO", { shapeId: "t", value: "HEL\nLO", cursor: 4 });
    expect(area().value).toBe("HEL\nLO");
    expect(document.activeElement).toBe(area());
    expect(area().selectionStart).toBe(4);
  });

  it("takes the new line once, so the card stays closed when the text is selected again", () => {
    let held: TextBlockNewLine | null = { shapeId: "t", value: "A\nB", cursor: 2 };
    const render = () => act(() => root.render(createElement(TextBlockCard, { shapeId: "t", text: "AB", workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, newLine: held, onNewLineTaken: () => { held = null; }, onTextChange, onTextBlock })));
    render();
    expect(held).toBeNull();
    render();
    expect(area().value).toBe("A\nB");
    expect(document.activeElement).toBe(area());
    act(() => root.render(null));
    render();
    expect(area()).toBeNull();
  });

  it("hands on Alt+Enter only, with what is typed and the cursor", () => {
    const onNewLine = vi.fn();
    act(() => root.render(createElement(TextProperty, { type: "text", label: "Text", value: "HELLO", onNewLine, onChange: vi.fn() })));
    const input = host.querySelector("input")!;
    const press = (altKey: boolean) => act(() => {
      input.focus();
      input.setSelectionRange(3, 3);
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", altKey, bubbles: true, cancelable: true }));
    });
    press(false);
    expect(onNewLine).not.toHaveBeenCalled();
    press(true);
    expect(onNewLine).toHaveBeenCalledWith("HEL", "LO");
    act(() => {
      input.focus();
      input.setSelectionRange(1, 4);
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", altKey: true, bubbles: true, cancelable: true }));
    });
    expect(onNewLine).toHaveBeenLastCalledWith("H", "O");
  });

  it("stands below the properties, which hold the text", () => {
    const source = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");
    const properties = source.indexOf('data-linked-card="properties"');
    expect(source.indexOf("<TextBlockCard key=")).toBeGreaterThan(properties);
    expect(source.indexOf("<NameListCard key=")).toBeGreaterThan(properties);
  });
});
