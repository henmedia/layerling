import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { forgetManifoldRuntime, loadedManifoldRuntime, manifoldRevision, onManifoldReady, rememberManifoldRuntime, requestManifoldRuntime, setManifoldLoader } from "@/lib/manifoldHandle";

/* After a memory fault the solid kernel is let go and a fresh one loaded (cross-read of audit gp33-02). */
describe("a lost solid kernel", () => {
  it("is given to nobody again, and the fresh one is told apart from it", async () => {
    const kernels = [{ name: "first" }, { name: "fresh" }] as unknown as ManifoldToplevel[];
    let loads = 0;
    setManifoldLoader(async () => kernels[loads++]);
    const heard: number[] = [];
    const stop = onManifoldReady(() => heard.push(manifoldRevision()));
    const settled = () => new Promise((done) => setTimeout(done, 0));

    expect(manifoldRevision()).toBe(0);
    requestManifoldRuntime();
    await settled();
    expect(loadedManifoldRuntime()).toBe(kernels[0]);
    expect(heard).toEqual([1]);
    rememberManifoldRuntime(kernels[0]);
    expect(heard).toEqual([1]);

    forgetManifoldRuntime();
    expect(loadedManifoldRuntime()).toBeNull();
    expect(manifoldRevision()).toBe(0);
    // Two at the same time share one load.
    requestManifoldRuntime();
    requestManifoldRuntime();
    await settled();
    expect(loads).toBe(2);
    expect(loadedManifoldRuntime()).toBe(kernels[1]);
    // What was drawn plain meanwhile is drawn again only when this number differs from the one before the loss: the editor keeps
    // it in a state, and the same number set again draws nothing.
    expect(heard).toEqual([1, 2]);
    stop();
  });

  it("is let go in the editor before the fresh one is asked for", () => {
    const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("function cylinderWrappedShape(");
    const block = editor.slice(start, editor.indexOf('if ("error" in result)', start));
    const at = ["forgetManifoldRuntime()", "resetManifoldRuntime()", "getManifoldRuntime()"].map((call) => block.search(new RegExp(`(?<![A-Za-z])${call.replace(/[()]/g, "\\$&")}`)));
    expect(at.every((index) => index > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});
