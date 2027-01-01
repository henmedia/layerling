import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { sameBodies } from "@/lib/editorHistory";

// A test piece or drilling jig that ends after an Undo would wipe the steps that Undo left to redo. Nothing is lost where
// there are none, so a mere jump - undone and redone, or a change made since - does not throw it away.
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
      sameBodies, droppedUnderHistory: () => false, bodyLocked: () => false,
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

type Case = [name: string, code: string, scope: (made: Design, build: () => Promise<Body>) => Record<string, unknown>, args: unknown[]];
const callback = (name: string, end: string) => `${between(`const ${name} = useCallback(`, end)}\nreturn ${name};`;

const cases: Case[] = [
  ["a test piece", callback("placeTestPiece", "/**\n   * The drilling jig (drillJig.ts)"), () => ({}), ["build", "added"]],
  ["a tool insert", callback("createToolInsert", "/**\n   * The tool insert window's button when it was opened again"), (_made, build) => ({ toolInsertCreateRunRef: { current: 0 }, toolInsertAbortRef: { current: null }, toolInsertShape: build }), [{}, {}]],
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

describe("an assistant's drilling jig for a part changed meanwhile", () => {
  const jig = (meanwhile: (made: Design) => void, whileReading: (made: Design) => void = () => undefined) => {
    const made = design();
    const face = { middle: 1 };
    return { made, done: run(`return (async () => { ${between('if (command.action === "drilling_jig") {', 'if (command.action === "magnet_pocket") {')} })();`, {
      ...made.scope, command: { action: "drilling_jig" }, params: {}, mcpTargetShape: () => made.shapesRef.current[0], isNonSolidShape: () => false,
      findShape: (id: string) => made.shapesRef.current.find((shape) => shape.id === id), faceReadPositionsOffThread: async () => { whileReading(made); }, readMcpDrillJig: () => ({ settings: {}, holes: true }), mcpFaceSpot: () => ({ given: true }),
      readHolePatternFace: () => ({ ok: true, face }), holesInFace: () => [], holeSizesInFace: () => [{ diameter: 3, holes: [{ at: {} }] }], planDrillJig: () => ({}), mcpDrillJigReport: () => ({}),
      placeDrillJig: async (_face: unknown, _places: unknown, _settings: unknown, _middle: unknown, dropped?: () => boolean) => { meanwhile(made); return dropped?.() ? { error: "failed" } : { shape: { id: "jig" } }; },
      committedSummary: (shape: Body) => shape,
    }) as Promise<unknown> };
  };

  it("makes no drilling jig for a face that was changed meanwhile, but does when another body was", async () => {
    await expect(jig((made) => { made.shapesRef.current = [{ id: "a", width: 9 }, made.shapesRef.current[1]]; }).done).rejects.toThrow("changed while the jig was made");
    await expect(jig((made) => { made.shapesRef.current = [made.shapesRef.current[0], { id: "b", width: 9 }]; }).done).resolves.toMatchObject({ made: true });
  });

  it("leaves the steps to redo after an Undo while the face is read", async () => {
    const nothing = () => undefined;
    await expect(jig(nothing, (made) => { made.historyJumpRef.current += 1; made.historyIndexRef.current -= 1; }).done).rejects.toThrow("run the command again");
    await expect(jig(nothing, (made) => { undo(made); redo(made); }).done).resolves.toMatchObject({ made: true });
  });
});

describe("what an assistant's command that came too late says in the editor", () => {
  const said = (language: string, message: string) => {
    const notices: string[] = [];
    const error = new Error(message);
    let thrown: unknown = null;
    try {
      run(between("      throw new Error(`Unknown MCP command: ${command.action}`);\n    } catch (error) {\n", "\n    }\n  }, [").replace(/^[\s\S]*?catch \(error\) \{\n/, ""), {
        error, command: { action: "drilling_jig" }, getLanguage: () => language, localizedThrownError: (given: Error) => `worded: ${given.message}`,
        lastMcpErrorRef: { current: null }, reportErrorsRef: { current: [] }, setNotice: (text: string) => { notices.push(text); }, t: (key: string) => key,
      });
    } catch (caught) { thrown = caught; }
    return { notice: notices[0], toTheAssistant: (thrown as Error).message };
  };
  const late = "The object changed while the jig was made; run the command again";

  it("is in the person's language, and the assistant reads the sentence as it is", () => {
    expect(said("de", late)).toEqual({ notice: "threadInsert.status.changedWhile", toTheAssistant: late });
    expect(said("en", late)).toEqual({ notice: `worded: ${late}`, toTheAssistant: late });
    expect(said("de", "No drilling jig made")).toEqual({ notice: "worded: No drilling jig made", toTheAssistant: "No drilling jig made" });
  });
});
