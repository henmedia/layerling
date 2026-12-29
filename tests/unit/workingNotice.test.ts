// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useEditorNotice } from "@/components/workplane/useEditorNotice";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A message about work that goes on right now stays up and says so with a turning circle (Discussion #3033). */
afterEach(() => vi.useRealTimers());

describe("the message about work going on", () => {
  it("stays until it is replaced, and only it counts as working", () => {
    vi.useFakeTimers();
    let now!: ReturnType<typeof useEditorNotice>;
    const root = createRoot(document.createElement("div"));
    act(() => root.render(createElement(() => {
      now = useEditorNotice();
      return null;
    })));
    act(() => now.setNotice("Computing ...", "working"));
    act(() => vi.advanceTimersByTime(600_000));
    expect(now).toMatchObject({ notice: "Computing ...", noticeWorking: true, noticeOrdinary: false });
    // The pointer that rested on it and left does not take it away either.
    act(() => now.releaseNotice());
    act(() => vi.advanceTimersByTime(600_000));
    expect(now.notice).toBe("Computing ...");
    act(() => now.setNotice("Done"));
    expect(now).toMatchObject({ notice: "Done", noticeWorking: false, noticeOrdinary: true });
    act(() => vi.advanceTimersByTime(600_000));
    expect(now.notice).toBe("");
    act(() => root.unmount());
  });

  it("is what a surface texture shows while it is made, with a circle in the status line", () => {
    const editor = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const make = editor.slice(editor.indexOf("const makeSurfaceTexture = useCallback("), editor.indexOf("const textureSelectedSurface = useCallback("));
    expect(make).toContain('setNotice(working, "working")');
    // Every way out after it gives a message, a body, or takes the message away.
    const after = make.split('"working")')[1];
    expect(after.match(/return null;/g)).toBeNull();
    expect(after.match(/return finish\(null\);/g)).toHaveLength(1);
    expect(after).toMatch(/noticeRef\.current === working\) dismissNotice\(\);\s+return finish\(null\);/);
    expect(editor).toMatch(/noticeWorking \? <LoaderCircle className="edge-modifier-spinner/);
  });
});
