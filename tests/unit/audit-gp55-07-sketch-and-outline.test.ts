import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { lightOutlineFromLoops } from "@/lib/editorLightLetters";
import * as lightLetters from "@/lib/editorLightLetters";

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

describe("a sign from the outline of a body that was changed before OK", () => {
  type Flat = { id: string; points: Array<[number, number]>; color?: string };
  const letter: Array<[number, number]> = [[0, 0], [30, 0], [30, 8], [8, 8], [8, 50], [0, 50]];
  const at = (change: (point: [number, number]) => [number, number]) => letter.map(change);

  const sign = async (now: Flat) => {
    const shapesRef = { current: [{ id: "a", points: letter }] as Flat[] };
    const commits: Flat[][] = [];
    const scope: Record<string, unknown> = {
      useCallback: (callback: unknown) => callback, useRef: (current: unknown) => ({ current }), shapesRef, WeakMap, lightOutlineFromLoops, ...lightLetters,
      historyJumpRef: { current: 0 }, isNonSolidShape: () => false, bodyLocked: () => false, withHoleMode: (shape: Flat) => shape,
      topViewLoops: async ([shape]: Flat[]) => [{ points: shape.points.map(([u, v]) => ({ u, v })) }],
      projectShapesFingerprint: (shapes: Flat[]) => JSON.stringify(shapes), t: (key: string) => key,
      buildLightLetters: (build: (options: object) => unknown) => build({}), lightLettersShape: async () => ({ id: "sign" }), lightLettersInPlaceOf: (made: Flat) => made,
      commitShapes: (shapes: Flat[]) => { commits.push(shapes); return true; },
    };
    const start = source.includes("const lightOutlineBodyRef") ? "const lightOutlineBodyRef" : "const lightLettersOutline = useCallback(";
    const { outlineOf, create } = run(`${between(start, "  /**\n   * Builds a sign and tells")}\n${between("const createLightLetters = useCallback(", "/** The same button when the window was opened again")}\nreturn { outlineOf: lightLettersOutline, create: createLightLetters };`, scope) as {
      outlineOf: (id: string) => Promise<unknown>; create: (settings: object, outline: unknown, bodyId: string) => Promise<unknown>;
    };
    const outline = await outlineOf("a");
    shapesRef.current = [now];
    const message = await create({}, outline, "a").then(() => null, (error: Error) => error.message);
    return { message, commits: commits.length };
  };

  it.each([
    ["made larger", at(([x, z]) => [x * 1.2, z])],
    ["turned a quarter", at(([x, z]) => [-z, x])],
    ["turned half round", at(([x, z]) => [-x, -z])],
  ] as Array<[string, Array<[number, number]>]>)("keeps the body when it was %s", async (_name, points) => {
    expect(await sign({ id: "a", points })).toEqual({ message: "threadInsert.status.changedWhile", commits: 0 });
  });

  it("makes the sign when the body was only moved or coloured", async () => {
    expect(await sign({ id: "a", points: at(([x, z]) => [x + 41.37, z - 12.123]) })).toEqual({ message: null, commits: 1 });
    expect(await sign({ id: "a", points: letter, color: "red" })).toEqual({ message: null, commits: 1 });
  });
});
