// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectNameField } from "@/components/workplane/ProjectNameField";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.restoreAllMocks();
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("Audit gp24-08: ProjectNameField Escape and IME handling", () => {
  it("marks Escape handled and prevents default so open Split or Edge tools on window stay open", () => {
    const onProjectNameChange = vi.fn();
    const view = mount(createElement(ProjectNameField, {
      projectName: "Bracket",
      onProjectNameChange,
    }));
    const input = view.querySelector<HTMLInputElement>("input")!;
    act(() => {
      input.focus();
    });
    expect(document.activeElement).toBe(input);

    // Edit the draft, then cancel with Escape while a window keydown listener (like Split/EdgeModifier) is active.
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "Renamed");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(input.value).toBe("Renamed");

    let windowSawUnhandledEscape = false;
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !escapeWasHandled(event)) {
        windowSawUnhandledEscape = true;
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);
    try {
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
    } finally {
      window.removeEventListener("keydown", onWindowKeyDown);
    }

    expect(windowSawUnhandledEscape).toBe(false);
    expect(input.value).toBe("Bracket");
    expect(onProjectNameChange).not.toHaveBeenCalled();
  });

  it("ignores Enter and Escape while an IME composition is active", () => {
    const onProjectNameChange = vi.fn();
    const view = mount(createElement(ProjectNameField, {
      projectName: "Original",
      onProjectNameChange,
    }));
    const input = view.querySelector<HTMLInputElement>("input")!;
    act(() => {
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "Kana");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const composingEnter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true });
    act(() => {
      input.dispatchEvent(composingEnter);
    });
    expect(document.activeElement).toBe(input);
    expect(onProjectNameChange).not.toHaveBeenCalled();

    const composingEscape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true });
    act(() => {
      input.dispatchEvent(composingEscape);
    });
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("Kana");

    // Normal Enter after composition still commits and trims.
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onProjectNameChange).toHaveBeenCalledWith("Kana");
  });

  it("commits trimmed names on blur and keeps old name when blank", () => {
    const onProjectNameChange = vi.fn();
    const view = mount(createElement(ProjectNameField, {
      projectName: "Part",
      onProjectNameChange,
    }));
    const input = view.querySelector<HTMLInputElement>("input")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;

    act(() => {
      input.focus();
      setter.call(input, "   ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.blur();
    });
    expect(input.value).toBe("Part");
    expect(onProjectNameChange).not.toHaveBeenCalled();

    act(() => {
      input.focus();
      setter.call(input, "  New Part  ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.blur();
    });
    expect(input.value).toBe("New Part");
    expect(onProjectNameChange).toHaveBeenCalledWith("New Part");
  });
});
