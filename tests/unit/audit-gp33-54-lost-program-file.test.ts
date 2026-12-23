// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SafeModeScreen } from "@/components/SafeModeErrorBoundary";
import { LANGUAGES, setLanguage, t } from "@/lib/i18n";
import { lazyPanel } from "@/lib/lazyPanel";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(async () => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  await setLanguage("en");
});
function show(element: ReturnType<typeof createElement>) {
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  return act(async () => {
    root!.render(element);
    await new Promise((done) => setTimeout(done, 20));
  });
}
const chunkError = () => Object.assign(new Error("Loading chunk 4711 failed.\n(error: https://layerling.com/_next/static/chunks/4711.js)"), { name: "ChunkLoadError" });
const description = () => document.querySelector("#safe-mode-description")!.textContent;

describe("Audit gp33-54: a file of the program that did not arrive", () => {
  it("makes the error page name the connection, and what to do", async () => {
    await show(createElement(SafeModeScreen, { error: chunkError(), projectName: "Lid", onGoToDashboard: () => {}, onNewEmptyProject: () => {} }));
    expect(description()).toBe(t("crash.programFile"));
    expect(description()).toMatch(/connection/);
    expect(description()).toMatch(/not deleted/);
    expect(document.querySelector(".safe-mode-actions")!.textContent).toContain(t("crash.goToDashboard"));
  });

  it.each(["Failed to load chunk /_next/static/chunks/0a1b.js from module 4711", "error loading dynamically imported module: https://layerling.com/x.js", "Importing a module script failed."])("knows it by the words of Turbopack, Firefox and Safari: %s", async (message) => {
    await show(createElement(SafeModeScreen, { error: new TypeError(message), onGoToDashboard: () => {} }));
    expect(description()).toBe(t("crash.programFile"));
  });

  it.each([["an error of the program", new TypeError("x is undefined")], ["no error at hand", null]])("leaves the page as it was for %s", async (_, error) => {
    await show(createElement(SafeModeScreen, { error, onGoToDashboard: () => {} }));
    expect(description()).toBe(t("crash.description"));
  });

  it("says so in every language, in words of its own", async () => {
    const texts = new Set<string>();
    for (const language of LANGUAGES) {
      await setLanguage(language);
      expect(t("crash.programFile"), language).toContain("layerling");
      expect(t("crash.programFile"), language).not.toBe(t("crash.description"));
      texts.add(t("crash.programFile"));
    }
    expect(texts.size).toBe(LANGUAGES.length);
  }, 30_000);

  it("addresses European Portuguese readers as the rest of the program does", async () => {
    await setLanguage("pt-pt");
    expect(t("crash.programFile")).toMatch(/Verifica a ligação, volta .* e abre o projeto .*, recarrega a página\.$/);
  });

  /** A window that only gives an answer, as the one asking before a backup with lost designs. */
  type Ask = { onAnswer: (backUp: boolean) => void };
  const Window: ComponentType<Ask> = () => createElement("p", { id: "window" }, "Back up anyway?");
  const button = (label: string) => [...document.querySelectorAll("button")].find((entry) => entry.textContent === label);

  it("leaves a window that only answers a way to be closed, so nothing waits for its answer for good", async () => {
    const Panel = lazyPanel<Ask>(async () => { throw chunkError(); }, undefined, ({ onAnswer }) => onAnswer(false));
    const told = vi.fn();
    window.addEventListener(PROGRAM_FILE_MISSING_EVENT, told);
    const onAnswer = vi.fn();
    await show(createElement(Panel, { onAnswer }));
    window.removeEventListener(PROGRAM_FILE_MISSING_EVENT, told);
    expect(told).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".lazy-panel-failed")!.textContent).toContain(t("lazyPanel.failed"));
    act(() => button(t("lazyPanel.close"))!.click());
    expect(onAnswer).toHaveBeenCalledWith(false);
  });

  it("asks for the window's file once more by itself, and again on Try again", async () => {
    let lost = 3;
    const load = vi.fn(async () => { if (lost-- > 0) throw chunkError(); return Window; });
    const Panel = lazyPanel<Ask>(load, undefined, ({ onAnswer }) => onAnswer(false));
    await show(createElement(Panel, { onAnswer: () => {} }));
    expect(load).toHaveBeenCalledTimes(2);
    await act(async () => { button(t("lazyPanel.retry"))!.click(); await new Promise((done) => setTimeout(done, 20)); });
    expect(load).toHaveBeenCalledTimes(4);
    expect(document.querySelector("#window")).not.toBeNull();
  });

  it("is how all windows of the start page load, and closing the two that only answer is their X", () => {
    const page = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    for (const name of ["StartPageSettings", "FileBackupsDialog", "BackupDiffersDialog", "BackupLostDialog", "DesignDetailsDialog", "NewerDesignDialog"]) {
      expect(page).toContain(`const ${name} = lazyPanel(() => import("@/components/${name}")`);
    }
    expect(page).toMatch(/const BackupDiffersDialog = .*onAnswer\("skip"\)\);/);
    expect(page).toMatch(/const BackupLostDialog = .*onAnswer\(false\)\);/);
    // The editor alone is left, by way of reloadableComponent.
    expect(page.match(/\bdynamic\(/g)).toHaveLength(1);
  });
});
