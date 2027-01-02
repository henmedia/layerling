// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { isNonTextControl, isTypingTarget } from "@/lib/editorKeyTargets";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

describe("Audit gp57-09: Escape on <input type=\"color\"> in tool windows closes the window", () => {
  it("MovableToolPanel leaves Escape on color and button inputs to the editor cascade, and LayerlingEditor allows them through", () => {
    host = document.createElement("div");
    host.className = "workplane-stage";
    document.body.appendChild(host);
    act(() => {
      createRoot(host!).render(
        createElement(MovableToolPanel, { className: "paint-panel", ariaLabel: "Paint" }, () => [
          createElement("input", { key: "c", type: "color", defaultValue: "#ff0000" }),
          createElement("input", { key: "b", type: "button", defaultValue: "Pick" }),
        ]),
      );
    });

    for (const type of ["color", "button"] as const) {
      const input = host.querySelector<HTMLInputElement>(`input[type="${type}"]`)!;
      expect(isTypingTarget(input)).toBe(true);
      expect(isNonTextControl(input)).toBe(true);
      input.focus();
      const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        input.dispatchEvent(esc);
      });
      // MovableToolPanel skips non-text controls so the editor's Escape cascade closes the tool panel.
      expect(escapeWasHandled(esc)).toBe(false);
    }

    // Verify LayerlingEditor's Escape bypass includes every non-text HTMLInputElement type (including color and button).
    const editorSource = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const match = editorSource.match(/const escapeOnSlider\s*=\s*([^;\n]+);/);
    expect(match).not.toBeNull();
    const expr = match![1];
    const handlesAllNonTextInputs = expr.includes("isNonTextControl") || (expr.includes('"color"') && expr.includes('"button"'));
    expect(handlesAllNonTextInputs).toBe(true);
  });
});
