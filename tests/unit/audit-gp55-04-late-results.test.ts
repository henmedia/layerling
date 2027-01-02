import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { sameBodies } from "@/lib/editorHistory";

// What ends after the design went on: a sign that takes a body's or a sign's place must not take back what was changed on
// it meanwhile, and the pieces of a fit must not land in a design opened meanwhile.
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

type Body = { id: string; width: number; locked?: boolean };

function design(bodies: Body[]) {
  const shapesRef = { current: bodies };
  const projectInfoRef = { current: { projectId: "one" } };
  const commits: Body[][] = [];
  return {
    shapesRef, projectInfoRef, commits,
    scope: {
      useCallback: (callback: unknown) => callback,
      shapesRef, projectInfoRef,
      historyJumpRef: { current: 1 },
      // A step is left to redo, as after Undo.
      historyRef: { current: [{}, {}] },
      historyIndexRef: { current: 0 },
      sameBodies,
      workspaceSettingsRef: { current: { width: 200 } },
      commitRefusalRef: { current: null },
      currentShapes: () => shapesRef.current,
      findShape: (id: string) => shapesRef.current.find((shape) => shape.id === id),
      projectShapesFingerprint: (shapes: Body[]) => JSON.stringify(shapes),
      bodyLocked: (shape?: Body) => Boolean(shape?.locked),
      canonicalizeShape: (shape: Body) => shape,
      ontoActivePlate: (shapes: Body[]) => shapes,
      lightLettersInPlaceOf: (built: Body) => built,
      commitShapes: (shapes: Body[]) => { commits.push(shapes); shapesRef.current = shapes; return true; },
      t: (key: string) => key,
    },
  };
}

const wider = (bodies: { current: Body[] }, id: string) => { bodies.current = bodies.current.map((shape) => (shape.id === id ? { ...shape, width: shape.width + 10 } : shape)); };

describe("light letters built while their body or sign is changed", () => {
  const createCode = `${between("const createLightLetters = useCallback(", "/** The same button when the window was opened again for a sign")}\nreturn createLightLetters;`;
  const create = (meanwhile: (made: ReturnType<typeof design>) => void) => {
    const made = design([{ id: "body", width: 40 }, { id: "other", width: 5 }]);
    const call = run(createCode, { ...made.scope, buildLightLetters: async () => { meanwhile(made); return { id: "sign", width: 1 }; } }) as (...given: unknown[]) => Promise<unknown>;
    return { made, done: call({}, null, "body") };
  };

  it("keeps a body whose size was changed while its sign was built", async () => {
    const { made, done } = create(({ shapesRef }) => wider(shapesRef, "body"));
    await expect(done).rejects.toThrow("threadInsert.status.changedWhile");
    expect(made.commits).toHaveLength(0);
    expect(made.shapesRef.current[0]).toEqual({ id: "body", width: 50 });
  });

  it("takes the body's place when only something else was changed", async () => {
    const { made, done } = create(({ shapesRef }) => wider(shapesRef, "other"));
    await expect(done).resolves.toBe("sign");
    expect(made.shapesRef.current.map((shape) => shape.id)).toEqual(["other", "sign"]);
  });

  const commandCode = `return (async () => { ${between('if (command.action === "create_light_letters") {', "// A tool insert as the window makes it")} })();`;
  const command = (params: Record<string, unknown>, meanwhile: (made: ReturnType<typeof design>) => void) => {
    const made = design([{ id: "body", width: 40 }, { id: "sign", width: 90 }]);
    const build = async (_first: unknown, _second: unknown, _third: unknown, last?: { onPlan?: (plan: unknown) => void }) => {
      const options = last ?? _third as { onPlan?: (plan: unknown) => void };
      options.onPlan?.({ letters: [], stripLength: 1, ledgeWall: null, withoutMount: [], withoutCable: [], withoutFoot: [], withoutFootWay: [], withoutThrough: [], standsWithoutScrews: 0, tubes: [], withoutTube: [] });
      meanwhile(made);
      return { id: params.id ?? "new", width: 1 };
    };
    return { made, done: run(commandCode, {
      ...made.scope, params, command: { action: "create_light_letters" }, LIGHT_LETTERS_DEFAULTS: {},
      lightLettersOf: (shape?: Body | null) => (shape?.id === "sign" ? { settings: {}, outline: null } : null),
      mcpLightLettersSettings: () => ({ source: "outline" }), lightLettersOutline: async () => ({}), lightOutlineSize: () => ({ height: 10 }),
      lightLettersShape: build, regeneratedLightLettersShape: build,
    }) as Promise<unknown> };
  };

  it("keeps a sign that was changed while a command made it anew", async () => {
    const changed = command({ id: "sign" }, ({ shapesRef }) => wider(shapesRef, "sign"));
    await expect(changed.done).rejects.toThrow("changed meanwhile");
    expect(changed.made.commits).toHaveLength(0);
    const calm = command({ id: "sign" }, ({ shapesRef }) => wider(shapesRef, "body"));
    await calm.done;
    expect(calm.made.shapesRef.current.map((shape) => shape.width)).toEqual([50, 1]);
  });

  it("keeps a body that was changed while a command put a sign in its place", async () => {
    const changed = command({ outlineOf: "body", replace: true }, ({ shapesRef }) => wider(shapesRef, "body"));
    await expect(changed.done).rejects.toThrow("changed meanwhile");
    expect(changed.made.commits).toHaveLength(0);
    // Not asked away, it stays anyway.
    const beside = command({ outlineOf: "body" }, ({ shapesRef }) => wider(shapesRef, "body"));
    await beside.done;
    expect(beside.made.shapesRef.current.map((shape) => shape.id)).toEqual(["body", "sign", "new"]);
  });
});

describe("the pieces of a fit cut while the design goes on", () => {
  const code = `return (async () => { ${between('if (command.action === "fit_piece") {', 'if (command.action === "check_layers") {')} })();`;
  const fit = (meanwhile: (made: ReturnType<typeof design>) => void) => {
    const made = design([{ id: "a", width: 10 }, { id: "b", width: 20 }, { id: "c", width: 30 }]);
    let placed = 0;
    return { placed: () => placed, done: run(code, {
      ...made.scope, params: { ids: ["a", "b"] }, command: { action: "fit_piece" }, mcpObjectIds: (ids: string[]) => ids,
      clearanceSourceShapes: (shapes: Body[]) => shapes, clearanceSurroundings: () => ({ all: [] }), fitPairKey: () => "a|b", fitPairOf: () => ({ gapMm: 0.2 }),
      checkClearanceOffThread: async () => ({ notClosed: [] }),
      fitPieceOffThread: async () => { meanwhile(made); return { refused: null, pieces: [{}, {}], size: 1, whole: 1, least: 1 }; },
      placeFitPieces: () => { placed += 1; return { shapes: [] }; },
    }) as Promise<unknown> };
  };

  it("does not lay them into another design", async () => {
    const run = fit(({ projectInfoRef }) => { projectInfoRef.current = { projectId: "two" }; });
    await expect(run.done).rejects.toThrow("Another project was opened");
    expect(run.placed()).toBe(0);
  });

  it("does not lay them in for a part that was changed, but does when another body was", async () => {
    const changed = fit(({ shapesRef }) => wider(shapesRef, "b"));
    await expect(changed.done).rejects.toThrow("changed while the pieces were cut");
    expect(changed.placed()).toBe(0);
    const calm = fit(({ shapesRef }) => wider(shapesRef, "c"));
    await calm.done;
    expect(calm.placed()).toBe(1);
  });
});

describe("a tool insert built while Undo is pressed", () => {
  const code = `${between("const createToolInsert = useCallback(", "/**\n   * The tool insert window's button when it was opened again for an insert")}\nreturn createToolInsert;`;
  const create = (meanwhile: (jump: { current: number }) => void) => {
    const made = design([{ id: "body", width: 40 }]);
    const call = run(code, {
      ...made.scope, toolInsertCreateRunRef: { current: 0 }, toolInsertAbortRef: { current: null }, geometryAbortRef: { current: null }, historyViewStateRef: { current: null },
      droppedUnderHistory: () => false, toolInsertShape: async () => { meanwhile(made.scope.historyJumpRef); return { id: "insert", width: 1 }; },
    }) as (...given: unknown[]) => Promise<unknown>;
    return { made, done: call({}, {}) };
  };

  it("leaves the steps to redo, as the light letters' window does, and says why", async () => {
    const undone = create((jump) => { jump.current += 1; });
    await expect(undone.done).rejects.toThrow("threadInsert.status.changedWhile");
    expect(undone.made.commits).toHaveLength(0);
    const calm = create(() => undefined);
    await expect(calm.done).resolves.toBe("insert");
    expect(calm.made.commits).toHaveLength(1);
  });
});
