// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NewVersionNotice } from "@/components/NewVersionNotice";
import { t } from "@/lib/i18n";

const mockHookState = vi.hoisted(() => ({
  latest: { version: "1.210.0", build: "b2", highlights: [] } as { version: string; build: string; highlights: [] } | null,
  reason: "update" as "update" | "mismatch",
  later: vi.fn(),
  reload: vi.fn(),
  reloadAnyway: vi.fn(),
  state: "idle" as "idle" | "saving" | "notSaved",
}));

vi.mock("@/lib/useNewVersionNotice", () => ({
  useNewVersionNotice: () => mockHookState,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mockHookState.latest = { version: "1.210.0", build: "b2", highlights: [] };
  mockHookState.reason = "update";
  mockHookState.state = "idle";
  mockHookState.later = vi.fn();
  mockHookState.reload = vi.fn();
  mockHookState.reloadAnyway = vi.fn();
});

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

describe("Audit gp24-08: NewVersionNotice button states during save-before-reload", () => {
  it("disables both Later and Reload while saving the open design before reloading", () => {
    mockHookState.state = "saving";
    const view = mount(createElement(NewVersionNotice));

    const laterBtn = view.querySelector<HTMLButtonElement>(".new-version-notice-actions button.secondary")!;
    const reloadBtn = view.querySelector<HTMLButtonElement>(".new-version-notice-actions button.primary")!;

    expect(laterBtn.textContent).toBe(t("newVersion.later"));
    expect(laterBtn.disabled).toBe(true);
    expect(reloadBtn.disabled).toBe(true);

    act(() => {
      laterBtn.click();
      reloadBtn.click();
    });
    expect(mockHookState.later).not.toHaveBeenCalled();
    expect(mockHookState.reload).not.toHaveBeenCalled();
  });

  it("keeps Later enabled when idle or when saving failed (notSaved) and wires Reload / Reload anyway", () => {
    mockHookState.state = "idle";
    const view = mount(createElement(NewVersionNotice));
    const laterBtn = view.querySelector<HTMLButtonElement>(".new-version-notice-actions button.secondary")!;
    const reloadBtn = view.querySelector<HTMLButtonElement>(".new-version-notice-actions button.primary")!;
    expect(laterBtn.disabled).toBe(false);
    expect(reloadBtn.disabled).toBe(false);
    act(() => {
      laterBtn.click();
      reloadBtn.click();
    });
    expect(mockHookState.later).toHaveBeenCalledTimes(1);
    expect(mockHookState.reload).toHaveBeenCalledTimes(1);

    mockHookState.state = "notSaved";
    mount(createElement(NewVersionNotice));
    const laterAfterFail = view.querySelector<HTMLButtonElement>(".new-version-notice-actions button.secondary")!;
    const dangerBtn = view.querySelector<HTMLButtonElement>(".new-version-notice-actions button.danger")!;
    expect(laterAfterFail.disabled).toBe(false);
    expect(dangerBtn.textContent).toContain(t("newVersion.reloadAnyway"));
    expect(view.querySelector('[role="alert"]')?.textContent).toBe(t("newVersion.notSaved"));
    act(() => {
      dangerBtn.click();
    });
    expect(mockHookState.reloadAnyway).toHaveBeenCalledTimes(1);
  });
});
