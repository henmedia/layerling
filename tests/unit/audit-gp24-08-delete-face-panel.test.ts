// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeleteFacePanel } from "@/components/workplane/DeleteFacePanel";
import { t } from "@/lib/i18n";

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

describe("Audit gp24-08: DeleteFacePanel busy and idle button states", () => {
  const baseProps = {
    targetName: "Box 1",
    faceCount: 2,
    thinCount: 0,
    preparing: false,
    busy: false,
    error: null,
    appliedFeatureCount: 0,
    reversibleFeatureCount: 0,
    historyOptions: [],
    onRemoveFeature: vi.fn(),
    onClear: vi.fn(),
    onApply: vi.fn(),
    onCancel: vi.fn(),
  };

  it("disables close X and Cancel buttons while busy, matching ShellPanel and LayerlingEditor's busy guard", () => {
    const onCancel = vi.fn();
    const view = mount(createElement(DeleteFacePanel, { ...baseProps, busy: true, onCancel }));

    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("deleteFace.cancel")}"]`)!;
    const cancelBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.secondary")!;
    const applyBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.primary")!;

    expect(closeBtn.disabled).toBe(true);
    expect(cancelBtn.disabled).toBe(true);
    expect(applyBtn.disabled).toBe(true);

    act(() => {
      closeBtn.click();
      cancelBtn.click();
    });
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("keeps close X, Cancel, Clear and Apply working when idle with picked faces", () => {
    const onCancel = vi.fn();
    const onClear = vi.fn();
    const onApply = vi.fn();
    const view = mount(createElement(DeleteFacePanel, {
      ...baseProps,
      busy: false,
      thinCount: 1,
      onCancel,
      onClear,
      onApply,
    }));

    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("deleteFace.cancel")}"]`)!;
    const cancelBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.secondary")!;
    const clearBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-quick-actions button")!;
    const applyBtn = view.querySelector<HTMLButtonElement>(".edge-modifier-footer button.primary")!;

    expect(closeBtn.disabled).toBe(false);
    expect(cancelBtn.disabled).toBe(false);
    expect(clearBtn.disabled).toBe(false);
    expect(applyBtn.disabled).toBe(false);

    act(() => {
      clearBtn.click();
      applyBtn.click();
      cancelBtn.click();
      closeBtn.click();
    });
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
