// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function renderLidPanel(type: LidOptions["type"], hinge: boolean, hingeSide: LidOptions["hingeSide"] = "back") {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(createElement(LidPanel, {
    targetName: "Box",
    settings: { ...LID_DEFAULTS, type, hinge, hingeSide, stackTop: false },
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    busy: false,
    error: null,
    onChange: () => {},
    onApply: () => {},
    onCancel: () => {},
  })));
  return host;
}

describe("Audit gp5-08c: LidPanel hides hinge turn hint when lid type has no hinge", () => {
  it("shows the turn hint for hinged lid types (plug, flat, cap)", () => {
    for (const type of ["plug", "flat", "cap"] as const) {
      const host = renderLidPanel(type, true, "back");
      expect(host.querySelector('[data-testid="lid-hinge-turn-hint"]')).not.toBeNull();
    }
  });

  it("hides the turn hint when settings.hinge is left true on lid types that do not support a hinge", () => {
    for (const type of ["both", "screw", "screwIn", "bayonet", "bayonetIn", "slide", "slideOver"] as const) {
      const host = renderLidPanel(type, true, "back");
      expect(host.querySelector('[data-testid="lid-hinge-turn-hint"]')).toBeNull();
    }
  });
});
