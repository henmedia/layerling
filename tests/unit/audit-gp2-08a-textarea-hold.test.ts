// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NameListFields, TagBackFields, TextBlockCard } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("audit gp2-08a: inspector textareas release interaction hold on unmount", () => {
  it("NameListFields releases interaction hold when unmounted while focused", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onHold = vi.fn();

    act(() => {
      root!.render(
        createElement(NameListFields, {
          disabled: false,
          onTextTags: vi.fn(),
          onInteractionActiveChange: onHold,
        }),
      );
    });

    const textarea = host.querySelector<HTMLTextAreaElement>("textarea")!;
    act(() => textarea.focus());
    expect(onHold).toHaveBeenLastCalledWith(true);

    act(() => root!.unmount());
    root = null;
    expect(onHold).toHaveBeenLastCalledWith(false);
  });

  it("TextBlockCard releases interaction hold when unmounted while focused", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onHold = vi.fn();

    act(() => {
      root!.render(
        createElement(TextBlockCard, {
          shapeId: "text-1",
          text: "Hello",
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          onTextChange: vi.fn(),
          onTextBlock: vi.fn(),
          onInteractionActiveChange: onHold,
        }),
      );
    });

    const toggle = host.querySelector<HTMLButtonElement>(".property-card-header")!;
    act(() => toggle.click());
    const textarea = host.querySelector<HTMLTextAreaElement>("textarea")!;
    act(() => textarea.focus());
    expect(onHold).toHaveBeenLastCalledWith(true);

    act(() => root!.unmount());
    root = null;
    expect(onHold).toHaveBeenLastCalledWith(false);
  });

  it("TagBackFields releases interaction hold when unmounted while focused", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onHold = vi.fn();

    act(() => {
      root!.render(
        createElement(TagBackFields, {
          back: null,
          layers: [
            { color: "#ffffff", grow: 0, height: 1.5 },
            { color: "#000000", grow: 2, height: 2.5 },
          ],
          flush: null,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          onChange: vi.fn(),
          onInteractionActiveChange: onHold,
        }),
      );
    });

    const textarea = host.querySelector<HTMLTextAreaElement>("textarea")!;
    act(() => textarea.focus());
    expect(onHold).toHaveBeenLastCalledWith(true);

    act(() => root!.unmount());
    root = null;
    expect(onHold).toHaveBeenLastCalledWith(false);
  });
});
