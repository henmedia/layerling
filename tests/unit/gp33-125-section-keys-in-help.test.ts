import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { sectionOffsetStepped, SECTION_DEPTH_STEP_MM } from "@/lib/sectionView";

/** The viewport's effect for [ ] and Alt+wheel, taken from the source and run with stand-ins for what it reads. */
function sectionKeys({ help = false, split = false } = {}) {
  const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8").replace(/\r\n/g, "\n");
  const start = source.indexOf("  // [ and ] move the cut a step deeper");
  const from = source.indexOf("useEffect(() => {", start) + "useEffect(".length;
  const body = source.slice(from, source.indexOf("\n  }, []);", from) + "\n  }".length);
  expect(start).toBeGreaterThan(0);
  const listeners = new Map<string, (event: unknown) => void>();
  class FakeNode {}
  const canvas = new FakeNode();
  const settings = { current: { enabled: true, offset: 10, flipped: false } };
  const stage = {
    threeRef: { current: { renderer: { domElement: { parentElement: { contains: (node: unknown) => node === canvas } } } } },
    sectionSettingsRef: settings,
    setSectionSettings: () => undefined,
    layerViewOpenRef: { current: false },
    paintPickRef: { current: null },
    splitActiveRef: { current: split },
    isTypingTarget: () => false,
    isNonTextControl: () => false,
    editorEditKeysHeld: () => false,
    sectionOffsetStepped,
    SECTION_DEPTH_STEP_MM,
    Node: FakeNode,
    window: { addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener), removeEventListener: () => undefined },
    document: { body: { classList: { contains: (name: string) => help && name === "help-mode" } } },
  };
  const code = ts.transpileModule(`(${body})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function(...Object.keys(stage), `return ${code}`)(...Object.values(stage))();
  let taken = false;
  const send = (type: string, event: object) => {
    taken = false;
    listeners.get(type)!({ target: canvas, preventDefault: () => { taken = true; }, stopImmediatePropagation: () => undefined, ...event });
    return { offset: settings.current.offset, taken };
  };
  return { wheel: () => send("wheel", { altKey: true, deltaY: -100, deltaX: 0, deltaMode: 0 }), key: (event: object) => send("keydown", event) };
}

describe("package 125: the keys of the section view", () => {
  it("move the cut with Alt and the wheel, but not while Interactive Help explains the program", () => {
    expect(sectionKeys().wheel()).toEqual({ offset: 11, taken: true });
    expect(sectionKeys({ help: true }).wheel()).toEqual({ offset: 10, taken: false });
  });

  it("move it in the history view and while splitting too, as its panel does there (both set splitActive)", () => {
    expect(sectionKeys({ split: true }).wheel()).toEqual({ offset: 11, taken: true });
    expect(sectionKeys({ split: true }).key({ key: "[" })).toEqual({ offset: 9, taken: true });
  });

  it("leave a key alone that an input method is still putting together", () => {
    expect(sectionKeys().key({ key: "]", keyCode: 221 })).toEqual({ offset: 11, taken: true });
    expect(sectionKeys().key({ key: "]", isComposing: true })).toEqual({ offset: 10, taken: false });
    expect(sectionKeys().key({ key: "]", keyCode: 229 })).toEqual({ offset: 10, taken: false });
  });
});
