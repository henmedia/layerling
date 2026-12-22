// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { TOOL_INSERT_DEFAULTS, type PocketOutline, type ToolInsertRecord, type ToolInsertSettings } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.useRealTimers();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  const unmount = () => {
    act(() => root.unmount());
    host.remove();
  };
  cleanups.push(unmount);
  return { host, unmount };
}

function makeSvgFile(name: string, rectWidth: number, rectHeight: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" width="120mm" height="60mm"><rect x="10" y="10" width="${rectWidth}" height="${rectHeight}" fill="#000"/></svg>`;
  const file = new File([svg], name, { type: "image/svg+xml" });
  Object.defineProperty(file, "text", { value: async () => svg });
  return file;
}

async function chooseAndCreate(host: HTMLElement, file: File) {
  const fileInput = host.querySelector<HTMLInputElement>('[data-testid="tool-insert-file"]')!;
  Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
  await act(async () => {
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    await Promise.resolve();
    await Promise.resolve();
  });
  await act(async () => {
    vi.advanceTimersByTime(150);
  });
  const okBtn = host.querySelector<HTMLButtonElement>('[data-testid="tool-insert-ok"]')!;
  expect(okBtn.disabled).toBe(false);
  await act(async () => {
    okBtn.click();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("Audit gp30-05: ToolInsertPanel chosenFor scopes by project and pocket outline", () => {
  it("does not leak a remembered source across projects or load stale Undo sources", async () => {
    vi.useFakeTimers();

    // 1. Create insert "ins-1" in project A from tools-a.svg
    let recordA!: ToolInsertRecord;
    const createInA = vi.fn(async (pockets: PocketOutline, settings: ToolInsertSettings) => {
      recordA = { pockets, settings };
      return "ins-1";
    });
    const first = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "proj-a",
      onClose: () => {},
      onCreate: createInA,
    }));
    await chooseAndCreate(first.host, makeSvgFile("tools-a.svg", 80, 20));
    expect(createInA).toHaveBeenCalledTimes(1);
    first.unmount();

    // 2. Control: reopening "ins-1" in the SAME project with the SAME record restores tools-a.svg
    const sameProject = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "proj-a",
      editing: { id: "ins-1", record: recordA },
      onClose: () => {},
      onCreate: async () => "ins-1",
    }));
    expect(sameProject.host.querySelector('[data-testid="tool-insert-kept-pockets"]')).toBeNull();
    expect(sameProject.host.textContent).toContain("tools-a.svg");
    sameProject.unmount();

    // 3. Cross-project leak check: another project with the same shape id must NOT inherit proj-a's file
    const otherProject = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "proj-b",
      editing: { id: "ins-1", record: recordA },
      onClose: () => {},
      onCreate: async () => "ins-1",
    }));
    expect(otherProject.host.querySelector('[data-testid="tool-insert-kept-pockets"]')).not.toBeNull();
    expect(otherProject.host.textContent).not.toContain("tools-a.svg");
    otherProject.unmount();

    // 4. 1-step Undo: replace with tools-b.svg, then Undo back to recordA -> restores tools-a.svg, NOT tools-b.svg
    let latestRecord = recordA;
    const editB = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "proj-a",
      editing: { id: "ins-1", record: recordA },
      onClose: () => {},
      onCreate: async (pockets: PocketOutline, settings: ToolInsertSettings) => {
        latestRecord = { pockets, settings };
        return "ins-1";
      },
    }));
    await chooseAndCreate(editB.host, makeSvgFile("tools-b.svg", 60, 25));
    editB.unmount();

    const afterOneUndo = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "proj-a",
      editing: { id: "ins-1", record: recordA },
      onClose: () => {},
      onCreate: async () => "ins-1",
    }));
    expect(afterOneUndo.host.textContent).toContain("tools-a.svg");
    expect(afterOneUndo.host.textContent).not.toContain("tools-b.svg");
    afterOneUndo.unmount();

    // 5. Evicted Undo: edit 3 more times (evicting tools-a.svg), then Undo back to recordA -> kept pockets, NOT tools-e.svg
    for (const [name, w] of [["tools-c.svg", 50], ["tools-d.svg", 40], ["tools-e.svg", 30]] as const) {
      const editRun = mount(createElement(ToolInsertPanel, {
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        projectId: "proj-a",
        editing: { id: "ins-1", record: latestRecord },
        onClose: () => {},
        onCreate: async (pockets: PocketOutline, settings: ToolInsertSettings) => {
          latestRecord = { pockets, settings };
          return "ins-1";
        },
      }));
      await chooseAndCreate(editRun.host, makeSvgFile(name, w, 25));
      editRun.unmount();
    }

    const afterEvictedUndo = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "proj-a",
      editing: { id: "ins-1", record: { ...recordA, settings: { ...TOOL_INSERT_DEFAULTS, ...recordA.settings } } },
      onClose: () => {},
      onCreate: async () => "ins-1",
    }));
    expect(afterEvictedUndo.host.textContent).not.toContain("tools-e.svg");
    expect(afterEvictedUndo.host.querySelector('[data-testid="tool-insert-kept-pockets"]')).not.toBeNull();
    afterEvictedUndo.unmount();
  });

  it("wires projectId from LayerlingEditor into ToolInsertPanel", () => {
    const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const panelAt = editor.indexOf("<ToolInsertPanel");
    expect(panelAt).toBeGreaterThan(-1);
    const snippet = editor.slice(panelAt, editor.indexOf("/>", panelAt));
    expect(snippet).toContain("projectId={projectId ?? null}");
  });
});
