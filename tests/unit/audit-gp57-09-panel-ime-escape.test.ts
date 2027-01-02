// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuideLinePanel } from "@/components/workplane/GuideLinePanel";
import { WorkspaceProfiles } from "@/components/workplane/WorkspaceProfiles";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

describe("Audit gp57-09: IME composition and Escape handling in panel inputs", () => {
  it("GuideLinePanel ignores Enter and Escape during IME composition and marks Escape as handled", () => {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    const host = mount(
      createElement(GuideLinePanel, {
        targetName: "Box",
        settings: { edges: ["left"], offset: 5 },
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange: vi.fn(),
        onApply,
        onCancel,
      }),
    );

    const input = host.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
    act(() => input.focus());

    const compEnter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true });
    act(() => { input.dispatchEvent(compEnter); });
    expect(onApply).not.toHaveBeenCalled();

    const compEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true });
    act(() => { input.dispatchEvent(compEsc); });
    expect(onCancel).not.toHaveBeenCalled();
    expect(escapeWasHandled(compEsc)).toBe(false);

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { input.dispatchEvent(esc); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(escapeWasHandled(esc)).toBe(true);
  });

  it("WorkspaceProfiles ignores Enter and Escape during IME composition and marks Escape as handled", () => {
    const host = mount(
      createElement(WorkspaceProfiles, {
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snap: "1.0 mm",
        suggestedName: "TestPrinter",
        onWorkspaceChange: vi.fn(),
        onSnapChange: vi.fn(),
      }),
    );

    const saveTrigger = host.querySelector<HTMLButtonElement>("button.make-default-button")!;
    act(() => saveTrigger.click());
    const input = host.querySelector<HTMLInputElement>("input")!;
    expect(input).not.toBeNull();

    const compEnter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true });
    act(() => { input.dispatchEvent(compEnter); });
    expect(host.querySelector("input")).not.toBeNull();

    const compEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true });
    act(() => { input.dispatchEvent(compEsc); });
    expect(host.querySelector("input")).not.toBeNull();
    expect(escapeWasHandled(compEsc)).toBe(false);

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { input.dispatchEvent(esc); });
    expect(host.querySelector("input")).toBeNull();
    expect(escapeWasHandled(esc)).toBe(true);
  });
});
