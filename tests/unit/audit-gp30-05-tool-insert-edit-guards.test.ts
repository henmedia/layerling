// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { t } from "@/lib/i18n";
import { normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type ToolInsertRecord } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

const SAMPLE_RECORD: ToolInsertRecord = {
  settings: normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, pocketDepth: 10 }),
  pockets: {
    rings: [{ nodes: [{ x: 10, y: 10, corner: true }, { x: 50, y: 10, corner: true }, { x: 50, y: 30, corner: true }, { x: 10, y: 30, corner: true }] }],
    box: { minX: 10, minY: 10, maxX: 50, maxY: 30 },
  },
};

describe("Audit gp30-05: tool insert edit lock guard and edit-session cleanup", () => {
  it("keeps ToolInsertPanel in update mode when editing prop turns null after target removal", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });
    const onCreate = async () => {
      throw new Error(t("toolInsert.editGone"));
    };
    act(() => {
      root.render(createElement(ToolInsertPanel, {
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        editing: { id: "ins-1", record: SAMPLE_RECORD },
        onClose: () => {},
        onCreate,
      }));
    });
    const okBtn = host.querySelector<HTMLButtonElement>('[data-testid="tool-insert-ok"]')!;
    expect(okBtn.textContent).toBe(t("toolInsert.update"));

    // Target removed while panel stays open: button stays "Update", does not flip to "Create"
    act(() => {
      root.render(createElement(ToolInsertPanel, {
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        editing: null,
        onClose: () => {},
        onCreate,
      }));
    });
    expect(okBtn.textContent).toBe(t("toolInsert.update"));
  });

  it("clears toolInsertEditId on close, guards bodyLocked in updateToolInsert, and keeps edit key stable", () => {
    const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    const closeAt = editor.indexOf("if (!toolInsertPanelOpen) {");
    expect(closeAt).toBeGreaterThan(-1);
    const closeBlock = editor.slice(closeAt, editor.indexOf("}, [toolInsertPanelOpen]);", closeAt));
    expect(closeBlock).toContain("setToolInsertEditId(null);");

    const updateAt = editor.indexOf("const updateToolInsert = useCallback(");
    expect(updateAt).toBeGreaterThan(-1);
    const updateBlock = editor.slice(updateAt, editor.indexOf("const toolInsertEditing = useMemo(", updateAt));
    expect(updateBlock).toContain("if (bodyLocked(current)) throw new Error(bodyLockRefusalMessage([current]));");
    expect(updateBlock).toContain("if (bodyLocked(target)) throw new Error(bodyLockRefusalMessage([target]));");
    expect(updateBlock).toContain("if (!commitShapes(");

    const memoAt = editor.indexOf("const toolInsertEditing = useMemo(");
    const memoBlock = editor.slice(memoAt, editor.indexOf("const toolInsertControls = useMemo(", memoAt));
    expect(memoBlock).toContain("!toolInsertPanelOpen || !toolInsertEditId");

    const panelAt = editor.indexOf("<ToolInsertPanel");
    const panelBlock = editor.slice(panelAt, editor.indexOf("/>", panelAt));
    expect(panelBlock).toContain('key={toolInsertEditId ?? "new"}');
    expect(panelBlock).toContain("onCreate={toolInsertEditId ? updateToolInsert : createToolInsert}");
  });
});
