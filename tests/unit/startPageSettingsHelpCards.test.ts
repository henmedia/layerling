// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_EN } from "@/lib/messages.en";
import { WORKSPACE_DEFAULT_STORAGE_KEY } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The settings window opens from the start page as well, where no editor footer brings the help cards (Discussion #3140).
describe("the settings window on the start page", () => {
  let view: Root | null = null;
  afterEach(() => {
    act(() => view?.unmount());
    view = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
    document.body.innerHTML = "";
  });

  async function restOnTheme() {
    setLanguage("en");
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    document.body.innerHTML = '<div id="host"></div>';
    view = createRoot(document.getElementById("host")!);
    await act(async () => { view!.render(createElement(StartPageSettings, { onClose: () => undefined })); });
    const name = [...document.querySelectorAll<HTMLElement>("[data-help-card-text]")].find((element) => element.textContent === MESSAGES_EN["workspace.theme"])!;
    const event = new MouseEvent("pointermove", { bubbles: true, clientX: 5, clientY: 5 });
    Object.defineProperty(event, "pointerType", { value: "mouse" });
    act(() => { name.dispatchEvent(event); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    return document.querySelector(".tool-help-card p")?.textContent ?? null;
  }

  it("explains an option when the mouse rests on its name", async () => {
    expect(await restOnTheme()).toBe(MESSAGES_EN["workspace.themeHint"]);
  });

  it("shows no card where the help cards are switched off", async () => {
    localStorage.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, JSON.stringify({ workspace: { showToolCards: false }, snap: 1 }));
    expect(await restOnTheme()).toBeNull();
  });
});
