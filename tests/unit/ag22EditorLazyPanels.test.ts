// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { act, createElement, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lazyPanel, loadProgramPart } from "@/lib/lazyPanel";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SRC = join(process.cwd(), "apps/web/src");

/** The modules a file loads at once: its static imports and re-exports, those of types alone left out. */
function staticImports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const found: string[] = [];
  for (const match of text.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^;]*?)\s+from\s+["']([^"']+)["']/gms)) {
    if (match[1]) continue;
    const names = match[2].trim();
    if (names.startsWith("{") && names.endsWith("}")) {
      const parts = names.slice(1, -1).split(",").map((part) => part.trim()).filter(Boolean);
      if (parts.length > 0 && parts.every((part) => part.startsWith("type "))) continue;
    }
    found.push(match[3]);
  }
  for (const match of text.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) found.push(match[1]);
  return found;
}

function resolveModule(spec: string, from: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(candidate) && /\.(ts|tsx|mjs|js)$/.test(candidate)) return normalize(candidate);
  }
  return null;
}

/** Every module of the app the editor loads with itself, with the module that brought it. */
function editorModules() {
  const entry = normalize(join(SRC, "components/LayerlingEditor.tsx"));
  const broughtBy = new Map<string, string | null>([[entry, null]]);
  const queue = [entry];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const spec of staticImports(current)) {
      const target = resolveModule(spec, current);
      if (target && !broughtBy.has(target)) {
        broughtBy.set(target, current);
        queue.push(target);
      }
    }
  }
  return broughtBy;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("what the editor loads with itself (Antigravity round 22)", () => {
  const modules = editorModules();
  const chain = (file: string) => {
    const steps: string[] = [];
    for (let step: string | null | undefined = file; step; step = modules.get(step)) steps.push(step.slice(SRC.length + 1).replace(/\\/g, "/"));
    return steps.join(" <- ");
  };

  it("leaves the panels and windows shown only while open, and the writers and readers of files, to when they are used", () => {
    const later = [
      "components/SketchWorkspace.tsx",
      "components/workplane/WorkspaceSettingsModal.tsx",
      "components/workplane/TopActionPanel.tsx",
      "components/workplane/ObjectListPanel.tsx",
      "components/workplane/LidPanel.tsx",
      "components/workplane/ShellPanel.tsx",
      "components/workplane/SplitPanel.tsx",
      "components/workplane/HolePatternPanel.tsx",
      "components/workplane/ShortcutsModal.tsx",
      "components/workplane/ToolInsertPanel.tsx",
      "components/workplane/EdgeModifierPanel.tsx",
      "components/workplane/MoldPanel.tsx",
      "components/workplane/MeshSimplifyPanel.tsx",
      "components/workplane/HistoryViewOverlay.tsx",
      "components/workplane/LayerCheckPanel.tsx",
      "components/workplane/PrintCheckPanel.tsx",
      "components/workplane/ScalePercentPanel.tsx",
      "components/workplane/ClearancePanel.tsx",
      "components/workplane/FontManagerPanel.tsx",
      "components/workplane/CookieCutterPanel.tsx",
      "components/FileBackupsDialog.tsx",
      "components/InteractiveHelp.tsx",
      "components/workplane/GuideModal.tsx",
      "components/workplane/WhatsNewWindow.tsx",
      "components/workplane/AttachmentViewer.tsx",
      "lib/modelImport.ts",
      "lib/svgExport.ts",
      "lib/threemfExport.ts",
      "lib/projectBackup.ts",
    ];
    const loaded = later.filter((file) => modules.has(normalize(join(SRC, file)))).map((file) => chain(normalize(join(SRC, file))));
    expect(loaded).toEqual([]);
  });

  it("keeps no re-export of the model readers that nothing reads", () => {
    const editor = readFileSync(join(SRC, "components/LayerlingEditor.tsx"), "utf8");
    expect(editor).not.toMatch(/export \{ importedShapeFrom/);
  });
});

describe("a panel whose code comes when it is opened", () => {
  function mount(element: ReturnType<typeof createElement>) {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(element));
    return { host, root };
  }
  const settle = async () => {
    for (let i = 0; i < 5; i += 1) await act(async () => await Promise.resolve());
  };
  const Panel: ComponentType<{ label: string; onClose?: () => void }> = ({ label }) => createElement("p", { className: "panel" }, label);

  it("shows the panel once its code is there, and at once when it is opened again", async () => {
    const load = vi.fn(async () => Panel);
    const Lazy = lazyPanel(load);
    const first = mount(createElement(Lazy, { label: "one" }));
    expect(first.host.textContent).toBe("");
    await settle();
    expect(first.host.querySelector(".panel")?.textContent).toBe("one");
    act(() => first.root.unmount());
    const again = mount(createElement(Lazy, { label: "two" }));
    // Loaded before: no empty moment and no second request.
    expect(again.host.querySelector(".panel")?.textContent).toBe("two");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("asks once more when the first request fails", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("Loading chunk 12 failed")).mockResolvedValueOnce(Panel);
    const Lazy = lazyPanel(load as () => Promise<typeof Panel>);
    const { host } = mount(createElement(Lazy, { label: "back" }));
    await settle();
    expect(host.querySelector(".panel")?.textContent).toBe("back");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shows a notice in its place when it does not load, tells the page, closes and tries again", async () => {
    const heard = vi.fn();
    window.addEventListener(PROGRAM_FILE_MISSING_EVENT, heard);
    let fail = true;
    const load = vi.fn(async () => {
      if (fail) throw new Error("Loading chunk 12 failed");
      return Panel;
    });
    const onClose = vi.fn();
    const Lazy = lazyPanel(load);
    const { host } = mount(createElement(Lazy, { label: "late", onClose }));
    await settle();
    const notice = host.querySelector(".lazy-panel-failed");
    expect(notice?.getAttribute("role")).toBe("alert");
    expect(load).toHaveBeenCalledTimes(2);
    expect(heard).toHaveBeenCalledTimes(1);
    const buttons = [...host.querySelectorAll("button")];
    expect(buttons).toHaveLength(2);
    act(() => buttons[0].click());
    expect(onClose).toHaveBeenCalledTimes(1);
    fail = false;
    act(() => buttons[1].click());
    await settle();
    expect(host.querySelector(".panel")?.textContent).toBe("late");
    window.removeEventListener(PROGRAM_FILE_MISSING_EVENT, heard);
  });

  it("puts a panel's own notice in its place where it has one", async () => {
    const Failed: ComponentType<{ label: string }> = ({ label }) => createElement("em", null, `no ${label}`);
    const Lazy = lazyPanel<{ label: string }>(async () => {
      throw new Error("offline");
    }, Failed);
    const { host } = mount(createElement(Lazy, { label: "view" }));
    await settle();
    expect(host.querySelector("em")?.textContent).toBe("no view");
  });
});

describe("code loaded when it is used", () => {
  it("asks once more, and tells the page when it does not come", async () => {
    const heard = vi.fn();
    window.addEventListener(PROGRAM_FILE_MISSING_EVENT, heard);
    const flaky = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ ok: true });
    await expect(loadProgramPart(flaky as () => Promise<{ ok: boolean }>)).resolves.toEqual({ ok: true });
    expect(heard).not.toHaveBeenCalled();
    await expect(loadProgramPart(() => Promise.reject(new Error("gone")))).rejects.toThrow("gone");
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(PROGRAM_FILE_MISSING_EVENT, heard);
  });
});
