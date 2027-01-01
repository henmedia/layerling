import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Work that ends after an Undo: laid in then, it would wipe the steps that Undo left to redo. Nothing is lost where there are
// none, so a mere jump - undone and redone, or a change made since - does not throw the work away.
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

type Body = { id: string; width?: number };
type Design = ReturnType<typeof design>;

function design() {
  const shapesRef = { current: [{ id: "a", width: 1 }, { id: "b", width: 2 }] as Body[] };
  const historyRef = { current: ["empty", "a", "ab"] };
  const historyIndexRef = { current: 2 };
  const historyJumpRef = { current: 7 };
  const notices: string[] = [];
  const commits: Body[][] = [];
  return {
    shapesRef, historyRef, historyIndexRef, historyJumpRef, notices, commits,
    scope: {
      useCallback: (callback: unknown) => callback,
      shapesRef, historyRef, historyIndexRef, historyJumpRef,
      projectInfoRef: { current: { projectId: "one" } },
      geometryAbortRef: { current: null }, historyViewStateRef: { current: null }, commitRefusalRef: { current: null },
      workspaceSettingsRef: { current: {} }, placementWorkplaneRef: { current: {} },
      iconTagCreateRunRef: { current: 0 }, qrCodeCreateRunRef: { current: 0 }, punchRunRef: { current: 0 }, toolWorkAbortRef: { current: null },
      projectShapesFingerprint: (shapes: Body[]) => JSON.stringify(shapes),
      droppedUnderHistory: () => false, bodyLocked: () => false,
      canonicalizeShape: (shape: Body) => shape, ontoActivePlate: (shapes: Body[]) => shapes,
      buildPlates: { newShapeOrigin: () => ({}) }, fitTestSpot: () => ({ x: 0, z: 0 }), isNonSolidShape: () => true,
      wholeOnThePage: (build: () => unknown) => build(),
      setNotice: (text: string) => { notices.push(text); },
      commitShapes: (shapes: Body[]) => {
        commits.push(shapes);
        shapesRef.current = shapes;
        historyRef.current = [...historyRef.current.slice(0, historyIndexRef.current + 1), "new"];
        historyIndexRef.current += 1;
        return true;
      },
      t: (key: string) => key,
    } as Record<string, unknown>,
  };
}

const undo = (made: Design) => { made.historyJumpRef.current += 1; made.historyIndexRef.current -= 1; made.shapesRef.current = made.shapesRef.current.slice(0, 1); };
const redo = (made: Design) => { made.historyJumpRef.current += 1; made.historyIndexRef.current += 1; made.shapesRef.current = [{ id: "a", width: 1 }, { id: "b", width: 2 }]; };
const redoLeft = (made: Design) => made.historyRef.current.length - 1 - made.historyIndexRef.current;

const helper = between("const undoneMeanwhile = useCallback(", "\n");
type Case = [name: string, code: string, scope: (made: Design, build: () => Promise<Body>) => Record<string, unknown>, args: unknown[]];
const callback = (name: string, end: string) => `${helper}\n${between(`const ${name} = useCallback(`, end)}\nreturn ${name};`;

const cases: Case[] = [
  ["an icon tag", callback("createIconTag", "/** The icon tag window's OK when it was opened"), (_made, build) => ({ iconTagFromSvg: build }), [{ name: "n", svg: "s" }, 10]],
  ["a QR code", callback("createQrCode", "/** The tool insert window's button"), (_made, build) => ({ qrCodeShape: build }), [{}, 10]],
  ["a board", callback("placeSbcBoard", "placeSbcBoardRef.current = placeSbcBoard;"), (_made, build) => ({ sbcBoardShape: build }), [{}]],
  ["a fan", callback("placeFan", "placeFanRef.current = placeFan;"), (_made, build) => ({ fanShape: build }), [{}]],
  ["a stepper motor", callback("placeStepperMotor", "placeStepperMotorRef.current = placeStepperMotor;"), (_made, build) => ({ stepperMotorShape: build }), [{}]],
  ["a French cleat", callback("placeFrenchCleat", "placeFrenchCleatRef.current = placeFrenchCleat;"), (_made, build) => ({ frenchCleatShape: build }), [{}]],
  ["an energy chain", callback("placeEnergyChain", "placeEnergyChainRef.current = placeEnergyChain;"), (_made, build) => ({ energyChainShape: build }), [{}]],
  ["a test piece", callback("placeTestPiece", "/**\n   * The drilling jig (drillJig.ts)"), () => ({}), ["build", "added"]],
];

describe("what is being made while Undo is pressed", () => {
  const start = ([, code, scope, args]: Case, meanwhile: (made: Design) => void) => {
    const made = design();
    const build = async () => { meanwhile(made); return { id: "new" }; };
    const call = run(code, { ...made.scope, ...scope(made, build) }) as (...given: unknown[]) => Promise<unknown>;
    return { made, done: call(...args.map((arg) => (arg === "build" ? build : arg))).then((value) => (value as { error?: string } | undefined)?.error ?? null, (error: Error) => error.message) };
  };

  it.each(cases)("%s leaves the steps to redo, and it is said why", async (...given) => {
    const { made, done } = start(given, undo);
    const answer = await done;
    expect(made.commits).toHaveLength(0);
    expect(redoLeft(made)).toBe(1);
    expect([answer, ...made.notices]).toContain("threadInsert.status.changedWhile");
  });

  it.each(cases)("%s goes in when the step was brought back, or another body was changed", async (...given) => {
    for (const meanwhile of [(made: Design) => { undo(made); redo(made); }, (made: Design) => { made.shapesRef.current = [{ id: "a", width: 9 }]; }]) {
      const { made, done } = start(given, meanwhile);
      await done;
      expect(made.commits).toHaveLength(1);
      expect(made.commits[0].at(-1)).toMatchObject({ id: "new" });
    }
  });
});

describe("a body that is being replaced while a step of another body is undone", () => {
  const redone = (code: string, scope: (made: Design, wait: () => Promise<void>) => Record<string, unknown>, args: unknown[]) => async (meanwhile: (made: Design) => void) => {
    const made = design();
    const call = run(code, { ...made.scope, selectedShape: made.shapesRef.current[0], selectedShapes: [made.shapesRef.current[0]], ...scope(made, async () => { meanwhile(made); }) }) as (...given: unknown[]) => unknown;
    await call(...args);
    await new Promise((resolve) => setTimeout(resolve, 5));
    return made;
  };
  const next = { id: "a", width: 5 };
  const closed = (name: string, deps: string) => callback(name, deps).replace(/\nreturn \w+;$/, (end) => `});${end}`);
  const replaced: Array<[string, ReturnType<typeof redone>, string]> = [
    ["a QR code with another text", redone(closed("regenerateSelectedQrCode", "}, [commitShapes, selectedShape, selectedShapes.length]);"), (_made, wait) => ({
      qrCodeOf: () => ({}), regeneratedQrCodeShape: async () => { await wait(); return next; },
    }), ["text"]), "status.qrCodeChanged"],
    ["a body whose fillet is taken off", redone(closed("removeEdgeTreatment", "}, [commitShapes, invalidateCadModifierSession, selectedEdgeFeatureCount"), (_made, wait) => ({
      selectedEdgeHistoryOptions: [{ id: "one" }], restoreEdgeTreatmentInShape: async () => { await wait(); return { shape: next, label: "", path: [] }; }, componentEdgeTreatmentPath: [],
    }), ["one"]), "status.edgeRemoveChanged"],
    ["a mesh with fewer triangles", redone(closed("applySimplifyTool", "}, [commitShapes, setNotice, simplifyToolShape]);"), (made, wait) => ({
      simplifyToolShape: Object.assign(made.shapesRef.current[0], { importedMesh: { triangleCount: 9 } }), readyForGroupColors: wait, madeToKeep: (make: () => unknown) => make(),
      simplifiedMeshShapeOffThread: async () => Object.assign(next, { importedMesh: { triangleCount: 1 } }),
    }), [[], true, new AbortController().signal]), "threadInsert.status.changedWhile"],
  ];

  it.each(replaced)("%s leaves the steps to redo", async (_name, start, notice) => {
    const undone = await start(undo);
    expect(undone.commits).toHaveLength(0);
    expect(redoLeft(undone)).toBe(1);
    expect(undone.notices).toContain(notice);
    const calm = await start((made) => { made.shapesRef.current = [made.shapesRef.current[0], { id: "b", width: 9 }]; });
    expect(calm.commits).toEqual([[next, { id: "b", width: 9 }]]);
  });
});

describe("an assistant's command that ends after an Undo", () => {
  const start = (meanwhile: (made: Design) => void) => {
    const made = design();
    const code = `${helper}\n${between("const commandHistoryJump = historyJumpRef.current;", "// What the exports and the cut read")}\nreturn commitShapes;`;
    const notesRef = { current: ["moved along"] };
    const scope = { ...made.scope, notesRef, pendingNoteValueRef: { current: null }, renderedNotesRef: { current: ["as they were"] }, commitShapesNow: made.scope.commitShapes };
    const commit = run(code, scope) as (shapes: Body[]) => boolean;
    meanwhile(made);
    return { made, notesRef, commit: () => commit([...made.shapesRef.current, { id: "new" }]) };
  };

  it("lays nothing in and leaves the steps to redo and the notes", () => {
    const { made, notesRef, commit } = start(undo);
    expect(commit).toThrow("run the command again");
    expect(made.commits).toHaveLength(0);
    expect(redoLeft(made)).toBe(1);
    expect(notesRef.current).toEqual(["as they were"]);
  });

  it("lays in otherwise, more than once, and after an Undo that was there before it began", () => {
    const calm = start(() => undefined);
    expect([calm.commit(), calm.commit()]).toEqual([true, true]);
    expect(start((made) => { undo(made); redo(made); }).commit()).toBe(true);
  });

  const jig = (meanwhile: (made: Design) => void) => {
    const made = design();
    const face = { middle: 1 };
    return { made, done: run(`return (async () => { ${between('if (command.action === "drilling_jig") {', 'if (command.action === "magnet_pocket") {')} })();`, {
      ...made.scope, command: { action: "drilling_jig" }, params: {}, mcpTargetShape: () => made.shapesRef.current[0], isNonSolidShape: () => false,
      findShape: (id: string) => made.shapesRef.current.find((shape) => shape.id === id), readMcpDrillJig: () => ({ settings: {}, holes: true }), mcpFaceSpot: () => ({ given: true }),
      readHolePatternFace: () => ({ ok: true, face }), holesInFace: () => [], holeSizesInFace: () => [{ diameter: 3, holes: [{ at: {} }] }], planDrillJig: () => ({}), mcpDrillJigReport: () => ({}),
      placeDrillJig: async (_face: unknown, _places: unknown, _settings: unknown, _middle: unknown, dropped?: () => boolean) => { meanwhile(made); return dropped?.() ? { error: "failed" } : { shape: { id: "jig" } }; },
      committedSummary: (shape: Body) => shape,
    }) as Promise<unknown> };
  };

  it("makes no drilling jig for a face that was changed meanwhile, but does when another body was", async () => {
    await expect(jig((made) => { made.shapesRef.current = [{ id: "a", width: 9 }, made.shapesRef.current[1]]; }).done).rejects.toThrow("changed while the jig was made");
    await expect(jig((made) => { made.shapesRef.current = [made.shapesRef.current[0], { id: "b", width: 9 }]; }).done).resolves.toMatchObject({ made: true });
  });
});
