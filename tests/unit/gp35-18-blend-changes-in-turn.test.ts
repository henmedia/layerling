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
function editorsSetBlend(setBlendNow: (id: string, options: object) => Promise<unknown>) {
  const start = source.indexOf("const blendRunRef = useRef");
  const end = source.indexOf("}, [setBlendNow]);", start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const code = ts.transpileModule(`${source.slice(start, end)}}, [setBlendNow]);\nreturn setBlend;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return new Function("useRef", "useCallback", "setBlendNow", code)((current: unknown) => ({ current }), (callback: unknown) => callback, setBlendNow) as (id: string, options: object) => Promise<unknown>;
}

describe("changes to a blend, one asked for while another is worked out", () => {
  it("are built one after the other, each on what the one before made, also after one failed", async () => {
    let scene = { radius: 4, detail: "medium" };
    const setBlend = editorsSetBlend(async (_id, options) => {
      const from = scene;
      await new Promise((done) => setTimeout(done, 5));
      if (scene !== from) return "changed meanwhile";
      if ("fail" in options) throw new Error("no memory");
      scene = { ...from, ...options };
      return "built";
    });
    const asked = [setBlend("blend", { radius: 6 }), setBlend("blend", { fail: true }), setBlend("blend", { detail: "fine" })];
    expect((await Promise.allSettled(asked)).map((one) => (one.status === "fulfilled" ? one.value : "failed"))).toEqual(["built", "failed", "built"]);
    expect(scene).toEqual({ radius: 6, detail: "fine" });
  });
});
