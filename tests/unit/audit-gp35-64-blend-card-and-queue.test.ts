// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import ts from "typescript";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { BlendCard } from "@/components/workplane/ShapeInspector";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const editorSource = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

type FakeShape = { id: string; x?: number; groupOperation?: string; groupedShapes?: unknown[]; blendRadius?: number; blendDetail?: string; locked?: boolean; hidden?: boolean };

function blendHarness(rebuild: (asked: FakeShape) => Promise<{ group: FakeShape | null; failure: string }>) {
  const start = editorSource.indexOf("const setBlendNow = useCallback");
  const end = editorSource.indexOf("}, [setBlendNow]);", start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const code = ts.transpileModule(`${editorSource.slice(start, end)}}, [setBlendNow]);\nreturn setBlend;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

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

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const part = (id: string, x: number): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color: "#e64b3c", x, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20,
} as WorkplaneShape);

const blendShape = (over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...part("blend", 0), kind: "group", groupOperation: "blend", blendRadius: 4, width: 40, size: 40,
  groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [part("a", -10), part("b", 10)], ...over,
} as WorkplaneShape);

function renderBlendCard(shape: WorkplaneShape, onChange: (options: { radius?: number }) => Promise<unknown> | void) {
  if (!root) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => root!.render(createElement(BlendCard, { shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange })));
  return container!.querySelector<HTMLInputElement>("input[type=range]")!;
}

function setRangeValue(slider: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("audit gp35-64: setBlend ignores unrelated moves, respects Undo, and skips no-op reverts", () => {
  it("builds two queued blend changes when ANOTHER body moves meanwhile, preserving that body's move", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = blendHarness(async (asked) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [
      { id: "blend-1", groupOperation: "blend", groupedShapes: [{ id: "a" }, { id: "b" }], blendRadius: 4, blendDetail: "medium" },
      { id: "other-box", x: 10 },
    ];

    const first = env.setBlend("blend-1", { radius: 6 });
    const second = env.setBlend("blend-1", { detail: "fine" });
    await firstEntered;
    // Another unrelated body moves while the first blend change is being built.
    env.shapesRef.current = [env.shapesRef.current[0], { id: "other-box", x: 85 }];
    releaseFirst();

    const [r1, r2] = await Promise.all([first, second]);
    expect([r1.ok, r2.ok]).toEqual([true, true]);
    expect(calls).toBe(2);
    expect(env.commits).toHaveLength(2);
    expect(env.shapesRef.current[0]).toMatchObject({ id: "blend-1", blendRadius: 6, blendDetail: "fine" });
    expect(env.shapesRef.current[1]).toMatchObject({ id: "other-box", x: 85 });
  });

  it("drops both running and queued blend changes if Undo runs even when only another body changed", async () => {
    let enteredFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => { enteredFirst = resolve; });
    let releaseFirst!: () => void;
    const firstReady = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let calls = 0;
    const env = blendHarness(async (asked) => {
      calls += 1;
      if (calls === 1) {
        enteredFirst();
        await firstReady;
      }
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [
      { id: "blend-1", groupOperation: "blend", groupedShapes: [{ id: "a" }, { id: "b" }], blendRadius: 4, blendDetail: "medium" },
      { id: "other-box", x: 50 },
    ];

    const first = env.setBlend("blend-1", { radius: 6 });
    const second = env.setBlend("blend-1", { detail: "fine" });
    await firstEntered;
    // Undo takes other-box back to x=10 while blend-1 itself stayed identical.
    env.historyJumpRef.current += 1;
    env.shapesRef.current = [env.shapesRef.current[0], { id: "other-box", x: 10 }];
    releaseFirst();

    const [r1, r2] = await Promise.all([first, second]);
    expect([r1.ok, r2.ok]).toEqual([false, false]);
    expect(calls).toBe(1);
    expect(env.commits).toHaveLength(0);
    expect(env.notices).toContain("status.blendChanged");
  });

  it("skips building when dragging back to the value the body already has after a failed build", async () => {
    let resolveFailed!: (value: { ok: false }) => void;
    const sent: unknown[] = [];
    const onChange = (options: { radius?: number }) => {
      sent.push(options);
      return new Promise<{ ok: false }>((resolve) => { resolveFailed = resolve; });
    };
    const slider = renderBlendCard(blendShape({ blendRadius: 4 }), onChange);
    // Drag 4 -> 6 and release; build 6 fails so the body stays at 4.
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "6");
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([{ radius: 6 }]);
    await act(async () => {
      resolveFailed({ ok: false });
      await Promise.resolve();
    });
    // Slider resets to 4 and dragging back to 4 sends nothing.
    expect(slider.value).toBe("4");
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "5");
    setRangeValue(slider, "4");
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([{ radius: 6 }]);

    // Even if a revert back to 4 was queued while a failing build to 6 was still running, setBlendNow builds nothing.
    let calls = 0;
    const env = blendHarness(async (asked) => {
      calls += 1;
      if (calls === 1) return { group: null, failure: "status.blendFailed" };
      return { group: { ...asked }, failure: "" };
    });
    env.shapesRef.current = [{ id: "blend-1", groupOperation: "blend", groupedShapes: [{ id: "a" }, { id: "b" }], blendRadius: 4, blendDetail: "medium" }];
    const [r1, r2] = await Promise.all([env.setBlend("blend-1", { radius: 6 }), env.setBlend("blend-1", { radius: 4 })]);
    expect([r1.ok, r2.ok]).toEqual([false, true]);
    expect(calls).toBe(1);
    expect(env.commits).toHaveLength(0);
  });
});
