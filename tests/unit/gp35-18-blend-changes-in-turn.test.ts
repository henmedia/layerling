import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * A blend set to another width or detail while the change before it was still worked out: both were built from the same
 * blend, the first was committed and the second refused with "the scene changed while blending". They go in turn now.
 */
const source = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

/** The editor's own setBlend, over a stand-in for what builds and commits one change. */
function editorsSetBlend(
  setBlendNow: (id: string, options: object, chain?: { projectId: string | null; historyJump: number; fingerprint: string | null; stopped: boolean }) => Promise<unknown>,
  state: { shapesRef: { current: Array<{ id: string; radius: number; detail: string }> }; projectInfoRef: { current: { projectId: string | null } }; historyJumpRef: { current: number }; historyViewStateRef: { current: unknown }; sketchActiveRef: { current: boolean }; geometryAbortRef: { current: AbortController } },
) {
  const start = source.indexOf("const blendRunRef = useRef");
  const end = source.indexOf("}, [setBlendNow]);", start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const code = ts.transpileModule(`${source.slice(start, end)}}, [setBlendNow]);\nreturn setBlend;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return new Function("useRef", "useCallback", "setBlendNow", "shapesRef", "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef", "projectShapesFingerprint", "setNotice", "t", code)(
    (current: unknown) => ({ current }),
    (callback: unknown) => callback,
    setBlendNow,
    state.shapesRef,
    state.projectInfoRef,
    state.historyJumpRef,
    state.historyViewStateRef,
    state.sketchActiveRef,
    state.geometryAbortRef,
    (shapes: unknown) => JSON.stringify(shapes),
    () => undefined,
    (key: string) => key,
  ) as (id: string, options: object) => Promise<unknown>;
}

describe("changes to a blend, one asked for while another is worked out", () => {
  it("are built one after the other, each on what the one before made, also after one failed", async () => {
    const state = {
      shapesRef: { current: [{ id: "blend", radius: 4, detail: "medium" }] },
      projectInfoRef: { current: { projectId: "p1" as string | null } },
      historyJumpRef: { current: 0 },
      historyViewStateRef: { current: null },
      sketchActiveRef: { current: false },
      geometryAbortRef: { current: new AbortController() },
    };
    const setBlend = editorsSetBlend(async (id, options, chain) => {
      const from = state.shapesRef.current.find((shape) => shape.id === id)!;
      await new Promise((done) => setTimeout(done, 5));
      if (state.shapesRef.current.find((shape) => shape.id === id) !== from) return "changed meanwhile";
      if ("fail" in options) throw new Error("no memory");
      const next = { ...from, ...options };
      state.shapesRef.current = state.shapesRef.current.map((shape) => (shape.id === id ? next : shape));
      if (chain) chain.fingerprint = JSON.stringify([next]);
      return "built";
    }, state);
    const asked = [setBlend("blend", { radius: 6 }), setBlend("blend", { fail: true }), setBlend("blend", { detail: "fine" })];
    expect((await Promise.allSettled(asked)).map((one) => (one.status === "fulfilled" ? one.value : "failed"))).toEqual(["built", "failed", "built"]);
    expect(state.shapesRef.current[0]).toEqual({ id: "blend", radius: 6, detail: "fine" });
  });
});
