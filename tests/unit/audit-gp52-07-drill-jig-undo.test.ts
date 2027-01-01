import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { sameBodies } from "@/lib/editorHistory";

const editorSource = () => readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, start: string, end: string) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Missing slice ${start} .. ${end}`);
  return source.slice(from, to);
}

function transpile(code: string) {
  return ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
}

type FakeShape = { id: string; hidden?: boolean; width: number };

function buildApplyDrillJig(mutateDuringBuild?: (state: { shapesRef: { current: FakeShape[] }; historyJumpRef: { current: number } }) => void) {
  const src = editorSource();
  const body = sliceBetween(src, "const applyDrillJig = useCallback(", "/**\n   * The two pieces of a fit");
  const js = transpile(`${body}\nreturn applyDrillJig;`);

  const target: FakeShape = { id: "box-1", width: 40 };
  const shapesRef = { current: [target] };
  const historyJumpRef = { current: 1 };
  const threadInsertRunRef = { current: 1 };
  const notices: string[] = [];
  const commits: unknown[] = [];
  let closed = false;
  let toolState: unknown = {
    kind: "jig",
    sourceId: "box-1",
    face: { normal: [0, 1, 0] },
    busy: false,
    geometryFingerprint: "box-1:40",
  };

  const applyDrillJig = new Function(
    "useCallback", "threadInsertTool", "drillJigPlaces", "shapesRef", "projectShapesFingerprint",
    "setNotice", "t", "historyJumpRef", "setThreadInsertTool", "threadInsertRunRef",
    "placeDrillJig", "drillJig", "drillJigFrom", "spotState", "closeThreadInsert", "sameBodies",
    js,
  )(
    (cb: unknown) => cb,
    toolState,
    [{ u: 0, v: 0 }],
    shapesRef,
    (list: FakeShape[]) => list.map((s) => `${s.id}:${s.width}`).join("|"),
    (msg: string) => notices.push(msg),
    (key: string) => key,
    historyJumpRef,
    (next: unknown) => { toolState = typeof next === "function" ? (next as (c: unknown) => unknown)(toolState) : next; },
    threadInsertRunRef,
    async (_face: unknown, _places: unknown, _settings: unknown, _middle: unknown, dropped?: () => boolean) => {
      mutateDuringBuild?.({ shapesRef, historyJumpRef });
      if (dropped?.()) return { error: "drillJig.status.failed" };
      commits.push({ id: "drill-jig-1" });
      return { shape: { id: "drill-jig-1" }, plan: {} };
    },
    {},
    "spots",
    { middle: undefined },
    () => { closed = true; threadInsertRunRef.current += 1; toolState = null; },
    sameBodies,
  ) as () => Promise<void>;

  return { applyDrillJig, commits, notices, isClosed: () => closed };
}

describe("Audit gp52-07: applyDrillJig guards against undo or target changes while calculating", () => {
  it("drops the commit and notifies when Undo runs while the drilling jig is building", async () => {
    const run = buildApplyDrillJig(({ historyJumpRef }) => {
      historyJumpRef.current += 1;
    });
    await run.applyDrillJig();
    expect(run.commits).toHaveLength(0);
    expect(run.isClosed()).toBe(true);
    expect(run.notices).toContain("threadInsert.status.changedWhile");
  });

  it("drops the commit and notifies when the target body is modified or hidden while building", async () => {
    const modified = buildApplyDrillJig(({ shapesRef }) => {
      shapesRef.current = [{ id: "box-1", width: 80 }];
    });
    await modified.applyDrillJig();
    expect(modified.commits).toHaveLength(0);
    expect(modified.isClosed()).toBe(true);
    expect(modified.notices).toContain("threadInsert.status.changedWhile");

    const hidden = buildApplyDrillJig(({ shapesRef }) => {
      shapesRef.current = [{ id: "box-1", width: 40, hidden: true }];
    });
    await hidden.applyDrillJig();
    expect(hidden.commits).toHaveLength(0);
    expect(hidden.isClosed()).toBe(true);
    expect(hidden.notices).toContain("threadInsert.status.changedWhile");
  });

  it("commits normally and closes the tool when neither history nor target changed", async () => {
    const normal = buildApplyDrillJig();
    await normal.applyDrillJig();
    expect(normal.commits).toHaveLength(1);
    expect(normal.isClosed()).toBe(true);
    expect(normal.notices).toEqual([]);
  });
});
