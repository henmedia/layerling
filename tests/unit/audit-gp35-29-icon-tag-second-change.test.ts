import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

// The icon tag card sends each change on its own; the kernel takes a moment to build the tag. The editor's own code is run here.
const piece = editorSource("const iconLayerTimerRef = useRef", "/** `count` tags like the selected one");
type Patch = Record<string, unknown>;

// The clock of the test runs, not the PC's: a busy one would let the waits below overtake the builds.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

function stage() {
  const layers = [{ color: "#111111", height: 1 }, { color: "#222222", height: 2 }];
  const tag = { id: "tag", name: "Tag", kind: "box", color: "#111111", x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 40, height: 3, size: 40, layeredIcon: true } as unknown as WorkplaneShape;
  const shapesRef = { current: [tag] };
  const built: Array<{ iconWidth: number; layers: unknown; keyring: unknown; flush: unknown }> = [];
  const commits: string[] = [];
  const stack = { source: {}, width: 40, layers, ids: [], keyring: null, flush: null, back: null, place: { elevation: 0 }, name: "Tag" };
  const state = { fail: false };
  const render = editorPiece<(patch: Patch) => void>(piece, () => ({
    projectId: "p", window: globalThis, projectInfoRef: { current: { projectId: "p" } }, historyJumpRef: { current: 0 }, historyViewStateRef: { current: null }, sketchActiveRef: { current: false }, geometryAbortRef: { current: new AbortController() }, projectShapesFingerprint, shapesRef,
    selectedShape: shapesRef.current[0], selectedShapes: shapesRef.current, bodyLocked: () => false, bodyLockRefusalMessage: () => "locked", offersIconLayers: () => true,
    iconLayerStack: () => stack, ICON_TAG_LAYERS: layers, layersOnlyRecolored: () => true, recoloredTagLayers: (shape: WorkplaneShape) => shape,
    setNotice: () => undefined, t: (key: string) => key, localizedError: String, restoreGroupedChildren: () => [],
    iconWidthInFinished: (finished: number) => finished, iconTagFinishedWidth: () => 40, DEFAULT_KEYRING_DIAMETER: 5,
    iconTagArea: async (_source: unknown, _width: number, iconWidth: number) => { await new Promise((resolve) => { setTimeout(resolve, 60); }); return { iconWidth }; },
    layeredIconShape: async (area: { iconWidth: number }, wanted: unknown, _place: unknown, _ids: unknown, _id: string, shape: WorkplaneShape, keyring: unknown, flush: unknown) => {
      if (state.fail) throw new Error("no");
      built.push({ iconWidth: area.iconWidth, layers: wanted, keyring, flush });
      return { ...shape, width: area.iconWidth };
    },
    keyringTabShape: () => ({ id: "tab" }), keyringTabAt: () => ({ id: "tab" }), iconFreeKeyringPlace: () => null,
    commitShapes: (next: WorkplaneShape[], _selection: unknown, message: string) => { shapesRef.current = next; commits.push(message); },
  }), "layerSelectedIcon");
  return { change: (patch: Patch) => render()(patch), built, commits, state };
}

describe("two changes to an icon tag, the second while the first is being built (gp35-29)", () => {
  it("keeps both", async () => {
    const { change, built, commits } = stage();
    change({ finishedWidth: 60 });
    await wait(280);
    change({ flush: { depth: 1 } });
    await wait(450);
    expect(commits).toHaveLength(1);
    expect(built.at(-1)).toMatchObject({ iconWidth: 60, flush: { depth: 1 } });
  });

  it("lets a later choice of the key ring hole stand in for the tab asked for before", async () => {
    const { change, built, commits } = stage();
    change({ keyringTab: true });
    await wait(280);
    change({ keyring: { side: "left", diameter: 5 } });
    await wait(450);
    expect(built.at(-1)?.keyring).toEqual({ side: "left", diameter: 5 });
    expect(commits).toEqual(["status.iconLayersUpdated"]);
  });

  it("does not bring a change back that is done with, laid in or refused", async () => {
    const { change, built, state } = stage();
    state.fail = true;
    change({ flush: { depth: 1 } });
    await wait(450);
    state.fail = false;
    change({ finishedWidth: 60 });
    await wait(450);
    change({ keyring: null });
    await wait(450);
    expect(built.map((entry) => [entry.iconWidth, entry.flush])).toEqual([[60, null], [40, null]]);
  });
});
