import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const EDITOR_SOURCE = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8").replace(/\r\n/g, "\n");

type Body = { id: string; made?: string };

/** The editor's own separateSketchOutlines, cut out of its source and run on a scene of plain objects. */
function editor(bodies: Body[]) {
  const start = EDITOR_SOURCE.indexOf("(target: WorkplaneShape) => {", EDITOR_SOURCE.indexOf("const separateSketchOutlines = useCallback("));
  const end = EDITOR_SOURCE.indexOf("\n  }, [commitShapes, setNotice]);", start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const code = ts.transpileModule(`return ${EDITOR_SOURCE.slice(start, end)}\n  };`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const shapesRef = { current: bodies };
  const historyJumpRef = { current: 0 };
  const projectInfoRef = { current: { projectId: "one" } };
  const notices: string[] = [];
  const waiting = new Map<string, { done: (parts: Body[]) => void; fail: (error: Error) => void }[]>();
  const given = {
    shapesRef,
    historyJumpRef,
    projectInfoRef,
    historyViewStateRef: { current: null },
    geometryAbortRef: { current: null },
    // Either name: the counter was one number for all bodies once.
    separateSketchRunRef: { current: 0 },
    separateSketchRunsRef: { current: new Map<string, number>() },
    setNotice: (text: string) => notices.push(text),
    t: (key: string) => key,
    tPlural: (count: number, key: string) => `${key} ${count}`,
    localizedError: (text: string) => text,
    projectShapesFingerprint: (shapes: Body[]) => JSON.stringify(shapes),
    separateSketchBodyParts: (target: Body) => new Promise<Body[]>((done, fail) => waiting.set(target.id, [...(waiting.get(target.id) ?? []), { done, fail }])),
    commitShapes: (next: Body[], _ids: string[], notice: string) => {
      shapesRef.current = next;
      notices.push(notice);
    },
  };
  const separate = new Function(...Object.keys(given), code)(...Object.values(given)) as (target: Body) => void;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    separate,
    notices,
    ids: () => shapesRef.current.map((shape) => shape.id).sort(),
    undo: () => {
      historyJumpRef.current += 1;
      notices.push("undone");
    },
    openAnother: () => {
      projectInfoRef.current = { projectId: "two" };
      historyJumpRef.current += 1;
      shapesRef.current = [];
      notices.push("");
    },
    async finish(id: string, run = 0) {
      waiting.get(id)![run].done([{ id, made: "part" }, { id: `${id}-2`, made: "part" }]);
      await settle();
    },
    async fail(id: string) {
      waiting.get(id)![0].fail(new Error("refused"));
      await settle();
    },
  };
}

describe("separateSketchOutlines while other work goes on (GP48-04)", () => {
  it("takes both of two bodies apart when the second is asked for before the first is done", async () => {
    const [a, b] = [{ id: "a" }, { id: "b" }];
    const scene = editor([a, b]);
    scene.separate(a);
    scene.separate(b);
    await scene.finish("a");
    await scene.finish("b");
    expect(scene.ids()).toEqual(["a", "a-2", "b", "b-2"]);
  });

  it("takes one body apart once when it is asked for twice, and leaves no other word", async () => {
    const a = { id: "a" };
    const scene = editor([a]);
    scene.separate(a);
    scene.separate(a);
    await scene.finish("a", 0);
    await scene.finish("a", 1);
    expect(scene.ids()).toEqual(["a", "a-2"]);
    expect(scene.notices.at(-1)).toBe("status.separatedOutlines 2");
  });

  it("says so when an Undo came in between, as the tools beside it do", async () => {
    const a = { id: "a" };
    const scene = editor([a]);
    scene.separate(a);
    scene.undo();
    await scene.finish("a");
    expect(scene.ids()).toEqual(["a"]);
    expect(scene.notices.at(-1)).toBe("threadInsert.status.changedWhile");
  });

  it("tells of a refusal after an Undo too, and says nothing in another design", async () => {
    const a = { id: "a" };
    const refused = editor([a]);
    refused.separate(a);
    refused.undo();
    await refused.fail("a");
    expect(refused.notices.at(-1)).toBe("refused");

    const left = editor([a]);
    left.separate(a);
    left.openAnother();
    await left.fail("a");
    expect(left.notices.at(-1)).toBe("");
  });
});
