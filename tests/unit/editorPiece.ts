import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

/** The editor's own source from `start` up to `end`, which must follow it. */
export function editorSource(start: string, end: string): string {
  const from = editor.indexOf(start);
  const to = from < 0 ? -1 : editor.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Not found in LayerlingEditor.tsx: ${from < 0 ? start : end}`);
  return editor.slice(from, to);
}

/**
 * Runs a piece of the editor (refs, states, callbacks and effects, whole statements) as a small component of its own:
 * `scope` gives the names the piece uses from outside, read anew at every render, and `result` what it hands out. An
 * effect runs when one of the dependencies the source names has changed, a state that is set renders again.
 */
export function editorPiece<T = void>(source: string, scope: () => Record<string, unknown>, result = "undefined") {
  const js = ts.transpileModule(`${source}\n;return (${result});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  const kept: unknown[] = [];
  let at = 0;
  let queued = false;
  let effects: Array<() => void> = [];
  const slot = <V,>(make: () => V): V => {
    const index = at++;
    if (!(index in kept)) kept[index] = make();
    return kept[index] as V;
  };
  const hooks = {
    useRef: (initial: unknown) => slot(() => ({ current: initial })),
    useCallback: (run: unknown) => run,
    useState: (initial: unknown) => {
      const box = slot(() => ({ value: initial }));
      return [box.value, (next: unknown) => {
        const value = typeof next === "function" ? (next as (current: unknown) => unknown)(box.value) : next;
        if (Object.is(value, box.value)) return;
        box.value = value;
        if (queued) return;
        queued = true;
        setTimeout(() => { queued = false; render(); }, 0);
      }];
    },
    useEffect: (run: () => void, deps: unknown[]) => {
      const last = slot<{ deps: unknown[] | null }>(() => ({ deps: null }));
      if (last.deps && last.deps.every((value, index) => Object.is(value, deps[index]))) return;
      last.deps = deps;
      effects.push(run);
    },
  };
  function render(): T {
    at = 0;
    effects = [];
    const names = { ...hooks, ...scope() };
    const made = new Function(...Object.keys(names), js)(...Object.values(names)) as T;
    effects.forEach((run) => run());
    return made;
  }
  return render;
}
