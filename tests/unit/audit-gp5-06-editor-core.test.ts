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
});
