// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";

describe("Audit gp47-02: skipped autosave preserves projectUnsavedSince", () => {
  it("keeps projectUnsavedSince when a mid-pack save returns { skipped: true } so overdue writes are not starved", async () => {
    const pagePath = path.resolve(process.cwd(), "apps/web/src/app/page.tsx");
    const pageSrc = readFileSync(pagePath, "utf8");
    const start = pageSrc.indexOf("const newestRequestedRevision = new Map<string, number>();");
    const end = pageSrc.indexOf("const projectShapesCacheLimit", start) > 0
      ? pageSrc.indexOf("const projectShapesCacheLimit", start)
      : pageSrc.indexOf("export default function Home", start);
    expect(start).toBeGreaterThan(0);
    // Extract just through the end of saveProjectShapesWhenIdle
    const fnStart = pageSrc.indexOf("function saveProjectShapesWhenIdle(", start);
    const fnEnd = pageSrc.indexOf("\n}\n", fnStart) + 3;
    const snippet = pageSrc.slice(start, fnEnd);
    const js = ts.transpileModule(snippet, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText;

    let now = 0;
    const calls: Array<{ revision: number; hasSuperseded: boolean }> = [];
    let callCount = 0;
    const factory = new Function(
      "INPUT_PAUSE_MAX_MS",
      "SAVE_NOW_EVENT",
      "watchUserInput",
      "waitForInputPause",
      "saveProjectShapes",
      "performance",
      `${js}\nreturn { newestRequestedRevision, projectUnsavedSince, saveProjectShapesWhenIdle };`,
    );

    const INPUT_PAUSE_MAX_MS = 3000;
    const { newestRequestedRevision, projectUnsavedSince, saveProjectShapesWhenIdle } = factory(
      INPUT_PAUSE_MAX_MS,
      "layerling:save-now",
      () => undefined,
      () => Promise.resolve(),
      async (_projectId: string, entry: { revision: number }, _ctx: unknown, options?: { superseded?: () => boolean }) => {
        callCount += 1;
        calls.push({ revision: entry.revision, hasSuperseded: Boolean(options?.superseded) });
        if (callCount === 1) {
          // Simulate a newer edit arriving mid-pack before INPUT_PAUSE_MAX_MS elapsed.
          now += 1500;
          newestRequestedRevision.set("p1", 2);
          return { skipped: true };
        }
        return { skipped: false };
      },
      { now: () => now },
    ) as {
      newestRequestedRevision: Map<string, number>;
      projectUnsavedSince: Map<string, number>;
      saveProjectShapesWhenIdle: (id: string, entry: { revision: number }, ctx: unknown, immediate?: boolean) => Promise<{ skipped?: boolean } | void>;
    };

    // First edit at t=0
    now = 1000;
    newestRequestedRevision.set("p1", 1);
    const first = saveProjectShapesWhenIdle("p1", { revision: 1 }, {}, false);
    // Allow microtask + setTimeout(32) / rIC
    await new Promise((r) => setTimeout(r, 60));
    const firstRes = await first;
    expect(firstRes).toEqual({ skipped: true });

    // projectUnsavedSince must STILL be set to 1000 (not deleted by the skipped save!).
    expect(projectUnsavedSince.get("p1")).toBe(1000);

    // Advance past INPUT_PAUSE_MAX_MS from the original unsaved change (t=1000 + 3100 = 4100)
    now = 4100;
    const second = saveProjectShapesWhenIdle("p1", { revision: 2 }, {}, true);
    await second;
    expect(calls[1]).toEqual({ revision: 2, hasSuperseded: false });
    expect(projectUnsavedSince.has("p1")).toBe(false);
  });
});
