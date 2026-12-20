// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePickOnlyPointer } from "@/components/workplane/viewportPicking";
import { markSyntheticCameraDragRelease } from "@/lib/rightClick";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function mountHook(onPick: (id: string | null, toggle: boolean) => void) {
  let latest: ReturnType<typeof usePickOnlyPointer> | null = null;
  function Probe() {
    latest = usePickOnlyPointer({ ids: [], onPick }, () => "shape-1");
    return null;
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(Probe));
  });
  return () => latest!;
}

const ptr = (clientX: number, clientY: number, overrides: Record<string, unknown> = {}) =>
  ({
    pointerId: 1,
    button: 0,
    isPrimary: true,
    pointerType: "mouse",
    clientX,
    clientY,
    shiftKey: false,
    nativeEvent: new Event("pointer"),
    ...overrides,
  }) as unknown as Parameters<ReturnType<typeof usePickOnlyPointer>["onPointerDown"]>[0];

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = null;
  host?.remove();
  host = null;
});

describe("audit-gp19-05: usePickOnlyPointer drag distance", () => {
  it("does not pick after dragging away and returning to the starting pixel", () => {
    const onPick = vi.fn();
    const get = mountHook(onPick);
    const handlers = get() as ReturnType<typeof usePickOnlyPointer> & {
      onPointerMove?: (event: ReturnType<typeof ptr>) => void;
    };
    handlers.onPointerDown(ptr(100, 100));
    handlers.onPointerMove?.(ptr(220, 140));
    handlers.onPointerMove?.(ptr(100, 100));
    handlers.onPointerUp(ptr(100, 100));
    expect(onPick).not.toHaveBeenCalled();
  });

  it("does not pick when coalesced pointermove samples travelled past the threshold", () => {
    const onPick = vi.fn();
    const get = mountHook(onPick);
    const handlers = get() as ReturnType<typeof usePickOnlyPointer> & {
      onPointerMove?: (event: ReturnType<typeof ptr>) => void;
    };
    const native = Object.assign(new Event("pointermove"), {
      getCoalescedEvents: () => [{ clientX: 160, clientY: 100 }, { clientX: 100, clientY: 100 }],
    });
    handlers.onPointerDown(ptr(100, 100));
    handlers.onPointerMove?.(ptr(100, 100, { nativeEvent: native }));
    handlers.onPointerUp(ptr(100, 100));
    expect(onPick).not.toHaveBeenCalled();
  });

  it("still picks on a plain click and Shift+click within the jitter threshold", () => {
    const onPick = vi.fn();
    const get = mountHook(onPick);
    const handlers = get() as ReturnType<typeof usePickOnlyPointer> & {
      onPointerMove?: (event: ReturnType<typeof ptr>) => void;
    };
    handlers.onPointerDown(ptr(100, 100));
    handlers.onPointerMove?.(ptr(102, 101));
    handlers.onPointerUp(ptr(101, 101));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenLastCalledWith("shape-1", false);

    handlers.onPointerDown(ptr(100, 100, { shiftKey: true }));
    handlers.onPointerUp(ptr(102, 102, { shiftKey: true }));
    expect(onPick).toHaveBeenCalledTimes(2);
    expect(onPick).toHaveBeenLastCalledWith("shape-1", true);
  });

  it("still ignores synthetic camera drag releases", () => {
    const onPick = vi.fn();
    const get = mountHook(onPick);
    const handlers = get();
    handlers.onPointerDown(ptr(100, 100));
    handlers.onPointerUp(ptr(100, 100, { nativeEvent: markSyntheticCameraDragRelease(new Event("pointerup")) }));
    expect(onPick).not.toHaveBeenCalled();
  });
});
