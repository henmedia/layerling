// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/* The real editor, its view and its export window replaced, on a page that keeps a design from the server. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Packed = { projectName: string; shapes: WorkplaneShape[]; notes: WorkplaneNote[]; attachments: { name: string }[] };
type ViewProps = {
  shapes: WorkplaneShape[];
  notes: WorkplaneNote[];
  onUpdateShape: (id: string, patch: object) => void;
  onNoteUpdate: (id: string, patch: object) => void;
  onInteractionActiveChange: (active: boolean) => void;
  onCancelInteraction: () => void;
};
type ExportProps = {
  onExportLyl: (name: string, history: string, target: string) => Promise<void>;
  onAttachmentsChange: (files: object[]) => void;
};
const seen = vi.hoisted(() => ({ view: null as unknown, panel: null as unknown }));
const view = () => seen.view as ViewProps;
const panel = () => seen.panel as ExportProps;

vi.mock("@/lib/lylProject", async (original) => ({
  ...(await original<object>()),
  // The package is what was packed; the page below reads it as the server would keep it.
  exportLylProject: async (project: unknown) => Object.assign(new Uint8Array([1]), { project }),
}));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    seen.view = props;
    return null;
  },
}));
vi.mock("@/components/workplane/TopActionPanel", async (original) => ({
  ...(await original<object>()),
  TopActionPanel: (props: unknown) => {
    seen.panel = props;
    return null;
  },
}));

const realPause = globalThis.setTimeout;
const PICTURE = `data:image/png;base64,${"A".repeat(200)}`;
let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });

beforeAll(async () => {
  // The first load of the editor takes its time on a busy machine, which is not the first test's.
  await import("@/components/LayerlingEditor");
  await import("@/components/workplane/TopActionPanel");
  vi.useFakeTimers();
}, 240000);
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  URL.createObjectURL ??= () => "blob:test";
  URL.revokeObjectURL ??= () => {};
  seen.panel = null;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  await settle(1000);
});
const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
/** Every pause before the page and the server get a change is over. */
const finish = () => settle(9000);

const box = (id: string, width = 20) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width, depth: 20, height: 20, rotation: 0, color: "#cc8844" }) as unknown as WorkplaneShape;
const file = (name: string) => ({ id: `file-${name}`, name, mediaType: "text/plain", sha256: name, bytes: new Uint8Array([1]) });
const note = (id: string, text = id): WorkplaneNote => ({ id, text, x: 0, y: 0, z: 0 });

/** A page with the editor on the server design "Part": one box and a note. */
async function openPage() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const { serverDesignParts } = await import("@/lib/serverDesignParts");
  const stateOf = (shapes: WorkplaneShape[], notes: WorkplaneNote[] = [note("n0")], attachments: object[] = []) => {
    const own = shapes.map(canonicalizeShape);
    return { shapes: own, history: [editorHistoryEntry(own, [], notes, horizontalPlacementWorkplane())], historyIndex: 0, attachments: attachments as never[], assets: [] };
  };
  const server = serverDesignParts();
  const page = {
    entry: stateOf([box("a")]),
    /** Each state the editor gave to the page, which writes it to the browser. */
    stored: [] as { shapes: WorkplaneShape[]; attachments: { name: string }[]; history: { notes?: WorkplaneNote[] }[]; historyIndex: number }[],
    sent: [] as (Packed & { fileName: string })[],
    file: "Part.lyl",
    answer: null as null | ((fileName: string) => Promise<unknown>),
  };
  let render: () => void = () => {};
  server.came(page.entry);
  (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = async () => PICTURE;
  function Page() {
    const [revision, setRevision] = useState(1);
    render = () => setRevision((count) => count + 1);
    return createElement(LayerlingEditor, {
      projectId: "p1",
      projectName: "Part",
      projectRevision: revision,
      serverFileName: page.file,
      serverParts: server,
      sharedProjectsEnabled: true,
      initialShapes: page.entry.shapes,
      initialHistory: page.entry.history,
      initialHistoryIndex: page.entry.historyIndex,
      initialAttachments: page.entry.attachments,
      initialAssets: page.entry.assets,
      onHome: () => {},
      onProjectShapesChange: (snapshot: never) => {
        page.entry = snapshot;
        page.stored.push(snapshot);
        render();
      },
      onSaveSharedProject: async ({ exportName, bytes, targetFileName, packed }: { exportName: string; bytes: { project: Packed }; targetFileName?: string; packed: Parameters<typeof server.sent>[0] }) => {
        const fileName = targetFileName ?? `${exportName}.lyl`;
        if (fileName === page.file && server.outdated(packed)) throw Object.assign(new Error("outdated"), { outdated: true });
        await page.answer?.(fileName);
        page.sent.push({ ...bytes.project, fileName });
        page.file = fileName;
        server.sent(packed);
        render();
        return `saved ${fileName}`;
      },
    } as never);
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(Page)));
  await settle(500);
  return {
    page,
    server,
    stateOf,
    render: () => act(() => render()),
    comes: (state: ReturnType<typeof stateOf>) => {
      page.entry = state;
      server.came(state);
      act(() => render());
    },
    width: (value: number, id = "a") => act(() => view().onUpdateShape(id, { width: value })),
    /** The export window, which also holds the attached files. */
    openPanel: async () => {
      act(() => document.querySelector<HTMLButtonElement>('button[data-favorite-id="export"]')!.click());
      // Loaded when it is first opened, which no clock of the test moves.
      for (let turn = 0; turn < 200 && !seen.panel; turn += 1) await act(async () => { await new Promise((resolve) => realPause(resolve, 10)); });
      expect(panel()).not.toBeNull();
    },
    sent: () => page.sent.map((design) => `${design.fileName} ${design.shapes.map((shape) => shape.width).join()}`),
    said: () => document.body.textContent ?? "",
  };
}

describe("Audit gp33-53: a stopped automatic save and a save by hand", () => {
  /** Another computer changed the file: the automatic save of a change here stops. */
  async function stopped() {
    const it = await openPage();
    it.page.answer = async (fileName) => { if (fileName === "Part.lyl") throw Object.assign(new Error("changed"), { conflict: true }); };
    it.width(30);
    await finish();
    expect(it.said()).toContain(t("status.serverSaveStopped"));
    expect(it.sent()).toEqual([]);
    return it;
  }

  it("under a new name it went through: later changes go to that file by themselves, and what it saved does not go twice", async () => {
    const it = await stopped();
    await it.openPanel();
    await act(async () => panel().onExportLyl("Part 2", "full", "shared"));
    await finish();
    expect(it.sent()).toEqual(["Part 2.lyl 30"]);
    it.page.answer = null;
    it.width(40);
    await finish();
    expect(it.sent()).toEqual(["Part 2.lyl 30", "Part 2.lyl 40"]);
  });

  it("what was changed while it was on its way goes after it", async () => {
    const it = await stopped();
    await it.openPanel();
    let answered: () => void = () => {};
    it.page.answer = () => new Promise<void>((resolve) => { answered = resolve; });
    let running: Promise<void> | null = null;
    act(() => { running = panel().onExportLyl("Part 2", "full", "shared"); });
    await settle(500);
    it.width(50);
    await settle(500);
    it.page.answer = null;
    await act(async () => { answered(); await running; });
    expect(it.sent()).toEqual(["Part 2.lyl 30"]);
    await finish();
    expect(it.sent()).toEqual(["Part 2.lyl 30", "Part 2.lyl 50"]);
  });

  it("over the changed file it is refused as before, and the stop stays", async () => {
    const it = await stopped();
    await it.openPanel();
    await act(async () => panel().onExportLyl("Part", "full", "shared"));
    it.width(40);
    await finish();
    expect(it.sent()).toEqual([]);
  });
});

describe("Audit gp33-53: a file or note changed while something is held", () => {
  const hold = (active: boolean) => act(() => view().onInteractionActiveChange(active));
  const copy = (it: Awaited<ReturnType<typeof openPage>>) => {
    const last = it.page.stored.at(-1);
    return last && `${last.shapes[0]!.width} ${last.history[last.historyIndex]!.notes?.map((entry) => entry.text).join()} ${last.attachments.map((entry) => entry.name).join()}`;
  };
  const add = () => act(() => panel().onAttachmentsChange([file("f")]));

  it("a file reaches the browser's copy once the hold ends, though no body changed", async () => {
    const it = await openPage();
    await it.openPanel();
    hold(true);
    add();
    await settle(200);
    hold(false);
    await settle(1000);
    expect(copy(it)).toBe("20 n0 f");
  });

  it("a hold that lasts delays it only", async () => {
    const it = await openPage();
    await it.openPanel();
    hold(true);
    add();
    await settle(3000);
    expect(copy(it)).toBe("20 n0 f");
    // Said once: nothing more goes there when the hold ends.
    const count = it.page.stored.length;
    hold(false);
    await settle(1000);
    expect(it.page.stored.length).toBe(count);
  });

  it("a note as well", async () => {
    const it = await openPage();
    hold(true);
    act(() => view().onNoteUpdate("n0", { text: "typed" }));
    await settle(200);
    hold(false);
    await settle(1000);
    expect(copy(it)).toBe("20 typed ");
  });

  it("the drag taken back with Escape does not take the file with it", async () => {
    const it = await openPage();
    await it.openPanel();
    hold(true);
    it.width(33);
    add();
    act(() => view().onCancelInteraction());
    hold(false);
    await settle(1000);
    expect(copy(it)).toBe("20 n0 f");
  });

  it("a file added just before the hold, and the window left during it", async () => {
    const it = await openPage();
    await it.openPanel();
    add();
    hold(true);
    it.width(33);
    it.width(20);
    await act(async () => { window.dispatchEvent(new Event("pagehide")); });
    expect(copy(it)).toBe("20 n0 f");
  });

  it("nothing changed in a hold: nothing is stored", async () => {
    const it = await openPage();
    const count = it.page.stored.length;
    hold(true);
    it.width(33);
    act(() => view().onCancelInteraction());
    hold(false);
    await settle(3000);
    expect(it.page.stored.length).toBe(count);
  });
});

describe("Audit gp33-53: what stands beside the bodies, in the open editor", () => {
  it("the page is told that a state was taken only once the editor has its bodies", async () => {
    const it = await openPage();
    const told: string[] = [];
    it.server.onTaken = () => told.push(it.server.holds!().shapes.map((shape) => shape.id).join());
    it.comes(it.stateOf([box("a"), box("b")]));
    await settle(100);
    expect(told).toEqual(["a,b"]);
    // Once for each.
    it.render();
    await settle(100);
    expect(told).toHaveLength(1);
  });

  /** The server file comes during a second drag, begun before the first one had reached the page. */
  async function during(file: object | undefined) {
    const it = await openPage();
    const hold = (active: boolean) => act(() => view().onInteractionActiveChange(active));
    hold(true);
    it.width(25);
    hold(false);
    hold(true);
    it.page.entry = it.stateOf([box("a")]);
    it.server.came(it.page.entry, file as never);
    it.render();
    it.width(30);
    hold(false);
    await finish();
    return [view().shapes[0]!.width, it.sent()] as const;
  }
  it("not sure whose bodies count: those of the file are open, also when the page gave the same ones before", async () => {
    const { projectShapesFingerprint, canonicalShapeList } = await import("@/lib/editorHistory");
    const bodies = projectShapesFingerprint(canonicalShapeList([box("a")]));
    const [width, sent] = await during({ revision: "r1", bodies, copyBodies: bodies, storedAt: 5, unsure: true });
    // Nor do those of here go over them; the file's own state may be sent back once, as after any drag that ends in one.
    expect([width, sent.filter((entry) => entry !== "Part.lyl 20")]).toEqual([20, []]);
  });
  it("a state that changes nothing leaves the drag held through it, and one nothing is known of as well", async () => {
    const it = await openPage();
    act(() => view().onInteractionActiveChange(true));
    it.width(30);
    it.comes(it.stateOf([box("a")]));
    act(() => view().onInteractionActiveChange(false));
    await finish();
    expect(view().shapes[0]!.width).toBe(30);
    await act(async () => root?.unmount());
    container?.remove();
    expect((await during(undefined))[0]).toBe(30);
  });

  it("measurements the view has just read stay in the memory a sketch gives them back from", async () => {
    await openPage();
    const { DESIGN_SIDES_EVENT } = await import("@/lib/serverDesignParts");
    const { toolMemory } = seen.view as { toolMemory: { current: object } };
    // As the view does on this event, before the editor hears of it.
    const read = { tapeModel: "as the design keeps it" };
    toolMemory.current = read;
    act(() => void window.dispatchEvent(new CustomEvent(DESIGN_SIDES_EVENT, { detail: "p1" })));
    expect(toolMemory.current).toBe(read);
  });
});
