import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Audit gp35-64: queued `setGroupHoleDiameters` builds must stop when the group is undone,
 * deleted, edited, switched to another design (even with matching ids), blocked by History View
 * or Sketch, or unmounted — while two quick changes still both run if only another body moves.
 */
type FakeShape = { id: string; x?: number; groupedShapes?: Array<{ id: string; diameter: number }>; locked?: boolean };

function harness(rebuild: (group: FakeShape, change: { all?: number }) => Promise<{ group: FakeShape | null; failure: string }>) {
  const source = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
  const start = source.indexOf("const holeDiameterRunRef = useRef");
  const end = source.indexOf("}, [commitShapes, flushPendingInteractionHistory, rebuildGroupFromParts, waitForInteractionEnd]);", start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const snippet = `${source.slice(start, end)}}, [commitShapes, flushPendingInteractionHistory, rebuildGroupFromParts, waitForInteractionEnd]);\nreturn setGroupHoleDiameters;`;
  const code = ts.transpileModule(snippet, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

  const shapesRef = { current: [] as FakeShape[] };
  const projectInfoRef = { current: { projectId: "proj-1" as string | null } };
  const historyJumpRef = { current: 0 };
  const historyViewStateRef = { current: null as unknown };
  const sketchActiveRef = { current: false };
  const geometryAbortRef = { current: new AbortController() };
  const commitRefusalRef = { current: null as string | null };
  const notices: string[] = [];
  const commits: FakeShape[][] = [];

  const setGroupHoleDiameters = new Function(
    "useRef", "useCallback", "shapesRef", "selectedIdsRef", "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef", "editorClosedRef",
    "waitForInteractionEnd", "flushPendingInteractionHistory",
    "commitRefusalRef", "setNotice", "t", "bodyLocked", "groupHeld", "bodyLockRefusalMessage",
    "projectShapesFingerprint", "withHoleDiameters", "rebuildGroupFromParts", "commitShapes",
    code,
  )(
    (current: unknown) => ({ current }),
    (callback: unknown) => callback,
    shapesRef,
    { current: ["grp-1"] },
    projectInfoRef,
    historyJumpRef,
    historyViewStateRef,
    sketchActiveRef,
    geometryAbortRef,
    { current: false },
    async () => undefined,
    () => undefined,
    commitRefusalRef,
    (msg: string) => notices.push(msg),
    (key: string) => key,
    (shape: FakeShape) => Boolean(shape.locked),
    () => false,
    () => "locked",
    (shapes: FakeShape[]) => JSON.stringify(shapes),
    async (group: FakeShape, change: { all?: number }, rebuildCb: (original: FakeShape, parts: unknown[]) => Promise<FakeShape | null>) => {
      const nextParts = (group.groupedShapes ?? []).map((p) => ({ ...p, diameter: change.all ?? p.diameter }));
      return rebuildCb({ ...group, groupedShapes: nextParts }, nextParts);
    },
    (original: FakeShape) => rebuild(original, { all: original.groupedShapes?.[0]?.diameter }),
    (next: FakeShape[]) => {
      shapesRef.current = next;
      commits.push(next);
      return true;
    },
  ) as (groupId: string, change: { all?: number }) => Promise<void>;

  return { setGroupHoleDiameters, shapesRef, projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef, geometryAbortRef, notices, commits };
}

const makeGroup = (diameter = 4, over: Partial<FakeShape> = {}): FakeShape => ({
  id: "grp-1",
  groupedShapes: [{ id: "h1", diameter }],
  ...over,
});

describe("audit gp35-64: queued setGroupHoleDiameters stops on Undo, Delete, project switch, or unmount", () => {
  it("drops a queued hole-diameter change after Undo instead of committing onto the undone design", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (group) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group, failure: "" };
    });
    env.shapesRef.current = [makeGroup(4)];

    const first = env.setGroupHoleDiameters("grp-1", { all: 6 });
    const second = env.setGroupHoleDiameters("grp-1", { all: 8 });
    await firstEntered;
    // Undo restores the group to diameter 3 while change 1 is in flight.
    env.historyJumpRef.current += 1;
    env.shapesRef.current = [makeGroup(3)];
    releaseFirst();

    await Promise.all([first, second]);
    expect(calls).toBe(1);
    expect(env.commits).toHaveLength(0);
    expect(env.shapesRef.current[0].groupedShapes?.[0].diameter).toBe(3);
    expect(env.notices).toContain("status.groupChanged");
  });

  it("drops a queued hole-diameter change after switching to a copy design with the same group id", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (group) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group, failure: "" };
    });
    env.shapesRef.current = [makeGroup(4)];

    const first = env.setGroupHoleDiameters("grp-1", { all: 6 });
    const second = env.setGroupHoleDiameters("grp-1", { all: 8 });
    await firstEntered;
    env.projectInfoRef.current = { projectId: "proj-copy" };
    env.historyJumpRef.current += 1;
    releaseFirst();

    await Promise.all([first, second]);
    expect(calls).toBe(1);
    expect(env.commits).toHaveLength(0);
    expect(env.shapesRef.current[0].groupedShapes?.[0].diameter).toBe(4);
    expect(env.notices).toEqual([]);
  });

  it("builds two queued hole-diameter changes when ANOTHER body moves, and drops on Undo of that other body or unmount", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (group) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group, failure: "" };
    });
    env.shapesRef.current = [makeGroup(4), { id: "box-2", x: 10 }];

    const first = env.setGroupHoleDiameters("grp-1", { all: 6 });
    const second = env.setGroupHoleDiameters("grp-1", { all: 8 });
    await firstEntered;
    env.shapesRef.current = [env.shapesRef.current[0], { id: "box-2", x: 75 }];
    releaseFirst();

    await Promise.all([first, second]);
    expect(calls).toBe(2);
    expect(env.commits).toHaveLength(2);
    expect(env.shapesRef.current[0].groupedShapes?.[0].diameter).toBe(8);
    expect(env.shapesRef.current[1]).toMatchObject({ id: "box-2", x: 75 });

    // Unmount stops queued runs silently.
    let enteredU!: () => void;
    const uEntered = new Promise<void>((resolve) => { enteredU = resolve; });
    let releaseU!: () => void;
    const uReady = new Promise<void>((resolve) => { releaseU = resolve; });
    let abortCalls = 0;
    const env2 = harness(async (group) => {
      abortCalls += 1;
      if (abortCalls === 1) {
        enteredU();
        await uReady;
      }
      return { group, failure: "" };
    });
    env2.shapesRef.current = [makeGroup(4)];
    const a = env2.setGroupHoleDiameters("grp-1", { all: 6 });
    const b = env2.setGroupHoleDiameters("grp-1", { all: 9 });
    await uEntered;
    env2.geometryAbortRef.current.abort();
    releaseU();
    await Promise.all([a, b]);
    expect(abortCalls).toBe(1);
    expect(env2.commits).toHaveLength(0);
    expect(env2.notices).toEqual([]);
  });

  it("drops with History View message when History View opens and lets a fresh edit after Undo succeed", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (group) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group, failure: "" };
    });
    env.shapesRef.current = [makeGroup(4)];

    const first = env.setGroupHoleDiameters("grp-1", { all: 6 });
    const stale = env.setGroupHoleDiameters("grp-1", { all: 8 });
    await firstEntered;
    env.historyJumpRef.current += 1;
    env.shapesRef.current = [makeGroup(3)];
    const fresh = env.setGroupHoleDiameters("grp-1", { all: 9 });
    releaseFirst();

    await Promise.all([first, stale, fresh]);
    expect(calls).toBe(2);
    expect(env.commits).toHaveLength(1);
    expect(env.shapesRef.current[0].groupedShapes?.[0].diameter).toBe(9);

    // Opening History View during a build drops running + queued changes with status.historyViewBlocksEdits.
    let enteredH!: () => void;
    const hEntered = new Promise<void>((resolve) => { enteredH = resolve; });
    let releaseH!: () => void;
    const hReady = new Promise<void>((resolve) => { releaseH = resolve; });
    let hCalls = 0;
    const envH = harness(async (group) => {
      hCalls += 1;
      if (hCalls === 1) {
        enteredH();
        await hReady;
      }
      return { group, failure: "" };
    });
    envH.shapesRef.current = [makeGroup(4)];
    const h1 = envH.setGroupHoleDiameters("grp-1", { all: 6 });
    const h2 = envH.setGroupHoleDiameters("grp-1", { all: 8 });
    await hEntered;
    envH.historyViewStateRef.current = { index: 0 };
    releaseH();
    await Promise.all([h1, h2]);
    expect(hCalls).toBe(1);
    expect(envH.commits).toHaveLength(0);
    expect(envH.notices).toContain("status.historyViewBlocksEdits");
  });
});
