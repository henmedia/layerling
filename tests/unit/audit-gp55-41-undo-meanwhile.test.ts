import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// A tool insert or a sign that ends after an Undo would wipe the steps that Undo left to redo. Nothing is lost where there
// are none, so a mere jump - undone and redone - does not throw it away. A body changed meanwhile is never replaced.
const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function callback(name: string, end: string) {
  const from = source.indexOf(`const ${name} = useCallback(`);
  const to = source.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`Missing ${name} .. ${end}`);
  return `${source.slice(from, to)}\nreturn ${name};`;
}

/** Runs the editor's own code with `scope` for what it takes from round about; what is not given there is an inert stand-in. */
function run(code: string, scope: Record<string, unknown>) {
  const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  const names = new Proxy(scope, {
    has: (_target, key) => typeof key === "string" && !(key in globalThis),
    get: (target, key) => (key === Symbol.unscopables ? undefined : key in target ? target[key as string] : () => undefined),
  });
  return new Function("scope", `with (scope) { ${js} }`)(names);
}

type Body = { id: string; width?: number; locked?: boolean };

function design(shapes: Body[]) {
  const shapesRef = { current: shapes };
  const historyRef = { current: ["empty", "a", "ab"] };
  const historyIndexRef = { current: 2 };
  const historyJumpRef = { current: 7 };
  const commits: Body[][] = [];
  const scope: Record<string, unknown> = {
    useCallback: (made: unknown) => made,
    shapesRef, historyRef, historyIndexRef, historyJumpRef,
    projectInfoRef: { current: { projectId: "one" } }, geometryAbortRef: { current: null }, historyViewStateRef: { current: null },
    workspaceSettingsRef: { current: {} }, toolInsertCreateRunRef: { current: 0 }, toolInsertAbortRef: { current: null },
    lightOutlineBodyRef: { current: new WeakMap() },
    toolInsertEditId: "a", lightLettersEditId: "a", toolInsertOf: () => ({}), lightLettersOf: () => ({}),
    projectShapesFingerprint: (list: Body[]) => JSON.stringify(list),
    droppedUnderHistory: () => false, bodyLocked: (shape: Body) => shape.locked === true, bodyLockRefusalMessage: () => "locked",
    ontoActivePlate: (list: Body[]) => list, lightLettersInPlaceOf: (built: Body) => built,
    commitShapes: (list: Body[]) => { commits.push(list); return true; },
    t: (key: string) => key,
  };
  return { shapesRef, historyRef, historyIndexRef, historyJumpRef, commits, scope };
}
type Design = ReturnType<typeof design>;

const A = { id: "a", width: 1 };
const B = { id: "b", width: 2 };
const undo = (made: Design) => { made.historyJumpRef.current += 1; made.historyIndexRef.current -= 1; };
const redo = (made: Design) => { made.historyJumpRef.current += 1; made.historyIndexRef.current += 1; };

type Case = [name: string, code: string, args: unknown[], result: string[]];
const cases: Case[] = [
  ["a tool insert made anew", callback("updateToolInsert", "// The insert the window is open for"), [{}, {}], ["new", "b"]],
  ["a new sign", callback("createLightLetters", "/** The same button when the window"), [{}, null, null], ["a", "b", "new"]],
  ["a sign in place of a body", callback("createLightLetters", "/** The same button when the window"), [{}, null, "a"], ["b", "new"]],
  ["a sign made anew", callback("updateLightLetters", "// The sign the window is open for"), [{}, null, null], ["new", "b"]],
];

async function make([, code, args]: Case, meanwhile: (made: Design) => void, shapes: Body[] = [A, B]) {
  const made = design(shapes);
  const build = async () => { meanwhile(made); return { id: "new" }; };
  Object.assign(made.scope, { regeneratedToolInsertShape: build, buildLightLetters: build });
  const error = await (run(code, made.scope) as (...given: unknown[]) => Promise<unknown>)(...args).then(() => null, (caught: Error) => caught.message);
  return { error, commits: made.commits.map((list) => list.map((shape) => shape.id)) };
}

describe("what is being made while Undo is pressed", () => {
  it.each(cases)("%s goes in when the step was brought back", async (...given) => {
    expect(await make(given, (made) => { undo(made); redo(made); })).toEqual({ error: null, commits: [given[3]] });
  });

  it.each(cases)("%s leaves the steps to redo, and it is said why", async (...given) => {
    expect(await make(given, undo)).toEqual({ error: "threadInsert.status.changedWhile", commits: [] });
  });

  it.each(cases.filter(([name]) => name !== "a new sign"))("%s never takes the place of a body changed, removed or locked meanwhile", async (...given) => {
    for (const shapes of [[{ id: "a", width: 9 }, B], [B], [{ ...A, locked: true }, B]]) {
      const made = await make(given, (now) => { undo(now); redo(now); now.shapesRef.current = shapes; });
      expect(made.commits).toEqual([]);
      expect(made.error).toBeTruthy();
    }
  });

  it("a sign does not replace a body that was not there when it was started and came back meanwhile", async () => {
    const made = await make(cases[2], (now) => { redo(now); now.historyRef.current.push("more"); now.historyIndexRef.current = 3; now.shapesRef.current = [A, B]; }, [B]);
    expect(made).toEqual({ error: "threadInsert.status.changedWhile", commits: [] });
  });
});
