// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { strToU8, zipSync } from "fflate";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BackupDiffersDialog } from "@/components/BackupDiffersDialog";
import { BackupLostDialog } from "@/components/BackupLostDialog";
import { UnsavedDesignBanner, type UnsavedDesign } from "@/components/UnsavedDesignBanner";
import { designContentOf } from "@/lib/designContent";
import { designContentOffThread } from "@/lib/designContentOffThread";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  window.localStorage.clear();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const click = (element: HTMLElement | null) => act(() => element!.dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("Audit gp24-04: UnsavedDesignBanner deleteAsked reset", () => {
  const tooLarge: UnsavedDesign = { message: "This design is too big to save.", kind: "tooLarge", detail: "64 MB" };

  it("resets the delete-history confirmation when the banner is folded and unfolded", () => {
    mount(createElement(UnsavedDesignBanner, {
      unsaved: tooLarge,
      historyLength: 5,
      onDeleteHistory: () => {},
      onSaveCopy: () => {},
    }));
    click(byTestId("unsaved-design-delete-history"));
    expect(byTestId("unsaved-design-confirm-delete-history")).not.toBeNull();
    expect(byTestId("unsaved-design-save-copy")).toBeNull();

    click(byTestId("unsaved-design-fold"));
    click(byTestId("unsaved-design-unfold"));
    expect(byTestId("unsaved-design-confirm-delete-history")).toBeNull();
    expect(byTestId("unsaved-design-save-copy")).not.toBeNull();
  });

  it("resets the delete-history confirmation when deleting history stops being offered", () => {
    mount(createElement(UnsavedDesignBanner, {
      unsaved: tooLarge,
      historyLength: 5,
      onDeleteHistory: () => {},
      onSaveCopy: () => {},
    }));
    click(byTestId("unsaved-design-delete-history"));
    expect(byTestId("unsaved-design-confirm-delete-history")).not.toBeNull();

    // History length drops to 1 (or writeRefused flips to true), then returns to 5.
    mount(createElement(UnsavedDesignBanner, {
      unsaved: { ...tooLarge, writeRefused: true },
      historyLength: 5,
      onDeleteHistory: () => {},
      onSaveCopy: () => {},
    }));
    mount(createElement(UnsavedDesignBanner, {
      unsaved: { ...tooLarge, writeRefused: false },
      historyLength: 5,
      onDeleteHistory: () => {},
      onSaveCopy: () => {},
    }));
    expect(byTestId("unsaved-design-confirm-delete-history")).toBeNull();
    expect(byTestId("unsaved-design-save-copy")).not.toBeNull();
  });
});

describe("Audit gp24-04: BackupDiffersDialog and BackupLostDialog behavior", () => {
  it("BackupDiffersDialog lists newer backup names and answers skip, copy, replace, and Escape", () => {
    const onAnswer = vi.fn();
    const view = mount(createElement(BackupDiffersDialog, { names: ["Bracket", "Lid"], onAnswer }));
    const dialog = view.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(Array.from(view.querySelectorAll(".backup-differs-names li")).map((li) => li.textContent)).toEqual(["Bracket", "Lid"]);
    expect(dialog?.contains(document.activeElement)).toBe(true);

    const actionButtons = Array.from(view.querySelectorAll<HTMLButtonElement>(".dashboard-confirm-actions button"));
    expect(actionButtons).toHaveLength(3);
    click(actionButtons[0]);
    click(actionButtons[1]);
    click(actionButtons[2]);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onAnswer.mock.calls.map(([choice]) => choice)).toEqual(["skip", "copy", "replace", "skip"]);
  });

  it("BackupLostDialog lists designs without content and answers false on Cancel/Escape and true on Back up anyway", () => {
    const onAnswer = vi.fn();
    const view = mount(createElement(BackupLostDialog, { names: ["Box", "Knob"], onAnswer }));
    const dialog = view.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(Array.from(view.querySelectorAll(".backup-differs-names li")).map((li) => li.textContent)).toEqual(["Box", "Knob"]);
    expect(dialog?.contains(document.activeElement)).toBe(true);

    const actionButtons = Array.from(view.querySelectorAll<HTMLButtonElement>(".dashboard-confirm-actions button"));
    expect(actionButtons).toHaveLength(2);
    click(actionButtons[0]);
    click(actionButtons[1]);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onAnswer.mock.calls.map(([choice]) => choice)).toEqual([false, true, false]);
  });
});

describe("Audit gp24-04: designContentOffThread falls back cleanly when worker crashes", () => {
  const samplePackage = zipSync({
    "project.json": strToU8(JSON.stringify({ metadata: { name: "Part", createdAt: 1, modifiedAt: 2 }, shapes: [] })),
    "thumbnail.png": new Uint8Array([1, 2, 3]),
  });

  it.each(["onerror", "onmessageerror", "postThrow"] as const)("falls back to on-page extraction and terminates worker on %s", async (mode) => {
    let terminated = false;
    class CrashingWorker {
      onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
      onerror: (() => void) | null = null;
      onmessageerror: (() => void) | null = null;
      postMessage() {
        if (mode === "postThrow") throw new Error("postMessage failed");
        queueMicrotask(() => {
          if (mode === "onerror") this.onerror?.();
          else this.onmessageerror?.();
        });
      }
      terminate() {
        terminated = true;
      }
    }
    vi.stubGlobal("Worker", CrashingWorker);

    const result = await designContentOffThread(samplePackage);
    expect(terminated).toBe(true);
    expect(Array.from(result)).toEqual(Array.from(designContentOf(samplePackage)));
  });
});

describe("Audit gp24-04: page.tsx unsaved tracking, queued background saves, and restoreBackup guards", () => {
  const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");

  function sectionBetween(startAnchor: string, endAnchor: string) {
    const start = pageSource.indexOf(startAnchor);
    expect(start).toBeGreaterThan(-1);
    const end = pageSource.indexOf(endAnchor, start + startAnchor.length);
    expect(end).toBeGreaterThan(start);
    return pageSource.slice(start, end);
  }

  it("tracks unsaved banners per design so a second failing design does not hide the first", () => {
    expect(pageSource).toContain("unsavedDesignsById");
    expect(pageSource).toContain("projectUnsaved={activeProjectId ? unsavedDesignsById[activeProjectId] ?? null : null}");
  });

  it("clears unsaved state after recovery writes in openProjectWithoutHistory, restoreBackup, openLylProjectFromFile, and takeSharedProjectIntoBrowser", () => {
    const clearFn = pageSource.indexOf("const clearUnsavedProject = useCallback(");
    expect(clearFn).toBeGreaterThan(-1);

    const openWithoutHistory = sectionBetween("const openProjectWithoutHistory = async (", "const duplicateProject = async (");
    expect(openWithoutHistory).toContain("clearUnsavedProject(projectId, revision)");

    const restore = sectionBetween("const restoreBackup = useCallback(", "const { ask: askHeightColours");
    expect(restore).toContain("clearUnsavedProject(refilled.id, now)");
    expect(restore).toContain("clearUnsavedProject(taken.id, now)");

    const openLyl = sectionBetween("const openLylProjectFromFile = useCallback(", "const openLaunchedFileRef =");
    expect(openLyl).toContain("clearUnsavedProject(project.id, writeRevision)");

    const takeIntoBrowser = sectionBetween("const takeSharedProjectIntoBrowser = useCallback(", "const saveActiveProjectToShared = useCallback(");
    expect(takeIntoBrowser).toContain("clearUnsavedProject(project.id, writeRevision)");
  });

  it("registers background createAndOpenProject and relievedMeshes/legacy idle saves in projectShapeSaveQueuesRef", () => {
    const loadEffect = sectionBetween("const reconciled = reconcileLoadedProjectShapeCacheEntry(", ".catch((error) => {");
    expect(loadEffect).toContain("projectShapeSaveQueuesRef.current");
    expect(loadEffect).toContain("!isDesignDeleted(deletedProjectIdsRef.current)(projectId)");

    const createFn = sectionBetween("const createAndOpenProject = (", "const openLylProjectFromFile = useCallback(");
    expect(createFn).toContain("projectShapeSaveQueuesRef.current[project.id]");
  });

  it("awaits settledProjectSaves before keepBeforeReplacing and prevents concurrent restoreBackup runs", () => {
    const restore = sectionBetween("const restoreBackup = useCallback(", "const { ask: askHeightColours");
    expect(restore).toContain("restoreBusyRef.current");
    const settleIdx = restore.indexOf("settledProjectSaves(projectShapeSaveQueuesRef.current, card.id)");
    const keepIdx = restore.indexOf("keepBeforeReplacing(card, ");
    expect(settleIdx).toBeGreaterThan(-1);
    expect(keepIdx).toBeGreaterThan(settleIdx);
  });
});
