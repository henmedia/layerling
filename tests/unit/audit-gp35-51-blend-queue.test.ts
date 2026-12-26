import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Queued `setBlend` builds must not run or commit after Undo, Delete, project switch, or editor unmount,
 * while an in-place build failure still lets the next queued change run and a fresh edit after Undo/switch succeeds.
 */
const source = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

type FakeShape = { id: string; groupOperation?: string; groupedShapes?: unknown[]; blendRadius?: number; blendDetail?: string; locked?: boolean; hidden?: boolean };

function harness(rebuild: (asked: FakeShape) => Promise<{ group: FakeShape | null; failure: string }>) {
  const start = source.indexOf("const setBlendNow = useCallback");
  const end = source.indexOf("}, [setBlendNow]);", start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const snippet = `${source.slice(start, end)}}, [setBlendNow]);\nreturn setBlend;`;
  const code = ts.transpileModule(snippet, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

  const shapesRef = { current: [] as FakeShape[] };
  const projectInfoRef = { current: { projectId: "proj-1" as string | null } };
  const historyJumpRef = { current: 0 };
  const historyViewStateRef = { current: null as unknown };
  const sketchActiveRef = { current: false };
  const geometryAbortRef = { current: new AbortController() };
  const workspaceSettingsRef = { current: {} };
  const commitRefusalRef = { current: null as string | null };
  const notices: string[] = [];
  const commits: FakeShape[][] = [];

  const setBlend = new Function(
    "useRef", "useCallback", "shapesRef", "selectedIdsRef", "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef", "editorClosedRef",
    "waitForInteractionEnd", "flushPendingInteractionHistory",
    "workspaceSettingsRef", "commitRefusalRef", "setNotice", "t", "bodyLocked",
    "bodyLockRefusalMessage", "canonicalizeShape", "blendStretch", "drawnBlendRadius", "projectShapesFingerprint",
    "rebuildGroupFromParts", "restoreGroupedChildren", "commitShapes", "statusLength",
    code,
  )(
    (current: unknown) => ({ current }),
    (callback: unknown) => callback,
    shapesRef,
    { current: ["blend-1"] },
    projectInfoRef,
    historyJumpRef,
    historyViewStateRef,
    sketchActiveRef,
    geometryAbortRef,
    { current: false },
    async () => undefined,
    () => undefined,
    workspaceSettingsRef,
    commitRefusalRef,
    (msg: string) => notices.push(msg),
    (key: string) => key,
    (shape: FakeShape) => Boolean(shape.locked),
    () => "locked",
    (shape: FakeShape) => ({ ...shape }),
    () => 1,
    (shape: FakeShape) => shape.blendRadius,
    (shapes: FakeShape[]) => JSON.stringify(shapes),
    (asked: FakeShape) => rebuild(asked),
    (shape: FakeShape) => shape.groupedShapes ?? [],
    (next: FakeShape[]) => {
      shapesRef.current = next;
      commits.push(next);
      return true;
    },
    (n: number) => `${n} mm`,
  ) as (id: string, options: { radius?: number; detail?: string }) => Promise<{ ok: boolean; message?: string; blend?: FakeShape }>;

  return { setBlend, shapesRef, projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef, geometryAbortRef, notices, commits };
}

const makeBlend = (over: Partial<FakeShape> = {}): FakeShape => ({
  id: "blend-1", groupOperation: "blend", groupedShapes: [{ id: "a" }, { id: "b" }], blendRadius: 4, blendDetail: "medium", ...over,
});

describe("audit gp35-51: queued setBlend cancels pending runs on scene or project change", () => {
  it("skips a queued build after Undo instead of committing onto the undone scene", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (asked) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [makeBlend({ blendRadius: 4, blendDetail: "medium" })];

    const first = env.setBlend("blend-1", { radius: 6 });
    const second = env.setBlend("blend-1", { detail: "fine" });
    await firstEntered;
    // Undo happens while build 1 is in flight.
    env.shapesRef.current = [makeBlend({ blendRadius: 3, blendDetail: "medium" })];
    releaseFirst();

    const [r1, r2] = await Promise.all([first, second]);
    expect(r1.ok).toBe(false);
    expect(r2.ok).toBe(false);
    expect(calls).toBe(1);
    expect(env.commits).toHaveLength(0);
    expect(env.shapesRef.current[0]).toMatchObject({ blendRadius: 3, blendDetail: "medium" });
  });

  it("skips a queued build after Delete without emitting status.blendNeedsShapes", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    const env = harness(async (asked) => {
      enteredFirst();
      await firstReady;
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [makeBlend()];

    const first = env.setBlend("blend-1", { radius: 6 });
    const second = env.setBlend("blend-1", { detail: "fine" });
    await firstEntered;
    env.shapesRef.current = [];
    releaseFirst();

    const [r1, r2] = await Promise.all([first, second]);
    expect(r1.ok).toBe(false);
    expect(r2.ok).toBe(false);
    expect(env.notices).not.toContain("status.blendNeedsShapes");
    expect(env.commits).toHaveLength(0);
  });

  it("skips a queued build after switching to another project even with the same shape id and state", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (asked) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [makeBlend()];

    const first = env.setBlend("blend-1", { radius: 6 });
    const second = env.setBlend("blend-1", { detail: "fine" });
    await firstEntered;
    // Switch to a copy project with identical shapes while build 1 is in flight.
    env.projectInfoRef.current = { projectId: "proj-2" };
    releaseFirst();

    const [r1, r2] = await Promise.all([first, second]);
    expect(r1.ok).toBe(false);
    expect(r2.ok).toBe(false);
    expect(calls).toBe(1);
    expect(env.commits).toHaveLength(0);
    expect(env.shapesRef.current[0]).toMatchObject({ blendRadius: 4, blendDetail: "medium" });
  });

  it("still runs queued builds in turn on normal commits and after an in-place build failure", async () => {
    let calls = 0;
    const env = harness(async (asked) => {
      calls += 1;
      await new Promise((done) => setTimeout(done, 5));
      if (calls === 2) return { group: null, failure: "status.blendFailed" };
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [makeBlend()];

    const results = await Promise.all([
      env.setBlend("blend-1", { radius: 6 }),
      env.setBlend("blend-1", { radius: 8 }),
      env.setBlend("blend-1", { detail: "fine" }),
    ]);
    expect(results.map((r) => r.ok)).toEqual([true, false, true]);
    expect(env.shapesRef.current[0]).toMatchObject({ blendRadius: 6, blendDetail: "fine" });
  });

  it("skips a queued build after abort and lets a new edit after Undo succeed", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = harness(async (asked) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [makeBlend({ blendRadius: 4 })];

    const first = env.setBlend("blend-1", { radius: 6 });
    const stale = env.setBlend("blend-1", { detail: "fine" });
    await firstEntered;
    // User hits Undo and then starts a fresh blend change before build 1 finishes.
    env.shapesRef.current = [makeBlend({ blendRadius: 3 })];
    const fresh = env.setBlend("blend-1", { radius: 9 });
    releaseFirst();

    const [r1, r2, r3] = await Promise.all([first, stale, fresh]);
    expect([r1.ok, r2.ok, r3.ok]).toEqual([false, false, true]);
    expect(env.shapesRef.current[0]).toMatchObject({ blendRadius: 9, blendDetail: "medium" });

    // Editor unmount (abort signal) stops queued builds too.
    let enteredA!: () => void;
    const aEntered = new Promise<void>((resolve) => { enteredA = resolve; });
    let releaseA!: () => void;
    const readyA = new Promise<void>((resolve) => { releaseA = resolve; });
    let abortCalls = 0;
    const env2 = harness(async (asked) => {
      abortCalls += 1;
      if (abortCalls === 1) {
        enteredA();
        await readyA;
      }
      return { group: { ...asked }, failure: "" };
    });
    env2.shapesRef.current = [makeBlend()];
    const a = env2.setBlend("blend-1", { radius: 6 });
    const b = env2.setBlend("blend-1", { detail: "fine" });
    await aEntered;
    env2.geometryAbortRef.current.abort();
    releaseA();
    await Promise.all([a, b]);
    expect(abortCalls).toBe(1);
    expect(env2.commits).toHaveLength(0);
  });
});
