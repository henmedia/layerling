import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp5-06: editor core", () => {
  it("aborts splitAbortRef on every path that cancels or closes an active split session", () => {
    const lines = editorSource.split(/\r?\n/);
    const unguarded: number[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      if (!lines[i].includes("splitRunRef.current += 1;") || !lines[i + 1]?.includes("setSplitSession(null);")) continue;
      // If setSplitSession(null) immediately follows splitRunRef.current += 1, splitAbortRef.current?.abort() was skipped.
      unguarded.push(i + 1);
    }
    expect(unguarded).toEqual([]);
  });

  it("guards background async commits against historyView and non-tip history index after await", () => {
    const honeycombStart = editorSource.indexOf("const honeycombConvertedRef = useRef");
    expect(honeycombStart).toBeGreaterThan(-1);
    const honeycombBlock = editorSource.slice(honeycombStart, editorSource.indexOf("const threadRecutRef = useRef", honeycombStart));
    expect(honeycombBlock).toContain("|| historyViewStateRef.current");
    expect(honeycombBlock).toContain("|| historyIndexRef.current !== historyRef.current.length - 1");

    const threadStart = editorSource.indexOf("const threadRecutRef = useRef");
    expect(threadStart).toBeGreaterThan(-1);
    const threadBlock = editorSource.slice(threadStart, editorSource.indexOf("const centerSelectionOnWorkplane = useCallback(", threadStart));
    expect(threadBlock).toContain("|| historyViewStateRef.current");
    expect(threadBlock).toContain("|| historyIndexRef.current !== historyRef.current.length - 1");

    const keepStart = editorSource.indexOf("const rebuildKeepingParts = useCallback(");
    expect(keepStart).toBeGreaterThan(-1);
    const keepBlock = editorSource.slice(keepStart, editorSource.indexOf("const setHullKeepHoles = useCallback(", keepStart));
    expect(keepBlock).toContain("|| historyViewStateRef.current");
    expect(keepBlock).toContain("|| historyIndexRef.current !== historyRef.current.length - 1");

    const labelStart = editorSource.indexOf("const followGridfinityLabels = useCallback(");
    expect(labelStart).toBeGreaterThan(-1);
    const labelBlock = editorSource.slice(labelStart, editorSource.indexOf("const keptPartsSeenRef = useRef", labelStart));
    expect(labelBlock).toContain("|| historyViewStateRef.current");
    expect(labelBlock).toContain("|| historyIndexRef.current !== historyRef.current.length - 1");
  });
});
