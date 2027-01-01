// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LightLettersPanel } from "@/components/workplane/LightLettersPanel";
import * as lightLettersPlanModule from "@/lib/lightLettersPlan";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<typeof import("@/lib/editorMeshCore")>()), getManifoldRuntime: () => kernel.runtime }));

const cleanups: Array<() => void> = [];
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
  await loadTextFonts();
});
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

async function flushPlan() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 140));
  });
}

describe("audit gp52-06: LightLettersPanel skips lightLettersPlan when only layout or lit changes", () => {
  it("does not recompute the 2D plan on layout or lit toggle", async () => {
    const planSpy = vi.spyOn(lightLettersPlanModule, "lightLettersPlan");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    act(() => {
      root.render(createElement(LightLettersPanel, {
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE },
        editing: null,
        selection: null,
        onTakeSelection: async () => ({ rings: [] }),
        onClose: () => {},
        onCreate: async () => "sign-1",
      }));
    });
    await flushPlan();
    expect(planSpy).toHaveBeenCalledTimes(1);

    // Switch layout from print -> assembled: must not re-run lightLettersPlan.
    const assembledBtn = host.querySelector<HTMLButtonElement>('[data-testid="light-letters-layout-assembled"]');
    expect(assembledBtn).not.toBeNull();
    act(() => { assembledBtn!.click(); });
    await flushPlan();
    expect(planSpy).toHaveBeenCalledTimes(1);

    // Toggle lit checkbox: must not re-run lightLettersPlan.
    const litCheckbox = host.querySelector<HTMLInputElement>('[data-testid="light-letters-lit"]');
    expect(litCheckbox).not.toBeNull();
    act(() => { litCheckbox!.click(); });
    await flushPlan();
    expect(planSpy).toHaveBeenCalledTimes(1);
  });
});
