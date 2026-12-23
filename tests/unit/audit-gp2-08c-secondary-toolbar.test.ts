// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SketchShapeNumberField } from "@/components/workplane/SecondaryToolbar";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, root };
}

function setInput(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("SecondaryToolbar SketchShapeNumberField and menu Escape guards", () => {
  it("SketchShapeNumberField reverts on Escape without committing and marks Escape handled", () => {
    const onChange = vi.fn();
    const { host } = mount(createElement(SketchShapeNumberField, {
      label: "Sides",
      value: 6,
      min: 3,
      max: 64,
      normalize: (v) => Math.max(3, Math.min(64, Math.round(Number(v) || 6))),
      onChange,
    }));

    const input = host.querySelector<HTMLInputElement>("input")!;
    expect(input.value).toBe("6");

    act(() => input.focus());
    act(() => setInput(input, "12"));
    expect(input.value).toBe("12");

    const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(ev);
    });
    expect(escapeWasHandled(ev)).toBe(true);
    expect(ev.defaultPrevented).toBe(true);
    expect(input.value).toBe("6");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("SketchShapeNumberField does not overwrite a focused draft when value prop updates", () => {
    const onChange = vi.fn();
    const props = {
      label: "Sides",
      value: 6,
      min: 3,
      max: 64,
      normalize: (v: unknown) => Math.max(3, Math.min(64, Math.round(Number(v) || 6))),
      onChange,
    };
    const { host, root } = mount(createElement(SketchShapeNumberField, props));
    const input = host.querySelector<HTMLInputElement>("input")!;

    act(() => input.focus());
    act(() => setInput(input, "10"));
    act(() => root.render(createElement(SketchShapeNumberField, { ...props, value: 8 })));
    expect(input.value).toBe("10");

    act(() => input.blur());
    expect(onChange).toHaveBeenCalledWith(10);
  });

  it("sketchSvgMenuOpen and visibilityOpen Escape listeners yield to a dialog and to the start page", () => {
    const src = readFileSync("apps/web/src/components/workplane/SecondaryToolbar.tsx", "utf8");
    const svgStart = src.indexOf("if (!sketchSvgMenuOpen) return;");
    const svgBlock = src.slice(svgStart, src.indexOf("}, [sketchSvgMenuOpen]);", svgStart));
    expect(svgBlock).toContain("editorKeysHeld()");

    const visStart = src.indexOf("if (!visibilityOpen) return;");
    const visBlock = src.slice(visStart, src.indexOf("}, [visibilityOpen]);", visStart));
    expect(visBlock).toContain("editorKeysHeld()");
  });
});
