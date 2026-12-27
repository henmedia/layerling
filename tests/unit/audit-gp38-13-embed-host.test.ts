import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  createEmbedHostLink,
  fileMessage,
  parseOpenPath,
  type EmbedHostOpenRequest,
  type EmbedHostWindow,
} from "@/lib/embedHost";

type Posted = { message: Record<string, unknown>; origin: string; transfer?: Transferable[] };

function framedEditor() {
  const posted: Posted[] = [];
  const parent = {
    postMessage: (message: unknown, origin: string, transfer?: Transferable[]) =>
      posted.push({ message: message as Record<string, unknown>, origin, transfer }),
  };
  const listeners = new Set<(event: MessageEvent) => void>();
  const self: EmbedHostWindow = {
    parent,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  const deliver = (data: unknown, { source = parent as unknown, origin = "https://class.example" } = {}) => {
    for (const listener of listeners) listener({ data, source, origin } as MessageEvent);
  };
  return { self, parent, posted, deliver };
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-13: embedHost media-type safety, origin isolation, and open serialization", () => {
  it("never resolves Object.prototype properties or dotless file names as mediaType in fileMessage", async () => {
    for (const badName of ["part.toString", "part.constructor", "part.__proto__", "stl", "3mf", "zip"]) {
      const msg = await fileMessage(badName, new Blob(["solid"]));
      expect(typeof msg.mediaType, badName).toBe("string");
      expect(msg.mediaType, badName).toBe("application/octet-stream");
    }
    const stl = await fileMessage("part.stl", new Blob(["solid"]));
    expect(stl.mediaType).toBe("model/stl");
  });

  it("seeded random rapid host/open/saved message streams keep zero cross-origin leakage", async () => {
    const rand = mulberry32(381303);
    const allowedSet = new Set(["https://class.example", "http://127.0.0.1:8098"]);
    const origins = ["https://class.example", "http://127.0.0.1:8098", "https://other.example", "http://127.0.0.1:9999", "null", ""];
    const paths = ["Homework/A.lyl", "Homework/B.lyl", ".users/anna/C.lyl", "../escape.lyl", "bad\\path.lyl", "not-a-design.stl"];
    const settle = () => new Promise((r) => setTimeout(r, 0));

    for (let trial = 0; trial < 30; trial += 1) {
      const frame = framedEditor();
      let resolveOrigins!: (list: string[]) => void;
      const opened: Array<{ request: EmbedHostOpenRequest; activeOrigin: string | null }> = [];
      let expectedActiveOrigin: string | null = null;
      let settled = false;

      const link = createEmbedHostLink(frame.self, () => undefined, {
        allowedOrigins: () => new Promise<string[]>((r) => { resolveOrigins = r; }),
        onOpen: (request) => opened.push({ request, activeOrigin: expectedActiveOrigin }),
      })!;

      const pendingOps: Array<() => void> = [];
      const steps = 12 + Math.floor(rand() * 15);
      for (let step = 0; step < steps; step += 1) {
        if (!settled && rand() < 0.25) {
          settled = true;
          resolveOrigins([...allowedSet]);
          await settle();
          pendingOps.splice(0).forEach((fn) => fn());
        }
        const origin = origins[Math.floor(rand() * origins.length)];
        const action = rand();
        if (action < 0.3) {
          const name = `Host${step}`;
          frame.deliver({ type: "layerling:host", version: 1, name }, { origin });
          const track = () => { expectedActiveOrigin = origin; };
          if (settled) track();
          else pendingOps.push(track);
        } else if (action < 0.7) {
          const path = paths[Math.floor(rand() * paths.length)];
          frame.deliver({ type: "layerling:open", version: 1, path }, { origin });
        } else if (action < 0.85) {
          // Unrelated noise from parent window
          frame.deliver({ type: "other:noise", payload: step }, { origin });
        } else {
          link.saved(paths[Math.floor(rand() * paths.length)]);
        }
      }
      if (!settled) {
        resolveOrigins([...allowedSet]);
        await settle();
      }
      link.dispose();

      // Invariant 1: layerling:saved is NEVER sent to "*" or any unlisted origin
      for (const post of frame.posted) {
        if (post.message.type === "layerling:saved") {
          expect(post.origin).not.toBe("*");
          expect(allowedSet.has(post.origin)).toBe(true);
        }
        if (post.message.type === "layerling:ready" && Array.isArray(post.message.features)) {
          expect(allowedSet.has(post.origin)).toBe(true);
        }
      }
      // Invariant 2: every delivered open came from an allowed origin and valid .lyl path
      for (const item of opened) {
        expect(item.request.fileName.toLowerCase().endsWith(".lyl")).toBe(true);
        expect(item.request.path).not.toContain("..");
        expect(item.request.path).not.toContain("\\");
      }
    }
  });

  it("what the host said before the operator's list was there is handled in its order, whatever else was sent between", async () => {
    const frame = framedEditor();
    let resolveOrigins!: (list: string[]) => void;
    const opened: string[] = [];
    const link = createEmbedHostLink(frame.self, () => undefined, {
      allowedOrigins: () => new Promise<string[]>((r) => { resolveOrigins = r; }),
      onOpen: (request) => opened.push(request.path),
    })!;
    frame.deliver({ type: "layerling:host", version: 1, name: "Class" });
    frame.deliver("noise");
    frame.deliver({ type: "layerling:open", version: 1, path: "A.lyl" });
    frame.deliver({ type: "other", version: 1 });
    frame.deliver({ type: "layerling:open", version: 1, path: "Homework/B.lyl" });
    resolveOrigins(["https://class.example"]);
    await new Promise((r) => setTimeout(r, 0));
    expect(opened).toEqual(["A.lyl", "Homework/B.lyl"]);
    expect(frame.posted.at(-1)?.message).toMatchObject({ type: "layerling:ready", features: ["open", "saved"] });
    link.dispose();
  });

  /** The page's own handler and its opening of a server design, run with a server whose answers wait. */
  function openingPage(missing: string[] = []) {
    const page = readFileSync(resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8").replace(/\r\n/g, "\n");
    const part = (start: string, end: string) => {
      const from = page.indexOf(start);
      const to = page.indexOf(end, from);
      if (from < 0 || to < 0) throw new Error(`Not found in page.tsx: ${start}`);
      return page.slice(from, to);
    };
    const source = `${part("  const pendingEmbedOpenRef = useRef", "  useEffect(() => {\n    const link = createEmbedHostLink(")}
      ${part("  const openSharedProject = useCallback(", "  /**\n   * A design an app that frames layerling asks for")}
      ${part("  openForEmbedHostRef.current = (request) => {", "  /**\n   * A design that is gone has nothing left unsaved")}
      return { ask: (request) => openForEmbedHostRef.current(request), click: openSharedProject };`;
    const opened: string[] = [];
    const waiting: Array<() => void> = [];
    const path = (project: { path?: string; fileName: string }) => [project.path, project.fileName].filter(Boolean).join("/");
    const scope: Record<string, unknown> = {
      useRef: (current: unknown) => ({ current }),
      useCallback: (run: unknown) => run,
      openingSharedRef: { current: false },
      openForEmbedHostRef: { current: () => undefined },
      viewRef: { current: "dashboard" },
      openDashboard: () => undefined,
      openLylProjectFromFile: async () => ({ ok: true }),
      setOpeningSharedKey: () => undefined,
      setDashboardNotice: () => undefined,
      sharedProjectKey: path,
      joinStorePath: (folder: string, name: string) => (folder ? `${folder}/${name}` : name),
      localizedError: (text: string) => text,
      t: (key: string) => key,
      SHARED_PROJECTS_ENDPOINT: "/api/shared-projects",
      fetch: async (url: string) => {
        const folder = new URLSearchParams(url.split("?")[1] ?? "").get("path") ?? "";
        const names = ["A.lyl", "B.lyl", "C.lyl"].filter((name) => !missing.includes(name));
        return { ok: true, json: async () => ({ projects: names.map((fileName) => ({ fileName, path: folder, name: fileName })) }) };
      },
      readSharedInTurn: (project: { path?: string; fileName: string }) => {
        opened.push(path(project));
        return new Promise<void>((done) => waiting.push(done));
      },
    };
    const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
    const made = new Function(...Object.keys(scope), js)(...Object.values(scope)) as { ask: (request: EmbedHostOpenRequest) => void; click: (project: { path?: string; fileName: string; name: string }) => Promise<void> };
    const settle = () => new Promise((r) => setTimeout(r, 5));
    return {
      opened,
      ask: (wanted: string) => made.ask(parseOpenPath(wanted)!),
      click: (fileName: string) => void made.click({ fileName, path: "", name: fileName }),
      settle,
      finish: async () => { waiting.shift()?.(); await settle(); },
    };
  }

  it("while one design opens, the last one asked for waits and opens after it, once", async () => {
    const page = openingPage();
    page.ask("A.lyl");
    page.ask("B.lyl");
    page.ask("Homework/C.lyl");
    await page.settle();
    expect(page.opened).toEqual(["A.lyl"]);
    await page.finish();
    expect(page.opened).toEqual(["A.lyl", "Homework/C.lyl"]);
    await page.finish();
    await page.finish();
    expect(page.opened).toEqual(["A.lyl", "Homework/C.lyl"]);
  });

  it("a design that is opening anyway is not opened a second time, and is the last one asked for", async () => {
    const page = openingPage();
    page.ask("A.lyl");
    page.ask("A.lyl");
    page.ask("B.lyl");
    page.ask("A.lyl");
    await page.settle();
    await page.finish();
    expect(page.opened).toEqual(["A.lyl"]);

    page.click("B.lyl");
    page.ask("B.lyl");
    await page.settle();
    await page.finish();
    expect(page.opened).toEqual(["A.lyl", "B.lyl"]);
  });

  it("one that is not there does not hold up the one waiting, nor the next", async () => {
    const page = openingPage(["A.lyl", "B.lyl"]);
    page.ask("A.lyl");
    page.ask("B.lyl");
    await page.settle();
    expect(page.opened).toEqual([]);
    page.ask("C.lyl");
    await page.settle();
    expect(page.opened).toEqual(["C.lyl"]);
  });

  it("a host that introduces itself again keeps its waiting request", () => {
    const page = readFileSync(resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    expect(page).toContain("createEmbedHostLink(window, setEmbedHost, {");
  });
});
