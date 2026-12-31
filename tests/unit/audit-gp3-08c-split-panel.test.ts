// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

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
  return host;
}

const INCHES: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Imperial",
  scale: "1:1 (inches)",
  accuracy: 2,
};

function baseProps(overrides: Record<string, unknown> = {}) {
  return {
    axis: "x" as const,
    rotation: [0.123, 0.456],
    position: 10, // 0.3937 in -> displayed as "0.39"
    facePosition: 5,
    min: -20,
    max: 20,
    targetCount: 1,
    workspace: INCHES,
    busy: false,
    error: null,
    picking: false,
    connectors: { kind: "none", size: 4, depth: 5, tolerance: 0.2, count: 2, spread: 0.5 },
    connectorPreview: { status: "idle" as const },
    onPickToggle: () => {},
    onAxisChange: () => {},
    onAlignToWorkplane: () => {},
    onRotationChange: vi.fn(),
    onPositionChange: vi.fn(),
    onConnectorsChange: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...overrides,
  };
}

describe("Audit gp3-08c: SplitPanel unchanged blur commits and header cancel busy guard", () => {
  it("does not commit rounded display values when focusing and blurring position, face offset, or rotation without typing", () => {
    const onPositionChange = vi.fn();
    const onRotationChange = vi.fn();
    const host = mount(createElement(SplitPanel, baseProps({ onPositionChange, onRotationChange }) as never));

    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="text"]'));
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    for (const input of inputs) {
      act(() => {
        input.focus();
        input.blur();
      });
    }
    expect(onPositionChange).not.toHaveBeenCalled();
    expect(onRotationChange).not.toHaveBeenCalled();
  });

  it("keeps the header close X button usable while busy, to call the split off", () => {
    const host = mount(createElement(SplitPanel, baseProps({
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: true,
    }) as never));

    const headerCancel = host.querySelector<HTMLButtonElement>(".split-panel-header .panel-header-actions button")!;
    expect(headerCancel).not.toBeNull();
    expect(headerCancel.disabled).toBe(false);
  });
});
