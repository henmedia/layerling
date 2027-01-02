// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import ts from "typescript";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const { iconSourceMock, textLogoFromSvgMock } = vi.hoisted(() => ({
  iconSourceMock: vi.fn(),
  textLogoFromSvgMock: vi.fn(),
}));

vi.mock("@/lib/pictureIcon", async () => {
  const actual = await vi.importActual<typeof import("@/lib/pictureIcon")>("@/lib/pictureIcon");
  return { ...actual, iconSourceFromFile: iconSourceMock };
});

vi.mock("@/lib/editorTextTags", async () => {
  const actual = await vi.importActual<typeof import("@/lib/editorTextTags")>("@/lib/editorTextTags");
  return { ...actual, textLogoFromSvg: textLogoFromSvgMock };
});

import { GroupHolesCard, NameTagLogoFields, TagBackFields, VasePatternCard } from "@/components/workplane/ShapeInspector";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  iconSourceMock.mockReset();
  textLogoFromSvgMock.mockReset();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function chooseFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function makeVase(id: string, vase: Record<string, unknown>): WorkplaneShape {
  return {
    id, kind: "vase", name: id, x: 0, z: 0, elevation: 0, size: 80, width: 80, depth: 80, height: 120,
    color: "#3b82f6", rotation: 0, vase: vase as WorkplaneShape["vase"],
  };
}

describe("audit gp35-64: workplane components and page.tsx async guards", () => {
  it("TagBackFields cancels a pending debounce timer when switching to another tag that also has no back text", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const changesA: unknown[] = [];
    const changesB: unknown[] = [];

    const renderTag = (shapeId: string, onChange: (back: unknown) => void) => {
      act(() => {
        root!.render(createElement(TagBackFields, {
          shapeId,
          back: null,
          layers: [{ color: "#ffffff", grow: 0, height: 2 }, { color: "#000000", grow: 2, height: 2 }],
          flush: null,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          onChange,
        } as Parameters<typeof TagBackFields>[0]));
      });
    };

    renderTag("tag-A", (back) => changesA.push(back));
    const textarea = host.querySelector("textarea")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(textarea, "Alice");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    // Switch to tag-B (also back: null) before the 350ms timer fires!
    renderTag("tag-B", (back) => changesB.push(back));
    act(() => { vi.advanceTimersByTime(500); });
    expect(changesA).toEqual([]);
    expect(changesB).toEqual([]);
  });

  it("NameTagLogoFields drops an in-flight logo load when switching to another name tag", async () => {
    const pending = deferred<{ name: string; svg: string; picture?: boolean }>();
    iconSourceMock.mockReturnValue(pending.promise);
    textLogoFromSvgMock.mockResolvedValue({ name: "logo.svg", svg: "<svg/>", place: "left", size: 10 });

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const onChangeA = vi.fn();
    const onChangeB = vi.fn();

    const renderLogo = (shapeId: string, onChange: (logo: unknown) => void) => {
      act(() => {
        root!.render(createElement(NameTagLogoFields, {
          shapeId,
          logo: undefined,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          disabled: false,
          onChange,
        } as Parameters<typeof NameTagLogoFields>[0]));
      });
    };

    renderLogo("tag-A", onChangeA);
    act(() => host!.querySelector<HTMLButtonElement>(".name-tag-logo-header")!.click());
    chooseFile(host.querySelector<HTMLInputElement>('[data-testid="name-tag-logo-file"]')!, new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" }));
    // Switch to tag-B before tag-A's logo finishes reading!
    renderLogo("tag-B", onChangeB);

    await act(async () => {
      pending.resolve({ name: "logo.svg", svg: "<svg/>" });
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(onChangeA).not.toHaveBeenCalled();
    expect(onChangeB).not.toHaveBeenCalled();
  });

  it("VasePatternCard preserves concurrent edits to the same vase while an image decodes", async () => {
    const decodeGate = deferred<void>();
    const origImage = globalThis.Image;
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:vase-pic");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      imageSmoothingEnabled: true,
      imageSmoothingQuality: "high",
      drawImage: vi.fn(),
      getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(180) })),
    } as unknown as CanvasRenderingContext2D);
    globalThis.Image = class FakeImage {
      src = "";
      naturalWidth = 4;
      naturalHeight = 4;
      decode() { return decodeGate.promise; }
    } as unknown as typeof Image;

    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      const patches: Array<Partial<WorkplaneShape>> = [];
      const renderVase = (shape: WorkplaneShape) => {
        act(() => {
          root!.render(createElement(VasePatternCard, {
            shape,
            rows: [],
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            open: true,
            onOpenChange: vi.fn(),
            onUpdate: (patch) => { patches.push(patch); },
            onInteractionActiveChange: vi.fn(),
          }));
        });
      };

      renderVase(makeVase("vase-1", { effect: "bild", zoneTo: 80 }));
      chooseFile(host.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], "pic.png", { type: "image/png" }));
      // While the image is decoding, the user changes zoneTo from 80 to 55.
      renderVase(makeVase("vase-1", { effect: "bild", zoneTo: 55 }));

      await act(async () => {
        decodeGate.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(patches).toHaveLength(1);
      // Must preserve zoneTo: 55 instead of overwriting it with stale zoneTo: 80!
      expect((patches[0].vase as { zoneTo?: number } | undefined)?.zoneTo).toBe(55);
    } finally {
      globalThis.Image = origImage;
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it("GroupHolesCard keeps the slider thumb steady mid-drag when an earlier build updates the shape", () => {
    const hole = (diameter: number) => canonicalizeShape({
      id: "h1", name: "h1", kind: "cylinder", hole: true, color: "#999", x: 0, z: 0, elevation: 0, rotation: 0,
      size: diameter, width: diameter, depth: diameter, height: 20,
    } as WorkplaneShape);
    const body = canonicalizeShape({
      id: "b1", name: "b1", kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, size: 30, width: 30, depth: 30, height: 20,
    } as WorkplaneShape);
    const makeGroup = (diameter: number) => canonicalizeShape({
      ...body, id: "grp-1", kind: "group", groupOperation: "group",
      groupedBaseWidth: 30, groupedBaseDepth: 30, groupedBaseHeight: 20,
      groupedShapes: [body, hole(diameter)],
    } as WorkplaneShape);

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const render = (shape: WorkplaneShape) => {
      act(() => {
        root!.render(createElement(GroupHolesCard, {
          shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange: () => undefined,
        }));
      });
      return host!.querySelector<HTMLInputElement>("input[type=range]")!;
    };

    const slider = render(makeGroup(5));
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "9");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(slider.value).toBe("9");
    // Prior build lands with diameter 7 mid-drag: thumb must stay at 9!
    render(makeGroup(7));
    expect(slider.value).toBe("9");
  });

  it("TopActionPanel remounts AttachmentsPanel on projectId switch so an in-flight upload never attaches to another design", async () => {
    const readGate = deferred<ArrayBuffer>();
    const fakeFile = new File(["hello"], "note.txt", { type: "text/plain" });
    Object.defineProperty(fakeFile, "arrayBuffer", { value: () => readGate.promise });

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const changes: unknown[] = [];

    const renderPanel = (projectId: string) => {
      act(() => {
        root!.render(createElement(TopActionPanel, {
          panel: "attachments",
          drawingProjectId: projectId,
          projectName: projectId,
          shapeCount: 0,
          scopeLabel: "total",
          estimateShapes: [],
          attachments: [],
          attachmentsLocked: false,
          onAttachmentsChange: (next) => changes.push({ projectId, next }),
          onAttachmentDownload: vi.fn(),
          onAttachmentView: vi.fn(),
          onAttachmentNotice: vi.fn(),
          onClose: vi.fn(),
          onImportFiles: vi.fn(),
          onPickFile: vi.fn(),
          onPickProjectFile: vi.fn(),
          onPickInsertProjectFile: vi.fn(),
          onInsertDesignFile: vi.fn(),
          onPickReferenceImage: vi.fn(),
          onExport: vi.fn(),
          onExportStep: vi.fn(),
          onExportLyl: vi.fn(),
          onExportDrawing: vi.fn(),
          onExportImage: vi.fn(),
          onEstimatePrint: vi.fn(),
          drawingExporting: false,
          sharedProjectsEnabled: false,
          lylExporting: false,
          stepExporting: false,
          workspaceHistoryLimit: 50,
        } as unknown as Parameters<typeof TopActionPanel>[0]));
      });
    };

    renderPanel("proj-A");
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    chooseFile(input, fakeFile);

    // Switch to proj-B while note.txt is still being read!
    renderPanel("proj-B");

    await act(async () => {
      readGate.resolve(new TextEncoder().encode("hello").buffer);
      await new Promise((r) => setTimeout(r, 15));
    });

    expect(changes).toEqual([]);
  });

  it("page.tsx openProjectWithoutHistory aborts instead of resurrecting a project deleted while loading", async () => {
    const pageSource = readFileSync(join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const start = pageSource.indexOf("const openProjectWithoutHistory = async (");
    const end = pageSource.indexOf("/** With `open`, the copy opens", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const code = ts.transpileModule(`${pageSource.slice(start, end)}\nreturn openProjectWithoutHistory;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

    let releaseLoad!: (val: unknown) => void;
    const loadGate = new Promise((r) => { releaseLoad = r; });
    const deletedProjectIdsRef = { current: new Set<string>() };
    const projectsRef = { current: [{ id: "proj-1", name: "Test", revision: 1 }] };
    const saved: string[] = [];
    const opened: string[] = [];
    const cleared: string[] = [];

    const openProjectWithoutHistory = new Function(
      "window", "safeLocalStorage", "projects", "projectsRef", "deletedProjectIdsRef", "setDashboardNotice", "t",
      "settledProjectSaves", "projectShapeSaveQueuesRef", "openingTabId", "markDesignOpening", "clearDesignOpening",
      "unsavedEntryOf", "unsavedProjectsRef", "loadProjectShapes", "claimStoredWriteRevision", "releaseStoredWriteClaim",
      "loadEditorHistory", "projectShapeCacheEntry", "serverPartsOf", "designPartsOf", "bodiesFingerprint",
      "markEntryStored", "saveProjectShapes", "projectShapeSaveContext", "clearUnsavedProject",
      "updateProjectsNow", "setProjectShapesById", "openEditor", "DESIGN_OPENED_AFTER_MS", "localizedThrownError",
      code,
    )(
      { localStorage: {}, setTimeout: globalThis.setTimeout.bind(globalThis) },
      () => ({}),
      projectsRef.current,
      projectsRef,
      deletedProjectIdsRef,
      () => undefined,
      (k: string) => k,
      async () => undefined,
      { current: {} },
      () => "tab-test",
      () => undefined,
      (_s: unknown, id: string) => cleared.push(id),
      async () => undefined,
      { current: new Map() },
      async () => loadGate,
      async () => 2,
      () => undefined,
      async () => undefined,
      (rev: number, shapes: unknown[]) => ({ revision: rev, shapes }),
      () => ({ storedAgain: () => undefined }),
      () => ({}),
      () => "fp",
      () => undefined,
      async (id: string) => { saved.push(id); },
      () => ({}),
      () => undefined,
      () => undefined,
      () => undefined,
      (id: string) => opened.push(id),
      100,
      (_e: unknown, fallback: string) => fallback,
    ) as (projectId: string) => Promise<void>;

    const run = openProjectWithoutHistory("proj-1");
    await Promise.resolve();
    // User deletes proj-1 while loadProjectShapes is awaiting IndexedDB!
    deletedProjectIdsRef.current.add("proj-1");
    projectsRef.current = [];
    releaseLoad({ revision: 1, shapes: [{ id: "b1" }], history: [{ shapes: [{ id: "b1" }] }], historyIndex: 0 });
    await run;

    expect(saved).toEqual([]);
    expect(opened).toEqual([]);
    expect(cleared).toContain("proj-1");
  });
});
