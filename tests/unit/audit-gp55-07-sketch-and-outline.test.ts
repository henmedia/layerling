import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// A body changed while it is built from its sketch, or after its outline was taken for a sign, must not be replaced by what
// was made from the way it was before.
const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function between(start: string, end: string) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Missing ${start} .. ${end}`);
  return source.slice(from, to);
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

type Body = { id: string; x?: number; locked?: boolean };

describe("Finish sketch on a body that is changed while it is built", () => {
  const finish = (now: Body[]) => {
    const notices: string[] = [];
    const before = { id: "sketch", x: 0 };
    const goesOn = run(`return (() => { ${between("    if (edited) {\n      // Gone or locked meanwhile", "    if (!resolved) {\n      markOpenEnds")} return true; })();`, {
      edited: before, editedBody: before, shapesRef: { current: now }, bodyLocked: (shape: Body) => Boolean(shape.locked),
      projectShapesFingerprint: (shapes: Body[]) => JSON.stringify(shapes), setNotice: (text: string) => { notices.push(text); }, t: (key: string) => key,
    });
    return { goesOn: Boolean(goesOn), notices };
  };

  it("keeps the change and says so; the sketch stays open", () => {
    expect(finish([{ id: "sketch", x: 40 }])).toEqual({ goesOn: false, notices: ["threadInsert.status.changedWhile"] });
  });

  it("lays the body in when nothing or only another body was changed", () => {
    expect(finish([{ id: "sketch", x: 0 }, { id: "other", x: 5 }])).toEqual({ goesOn: true, notices: [] });
  });
});
