// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useEditorNotice } from "@/components/workplane/useEditorNotice";
import {
  localStorageOrNull,
  openSecondViewWindow,
  useSecondViewSupported,
  viewPageReady,
} from "@/components/workplane/secondViewWindowSupport";
import { useSelectionSets } from "@/components/workplane/useSelectionSets";
import { MAX_SELECTION_SETS, readSelectionSets, writeSelectionSets } from "@/lib/selectionSets";
import { NOTICE_AFTER_HOVER_MS } from "@/lib/noticeTiming";
import { t, tPlural } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("audit gp23-06: useEditorNotice", () => {
  it("keeps a stay notice visible after mouse enter and leave while still dismissing timed notices", async () => {
    vi.useFakeTimers();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let api!: ReturnType<typeof useEditorNotice>;

    function Probe() {
      api = useEditorNotice();
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe));
    });

    // Normal timed notice: hovering pauses dismissal, leaving dismisses after NOTICE_AFTER_HOVER_MS.
    const action = { label: "Fix", run: vi.fn() };
    await act(async () => {
      api.setNotice("Saved", false, null);
    });
    expect(api.notice).toBe("Saved");
    expect(api.noticeOrdinary).toBe(true);

    await act(async () => {
      api.holdNotice();
      vi.advanceTimersByTime(60_000);
    });
    expect(api.notice).toBe("Saved");

    await act(async () => {
      api.releaseNotice();
      vi.advanceTimersByTime(NOTICE_AFTER_HOVER_MS);
    });
    expect(api.notice).toBe("");

    // Stay notice: must NOT auto-dismiss after mouse enter + leave!
    await act(async () => {
      api.setNotice("Large mesh warning", "stay", action);
    });
    expect(api.notice).toBe("Large mesh warning");
    expect(api.noticeAction).toBe(action);
    expect(api.noticeOrdinary).toBe(false);

    await act(async () => {
      api.holdNotice();
      api.releaseNotice();
      vi.advanceTimersByTime(NOTICE_AFTER_HOVER_MS * 10);
    });
    expect(api.notice).toBe("Large mesh warning");
    expect(api.noticeAction).toBe(action);

    // Explicit dismiss clears the stay notice and action.
    await act(async () => {
      api.dismissNotice();
    });
    expect(api.notice).toBe("");
    expect(api.noticeAction).toBeNull();
    expect(api.reportNoticesRef.current.length).toBeGreaterThanOrEqual(2);

    await act(async () => {
      root.unmount();
    });
  });

  it("clears pending timer on unmount without throwing", async () => {
    vi.useFakeTimers();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let api!: ReturnType<typeof useEditorNotice>;

    function Probe() {
      api = useEditorNotice();
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe));
    });
    await act(async () => {
      api.setNotice("Temporary");
    });
    await act(async () => {
      root.unmount();
    });
    expect(() => vi.advanceTimersByTime(30_000)).not.toThrow();
  });
});

describe("audit gp23-06: secondViewWindowSupport", () => {
  it("returns null from localStorageOrNull when window.localStorage getter throws", () => {
    expect(localStorageOrNull()).toBe(window.localStorage);
    const original = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    try {
      expect(localStorageOrNull()).toBeNull();
    } finally {
      if (original) Object.defineProperty(window, "localStorage", original);
    }
  });

  it("handles window.open throwing, cross-origin popup fallback, and already-on-view popup", () => {
    // 1. Throwing window.open (e.g. sandboxed iframe) returns null instead of crashing.
    vi.spyOn(window, "open").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(openSecondViewWindow()).toBeNull();

    // 2. Fresh popup navigates via location.replace("/view.html").
    const replace = vi.fn();
    const blankPopup = { location: { pathname: "blank", replace } } as unknown as Window;
    vi.spyOn(window, "open").mockReturnValue(blankPopup);
    expect(openSecondViewWindow()).toBe(blankPopup);
    expect(replace).toHaveBeenCalledWith("/view.html");

    // 3. Existing popup already at /view.html is kept without reloading.
    replace.mockClear();
    const readyPopup = { location: { pathname: "/view.html", replace } } as unknown as Window;
    vi.spyOn(window, "open").mockReturnValue(readyPopup);
    expect(openSecondViewWindow()).toBe(readyPopup);
    expect(replace).not.toHaveBeenCalled();

    // 4. Cross-origin popup whose location.pathname throws falls back to window.open("/view.html", name)
    // and returns that call's result (e.g. null if blocked).
    const crossOriginPopup = {
      get location() {
        throw new Error("Blocked a frame with origin");
      },
    } as unknown as Window;
    const openSpy = vi.spyOn(window, "open")
      .mockReturnValueOnce(crossOriginPopup)
      .mockReturnValueOnce(null);
    expect(openSecondViewWindow()).toBeNull();
    expect(openSpy).toHaveBeenLastCalledWith("/view.html", "layerling-second-view");
  });

  it("viewPageReady checks pathname, readyState, closed flag, and cross-origin exceptions", () => {
    expect(viewPageReady({ closed: false, location: { pathname: "/view.html" }, document: { readyState: "complete" } } as unknown as Window)).toBe(true);
    expect(viewPageReady({ closed: false, location: { pathname: "/view.html" }, document: { readyState: "loading" } } as unknown as Window)).toBe(false);
    expect(viewPageReady({ closed: false, location: { pathname: "/other" }, document: { readyState: "complete" } } as unknown as Window)).toBe(false);
    expect(viewPageReady({ closed: true, location: { pathname: "/view.html" }, document: { readyState: "complete" } } as unknown as Window)).toBe(false);
    expect(viewPageReady({
      get location() {
        throw new Error("cross-origin");
      },
    } as unknown as Window)).toBe(false);
  });

  it("useSecondViewSupported falls back to legacy MediaQueryList addListener/removeListener without throwing", async () => {
    const addListener = vi.fn();
    const removeListener = vi.fn();
    const legacyMedia = { matches: false, addListener, removeListener };
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue(legacyMedia),
    });

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let supported = false;

    function Probe() {
      supported = useSecondViewSupported();
      return null;
    }

    try {
      await act(async () => {
        root.render(createElement(Probe));
      });
      expect(supported).toBe(true);
      expect(addListener).toHaveBeenCalledTimes(1);

      // Simulate media query flipping to coarse pointer (touch).
      const listener = addListener.mock.calls[0][0] as () => void;
      legacyMedia.matches = true;
      await act(async () => {
        listener();
      });
      expect(supported).toBe(false);

      await act(async () => {
        root.unmount();
      });
      expect(removeListener).toHaveBeenCalledWith(listener);
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});

describe("audit gp23-06: useSelectionSets", () => {
  it("rejects empty/invalid ids and reports unique saved count on duplicates", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const notices: string[] = [];
    let selected: string[] = ["a", "b"];
    const shapes = [
      { id: "a", hidden: false },
      { id: "b", hidden: false },
      { id: "c", hidden: true },
    ];
    let api!: ReturnType<typeof useSelectionSets>;

    function Probe({ projectId }: { projectId: string | null }) {
      api = useSelectionSets({
        projectId,
        currentShapes: () => shapes,
        currentSelection: () => selected,
        select: (ids) => {
          selected = ids;
        },
        onNotice: (message) => notices.push(message),
      });
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe, { projectId: "proj-1" }));
    });

    // Empty / invalid ids must NOT report saved or return a set name.
    let savedName: string | null = "unexpected";
    await act(async () => {
      savedName = api.save("InvalidOnly", ["", "x".repeat(201)]);
    });
    expect(savedName).toBeNull();
    expect(readSelectionSets("proj-1")).toEqual([]);
    expect(notices).toEqual([]);

    // Duplicate ids must deduplicate before counting for tPlural.
    await act(async () => {
      savedName = api.save("SingleDup", ["a", "a"]);
    });
    expect(savedName).toBe("SingleDup");
    expect(readSelectionSets("proj-1")).toEqual([{ name: "SingleDup", ids: ["a"] }]);
    expect(notices.at(-1)).toBe(tPlural(1, "selectionSets.savedOne", "selectionSets.saved", { name: "SingleDup" }));

    // Picking a set ignores hidden shapes and supports add=true without duplicating.
    await act(async () => {
      api.save("WithHidden", ["b", "c"]);
    });
    selected = ["a"];
    let picked: string[] | null = null;
    await act(async () => {
      picked = api.pick("WithHidden", true);
    });
    expect(picked).toEqual(["a", "b"]);
    expect(selected).toEqual(["a", "b"]);

    // Rename and remove update state.
    await act(async () => {
      api.rename("SingleDup", "Renamed");
    });
    expect(api.sets.map((s) => s.name)).toContain("Renamed");
    let removed = false;
    await act(async () => {
      removed = api.remove("Renamed");
    });
    expect(removed).toBe(true);
    expect(api.remove("NoSuchSet")).toBe(false);

    // Cross-tab storage event refreshes sets.
    window.localStorage.setItem("layerling.selectionSets.proj-1", JSON.stringify([{ name: "FromTab", ids: ["a"] }]));
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.selectionSets.proj-1" }));
    });
    expect(api.sets).toEqual([{ name: "FromTab", ids: ["a"] }]);

    // Max sets limit triggers full notice.
    await act(async () => {
      writeSelectionSets(
        "proj-1",
        Array.from({ length: MAX_SELECTION_SETS }, (_, i) => ({ name: `Set ${i + 1}`, ids: ["a"] })),
      );
    });
    await act(async () => {
      savedName = api.save("Overflow", ["a"]);
    });
    expect(savedName).toBeNull();
    expect(notices.at(-1)).toBe(t("selectionSets.full", { count: MAX_SELECTION_SETS }));

    // Switching projects clears renaming state.
    await act(async () => {
      api.setRenaming("Set 1");
    });
    expect(api.renaming).toBe("Set 1");
    await act(async () => {
      root.render(createElement(Probe, { projectId: "proj-2" }));
    });
    expect(api.renaming).toBeNull();
    expect(api.sets).toEqual([]);

    await act(async () => {
      root.unmount();
    });
  });
});
