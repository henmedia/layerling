// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShellScoopsEditor } from "@/components/workplane/ShellWallsEditor";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("audit gp14-18: ShellScoopsEditor compartment keyboard reachability", () => {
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

  it("keeps compartments keyboard-focusable (tabIndex=0) while keeping read-only walls out of Tab order", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onChange = vi.fn();

    act(() => {
      root!.render(createElement(ShellScoopsEditor, {
        width: 80,
        depth: 60,
        across: 1,
        along: 0,
        walls: null,
        scoops: [],
        thickness: 2,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        disabled: false,
        onChange,
      }));
    });

    const compartments = Array.from(host.querySelectorAll<SVGElement>('[data-testid="shell-walls-compartment"]'));
    const walls = Array.from(host.querySelectorAll<SVGElement>('[data-testid="shell-walls-wall"]'));
    expect(compartments.length).toBe(2);
    expect(walls.length).toBe(1);

    // Compartments must be reachable by Tab (tabIndex="0"), walls stay read-only (tabIndex="-1")
    for (const compartment of compartments) {
      expect(compartment.getAttribute("tabindex")).toBe("0");
    }
    for (const wall of walls) {
      expect(wall.getAttribute("tabindex")).toBe("-1");
    }

    // Pressing Enter on a compartment picks it and reveals the scoop-side buttons
    expect(host.querySelector('[data-testid="shell-scoop-front"]')).toBeNull();
    act(() => {
      compartments[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(host.querySelector('[data-testid="shell-scoop-front"]')).not.toBeNull();
  });

  it("disables compartment keyboard and pointer picking when ShellScoopsEditor is disabled", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(ShellScoopsEditor, {
        width: 80,
        depth: 60,
        across: 1,
        along: 0,
        walls: null,
        scoops: [],
        thickness: 2,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        disabled: true,
        onChange: vi.fn(),
      }));
    });

    const compartments = Array.from(host.querySelectorAll<SVGElement>('[data-testid="shell-walls-compartment"]'));
    expect(compartments.length).toBe(2);
    for (const compartment of compartments) {
      expect(compartment.getAttribute("tabindex")).toBe("-1");
    }
    act(() => {
      compartments[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(host.querySelector('[data-testid="shell-scoop-front"]')).toBeNull();
  });
});
