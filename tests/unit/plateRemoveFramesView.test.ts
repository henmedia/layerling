// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useBuildPlates } from "@/components/workplane/useBuildPlates";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// #2849: removing the plate the view looked at left the view where it had stood, and a double click that centred the
// view on another plate left the plate bar on the old one.

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  delete (window as { layerlingFramePlates?: unknown }).layerlingFramePlates;
  vi.useRealTimers();
});

type Plates = ReturnType<typeof useBuildPlates>;

function mount(historyPlatesRef?: { current: boolean }) {
  let workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["A", "B", "C"] };
  const hook: { current: Plates | null } = { current: null };
  let rerender = () => {};
  function Harness() {
    const workspaceRef = useRef(workspace);
    const snapGridRef = useRef(DEFAULT_SNAP_GRID);
    const shapesRef = useRef([]);
    const selectedIdsRef = useRef<string[]>([]);
    hook.current = useBuildPlates({
      workspace,
      workspaceRef,
      snapGridRef,
      shapes: [],
      shapesRef,
      selectedIdsRef,
      selectedCount: 0,
      overhangs: [],
      roundPlate: false,
      commitShapes: () => true,
      updateWorkspace: ({ workspace: next }) => {
        workspaceRef.current = next;
        workspace = next;
        rerender();
      },
      setNotice: () => {},
      historyPlatesRef,
    });
    return null;
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  rerender = () => root!.render(createElement(Harness));
  act(() => rerender());
  return { hook, setPlates: (plates: string[]) => {
    workspace = { ...workspace, plates };
    rerender();
  } };
}

function watchFrames() {
  vi.useFakeTimers();
  const framed: Array<[number, number]> = [];
  (window as { layerlingFramePlates?: (from: number, to: number) => boolean }).layerlingFramePlates = (from, to) => {
    framed.push([from, to]);
    return true;
  };
  return framed;
}

describe("the view and the plate bar follow the active plate (#2849)", () => {
  it("removing the active plate turns the view to the plate that is active now", () => {
    vi.useFakeTimers();
    const framed: Array<[number, number]> = [];
    (window as { layerlingFramePlates?: (from: number, to: number) => boolean }).layerlingFramePlates = (from, to) => {
      framed.push([from, to]);
      return true;
    };
    const { hook } = mount();
    act(() => hook.current!.select(2));
    act(() => vi.runAllTimers());
    framed.length = 0;
    act(() => hook.current!.remove(2));
    act(() => vi.runAllTimers());
    expect(hook.current!.active).toBe(1);
    expect(framed).toEqual([[1, 1]]);
    act(() => hook.current!.remove(1));
    act(() => vi.runAllTimers());
    expect(hook.current!.active).toBe(0);
    expect(framed).toEqual([[1, 1], [0, 0]]);
  });

  it("a double click that centred the view on another plate makes it the active one, without moving the view again", () => {
    vi.useFakeTimers();
    const framed: Array<[number, number]> = [];
    (window as { layerlingFramePlates?: (from: number, to: number) => boolean }).layerlingFramePlates = (from, to) => {
      framed.push([from, to]);
      return true;
    };
    const { hook } = mount();
    act(() => hook.current!.follow(2));
    act(() => vi.runAllTimers());
    expect(hook.current!.active).toBe(2);
    act(() => hook.current!.follow(7));
    expect(hook.current!.active).toBe(2);
    expect(framed).toEqual([]);
  });

  it("removing another plate keeps the active one and moves the view only when that plate moved", () => {
    const framed = watchFrames();
    const { hook } = mount();
    act(() => hook.current!.remove(2));
    act(() => vi.runAllTimers());
    expect(hook.current!.active).toBe(0);
    expect(framed).toEqual([]);
    const second = mount();
    act(() => second.hook.current!.select(2));
    act(() => vi.runAllTimers());
    framed.length = 0;
    act(() => second.hook.current!.remove(0));
    act(() => vi.runAllTimers());
    expect(second.hook.current!.active).toBe(1);
    expect(framed).toEqual([[1, 1]]);
  });

  it("Undo or Redo that takes the active plate away takes the view along; another design with fewer plates does not", () => {
    const framed = watchFrames();
    const history = { current: false };
    const { hook, setPlates } = mount(history);
    act(() => hook.current!.select(2));
    act(() => vi.runAllTimers());
    framed.length = 0;
    history.current = true;
    act(() => setPlates(["A", "B"]));
    act(() => vi.runAllTimers());
    expect(hook.current!.active).toBe(1);
    expect(framed).toEqual([[1, 1]]);
    expect(history.current).toBe(false);
    framed.length = 0;
    act(() => setPlates(["A"]));
    act(() => vi.runAllTimers());
    expect(hook.current!.active).toBe(0);
    expect(framed).toEqual([]);
  });
});
