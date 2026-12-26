// @vitest-environment jsdom
import { act, createElement, useEffect, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildVaseBody, type VaseBodyWorkerRequest } from "@/lib/vaseBody";
import { vaseDraftBuild } from "@/lib/vaseSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-22: captured pictures (capture_image, save_project thumbnail, export_mesh 3MF thumbnail) must never
 * show a coarse vase draft ("entwurf"), neither while a vase control is held (vaseBeingDragged) nor right after
 * release when settleVasesDrawn() ran flushSync before WorkplaneViewport's passive useEffect rebuilt the WebGL scene.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  view: null as unknown,
  drawnCaptures: [] as Array<{ source: string; draft: boolean; polySides: number | undefined }>,
  exportThumbnailCalled: 0,
}));

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: { shapes: WorkplaneShape[] }) => {
    seen.view = props;
    // Mirror WorkplaneViewport.tsx:4376 + vaseShape.ts:418: WebGL meshes are rebuilt in a passive useEffect
    // and read vaseDraftBuild(shape.id) at mesh-build time.
    const drawnRef = useRef<Array<{ id: string; kind: string; draft: boolean; polySides: number | undefined }>>(
      props.shapes.map((shape) => ({ id: shape.id, kind: shape.kind, draft: shape.kind === "vase" && vaseDraftBuild(shape.id), polySides: shape.vase?.polySides })),
    );
    useEffect(() => {
      drawnRef.current = props.shapes.map((shape) => ({
        id: shape.id,
        kind: shape.kind,
        draft: shape.kind === "vase" && vaseDraftBuild(shape.id),
        polySides: shape.vase?.polySides,
      }));
    }, [props.shapes]);
    useEffect(() => {
      const record = (source: string) => {
        const vase = drawnRef.current.find((shape) => shape.kind === "vase");
        seen.drawnCaptures.push({ source, draft: Boolean(vase?.draft), polySides: vase?.polySides });
        return `data:image/png;base64,${"A".repeat(200)}`;
      };
      window.layerlingCaptureView = () => record("captureView");
      window.layerlingCaptureImage = () => record("captureImage");
      window.layerlingCaptureCanvas = () => record("captureCanvas");
      window.layerlingCaptureCanvasAsync = async () => record("captureCanvasAsync");
      return () => {
        delete window.layerlingCaptureView;
        delete window.layerlingCaptureImage;
        delete window.layerlingCaptureCanvas;
        delete window.layerlingCaptureCanvasAsync;
      };
    }, []);
    return null;
  },
}));

vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  meshExportFileOffThread: async () => ({
    bytes: new Uint8Array([1, 2, 3, 4]),
    bodies: 1,
    triangles: 12,
    merged: 0,
    failed: 0,
    splinters: 0,
    filamentColors: [],
  }),
}));

vi.mock("@/lib/backupDownload", async (original) => {
  const actual = await original<typeof import("@/lib/backupDownload")>();
  return {
    ...actual,
    exportThumbnail: async (format: string, shapes: readonly { id: string }[]) => {
      seen.exportThumbnailCalled += 1;
      if (format !== "3mf") return undefined;
      await actual.capturedDesignPicture(shapes.map((shape) => shape.id), actual.EXPORT_PICTURE_DEADLINE_MS);
      return new Uint8Array([137, 80, 78, 71]);
    },
  };
});

/** Worker that delivers coarse drafts on demand and holds final-detail replies so vasesWaiting() stays true. */
class HeldVaseWorker {
  static held: Array<() => void> = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  private gone = false;
  postMessage(request: VaseBodyWorkerRequest) {
    if (!request || typeof request !== "object" || !("settings" in request) || !request.settings) return;
    HeldVaseWorker.held.push(() => {
      if (!this.gone) this.onmessage?.({ data: { requestId: request.requestId, body: buildVaseBody(request.settings) } });
    });
  }
  terminate() {
    this.gone = true;
  }
}

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };
type ViewProps = {
  shapes: WorkplaneShape[];
  onUpdateShape: (id: string, patch: Partial<WorkplaneShape>) => void;
  onInteractionActiveChange: (active: boolean) => void;
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.stubGlobal("Worker", HeldVaseWorker);
  HeldVaseWorker.held = [];
  seen.drawnCaptures = [];
  seen.exportThumbnailCalled = 0;
});
afterEach(async () => {
  const { forgetVases } = await import("@/lib/vaseDraft");
  forgetVases();
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

async function openVaseEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
  const { normalizeVaseSettings } = await import("@/lib/vaseSettings");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: Answer) => void>();
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answers.get(asked.result.commandId)?.(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const vaseAsset = toolbarShapeAssets.find((entry) => entry.kind === "vase")!;
  const rawVase = makeShapeFromAsset(vaseAsset, { x: 0, z: 0 }) as WorkplaneShape;
  const vase = canonicalizeShape({
    ...rawVase,
    id: "vase-1",
    vase: normalizeVaseSettings({ ...rawVase.vase, quality: "standard", section: "vieleck", polySides: 6 }),
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-vase", projectName: "Vase", projectRevision: 1, initialShapes: [vase],
    initialHistory: [editorHistoryEntry([vase], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const run = async (action: string, params: object = {}) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await answered;
    });
    return answer;
  };
  const view = () => seen.view as ViewProps;
  return { run, view, vase };
}

/** Puts a coarse ("entwurf") draft step of `vase-1` onto the live viewport. */
async function startCoarseVaseDraft(view: () => ViewProps, vase: WorkplaneShape, polySides: number) {
  const { applyVaseChange, beginVaseDraft } = await import("@/lib/vaseDraft");
  const { normalizeVaseSettings } = await import("@/lib/vaseSettings");
  let hold!: { end: () => void };
  await act(async () => {
    view().onInteractionActiveChange(true);
    hold = beginVaseDraft(vase.id, () => view().onInteractionActiveChange(false));
    applyVaseChange(
      vase,
      normalizeVaseSettings({ ...vase.vase, quality: "standard", section: "vieleck", polySides }),
      (patch) => view().onUpdateShape(vase.id, patch),
    );
  });
  // Let the worker answer the coarse draft request so viewportShapes holds quality "entwurf".
  while (HeldVaseWorker.held.length) {
    const reply = HeldVaseWorker.held.shift()!;
    await act(async () => { reply(); });
  }
  // Wait out vaseShape.ts stepGapMs throttle if a previous test recently showed a step.
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 250)); });
  const shown = view().shapes.find((shape) => shape.id === vase.id)!;
  expect(vaseDraftBuild(vase.id)).toBe(true);
  expect(shown.vase?.polySides).toBe(polySides);
  return hold;
}

describe("Audit gp35-22: captured pictures never show a coarse vase draft", () => {
  it("refuses capture_image and skips 3MF thumbnail capture while a vase control is still held", async () => {
    const editor = await openVaseEditor();
    const hold = await startCoarseVaseDraft(editor.view, editor.vase, 8);

    const shot = await editor.run("capture_image", { face: "current" });
    expect(shot.ok).toBe(false);
    expect(seen.drawnCaptures).toEqual([]);

    const cleanShot = await editor.run("capture_image", { face: "current", clean: true });
    expect(cleanShot.ok).toBe(false);
    expect(seen.drawnCaptures).toEqual([]);

    const saved = await editor.run("save_project", {});
    expect(saved.ok).toBe(false);
    expect(seen.drawnCaptures).toEqual([]);

    const exported = await editor.run("export_mesh", { format: "3mf" });
    expect(exported.ok).toBe(true);
    expect(seen.exportThumbnailCalled).toBe(0);
    expect(seen.drawnCaptures).toEqual([]);

    await act(async () => { hold.end(); });
  });

  it("waits for WorkplaneViewport to draw the settled vase after release before capture_image", async () => {
    const editor = await openVaseEditor();
    const hold = await startCoarseVaseDraft(editor.view, editor.vase, 8);

    // Release the slider: final body waits on the held worker while viewport still holds the coarse draft mesh.
    await act(async () => { hold.end(); });
    const { vaseBeingDragged, vasesWaiting } = await import("@/lib/vaseDraft");
    expect(vaseBeingDragged()).toBe(false);
    expect(vasesWaiting()).toBe(true);
    expect(vaseDraftBuild(editor.vase.id)).toBe(true);

    const shot = await editor.run("capture_image", { face: "current" });
    expect(shot.ok).toBe(true);
    expect(seen.drawnCaptures).toEqual([{ source: "captureView", draft: false, polySides: 8 }]);
  });

  it("save_project right after release captures the settled vase, never the coarse draft", async () => {
    const editor = await openVaseEditor();
    const hold = await startCoarseVaseDraft(editor.view, editor.vase, 9);
    await act(async () => { hold.end(); });

    const saved = await editor.run("save_project", {});
    expect(saved.ok).toBe(true);
    expect(seen.drawnCaptures).toEqual([{ source: "captureCanvasAsync", draft: false, polySides: 9 }]);
  });

  it("export_mesh 3MF right after release captures the settled vase for its thumbnail, never the coarse draft", async () => {
    const editor = await openVaseEditor();
    const hold = await startCoarseVaseDraft(editor.view, editor.vase, 7);
    await act(async () => { hold.end(); });

    const exported = await editor.run("export_mesh", { format: "3mf" });
    expect(exported.ok).toBe(true);
    expect(seen.drawnCaptures).toEqual([{ source: "captureCanvasAsync", draft: false, polySides: 7 }]);
  });
});
