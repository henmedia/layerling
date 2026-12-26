// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-28: a tool window while its work runs, and while the body it stands over changes. On the real editor with
 * the real windows; the view, the toolbar and the kernel's cut are replaced, the cut by one that ends when the test says.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown, cuts: [] as Array<() => void>, checked: [] as WorkplaneShape[] }));
type Pick = { shapeId: string; point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
const view = () => seen.view as { shapes: WorkplaneShape[]; onSelectShape: (id: string) => void; onMateFacePick: (pick: Pick) => void; onLayFlatPick: (pick: Pick) => void };
const tools = () => seen.tools as Record<string, () => void>;
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({ ...(await original<object>()), SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; } }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  buildGroupedShapeOffThread: (parts: WorkplaneShape[]) => new Promise((resolve) => {
    seen.cuts.push(() => resolve({ group: { ...parts[0], id: "made", groupedShapes: parts }, failureNotice: "" }));
  }),
  // The mold's live check: only what it was asked about.
  analyseMoldOffThread: async (targets: readonly WorkplaneShape[]) => { seen.checked.push(targets[0]); return { analysis: null, error: "" }; },
}));
// The pocket's own body: one hole, without the kernel that would build it.
vi.mock("@/lib/faceToolBody", async (original) => ({
  ...(await original<object>()),
  faceToolBodies: async (source: WorkplaneShape) => [{ ...source, id: "pocket", hole: true, width: 10, depth: 10 }],
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 600000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  seen.cuts.length = 0;
  seen.checked.length = 0;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

const settle = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
/** Waits until the check holds, one step after the other: waitFor gives up amid a step, and the next test then hangs. */
async function until(check: () => void) {
  for (const end = Date.now() + 12000; ;) {
    await settle();
    try { return check(); } catch (error) { if (Date.now() > end) throw error; }
  }
}
const button = (kind: "secondary" | "primary") => container!.querySelector<HTMLButtonElement>(`.edge-modifier-footer .${kind}`);
const click = (kind: "secondary" | "primary") => act(async () => button(kind)!.click());
const press = async (key: string, more: object = {}) => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, bubbles: true, ...more })); });
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keyup", { key, code: key, bubbles: true, ...more })); });
  await settle();
};
const top: Pick = { shapeId: "box", point: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
const front: Pick = { shapeId: "box", point: { x: 0, y: 10, z: 20 }, normal: { x: 0, y: 0, z: 1 } };

/** The editor with one box of 40 x 40 x 20 in it, selected. */
async function openEditor(more: object = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const box = { id: "box", kind: "box", name: "box", x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, rotation: 0, color: "#cc8844", ...more } as unknown as WorkplaneShape;
  const shapes = [canonicalizeShape(box)];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onSelectShape("box"));
}

/** Opens the tool, picks the face and presses Create, which then is at work. */
async function createAtWork(tool: string, pick: Pick) {
  await openEditor();
  await act(async () => tools()[tool]());
  await act(async () => view().onMateFacePick(pick));
  await until(() => expect(button("primary")?.disabled).toBe(false));
  await click("primary");
  await until(() => expect(seen.cuts).toHaveLength(1));
  expect(button("primary")!.disabled).toBe(true);
}

describe.each([["threaded insert", "onThreadInsert"], ["magnet pocket", "onMagnetPocket"]])("audit gp35-28: the %s at work", (_name, tool) => {
  it("has no way back to picking until the hole is made", async () => {
    const { t } = await import("@/lib/i18n");
    await createAtWork(tool, top);
    expect(button("secondary")!.textContent).toBe(t("threadInsert.repick"));
    expect(button("secondary")!.disabled).toBe(true);
    await click("secondary");
    await act(async () => seen.cuts[0]());
    await until(() => expect(view().shapes.map((shape) => shape.id)).toEqual(["made"]));
  });

  it("says so when the part was moved meanwhile, and is not left standing dead", async () => {
    const { t } = await import("@/lib/i18n");
    await createAtWork(tool, top);
    await press("ArrowRight");
    expect(view().shapes[0].x).not.toBe(0);
    await act(async () => seen.cuts[0]());
    await until(() => expect(container!.textContent).toContain(t("threadInsert.status.changedWhile")));
    expect(view().shapes.map((shape) => shape.id)).toEqual(["box"]);
    // Opened again it works as before.
    if (!button("primary")) await act(async () => tools()[tool]());
    const at = view().shapes[0].x;
    await act(async () => view().onMateFacePick({ ...top, point: { ...top.point, x: at } }));
    await until(() => expect(button("primary")?.disabled).toBe(false));
  });
});

describe("audit gp35-28: pushing a face and the support rib at work", () => {
  it("the face tool cannot go back to picking while the pocket it then lays in is made", async () => {
    const { t } = await import("@/lib/i18n");
    await createAtWork("onFaceTool", front);
    expect(button("secondary")!.textContent).toBe(t("faceTool.repick"));
    expect(button("secondary")!.disabled).toBe(true);
    await act(async () => seen.cuts[0]());
    await until(() => expect(view().shapes.map((shape) => shape.id)).toEqual(["made"]));
  });

  it("nor can the support rib, and both can before and after", async () => {
    const { SupportRibPanel } = await import("@/components/workplane/SupportRibPanel");
    const { readSupportRibSettings } = await import("@/lib/supportRib");
    const { DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    for (const [step, busy, disabled] of [["ready", false, false], ["ready", true, true], ["pick", true, false]] as const) {
      const props = { targetName: "Box", step, settings: readSupportRibSettings(0.4), workspace: DEFAULT_WORKPLANE_WORKSPACE, face: null, plan: null, problem: null, busy, onChange: () => {}, onRepick: () => {}, onApply: () => {}, onCancel: () => {} };
      await act(async () => root!.render(createElement(SupportRibPanel as never, props)));
      expect(button("secondary")!.disabled, `${step}, busy ${busy}`).toBe(disabled);
    }
  });
});

describe("audit gp35-28: a body changed under an open window", () => {
  it("the cable channel's ends are picked again when the body is moved, and stay when it is only recoloured", async () => {
    const { t } = await import("@/lib/i18n");
    await openEditor({ width: 60, height: 30 });
    await act(async () => tools().onCableChannel());
    const pickEnds = async (x: number) => {
      await act(async () => view().onLayFlatPick({ shapeId: "box", point: { x: x - 30, y: 15, z: 0 }, normal: { x: -1, y: 0, z: 0 } }));
      await act(async () => view().onLayFlatPick({ shapeId: "box", point: { x, y: 30, z: 0 }, normal: { x: 0, y: 1, z: 0 } }));
      await until(() => expect(button("primary")?.disabled).toBe(false));
    };
    await pickEnds(0);
    expect(container!.textContent).not.toContain(t("cable.pickNow"));
    // Seen through or not, it is where it was.
    await press("t");
    await settle(400);
    expect(view().shapes[0].transparent).toBe(true);
    expect(container!.textContent).not.toContain(t("cable.pickNow"));
    await until(() => expect(button("primary")?.disabled).toBe(false));
    await press("ArrowRight");
    await settle(400);
    const x = view().shapes[0].x;
    expect(x).not.toBe(0);
    expect(container!.textContent).toContain(t("cable.pickNow"));
    expect(button("primary")!.disabled).toBe(true);
    await pickEnds(x);
  });

  it("the mold is checked again for the body as it is now, once", async () => {
    await openEditor();
    await act(async () => tools().onMold());
    await until(() => expect(seen.checked).toHaveLength(1));
    await press("ArrowRight");
    await until(() => expect(seen.checked).toHaveLength(2));
    expect(seen.checked[1].x).toBe(view().shapes[0].x);
    expect(seen.checked[1].x).not.toBe(0);
    await settle(600);
    expect(seen.checked).toHaveLength(2);
  });
});
