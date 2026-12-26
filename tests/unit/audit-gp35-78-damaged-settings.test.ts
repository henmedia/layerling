// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MyShapesSection } from "@/components/workplane/MyShapesSection";
import { readClearanceSettings } from "@/lib/clearanceCheck";
import { EDGE_MODIFIER_SETTINGS_KEY, readEdgeModifierSettings, rememberEdgeModifierSetting } from "@/lib/edgeModifierMemory";
import { readLayerCheckSettings } from "@/lib/layerCheckSettings";
import { readSupportRibSettings } from "@/lib/supportRib";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  window.localStorage.clear();
});

describe("Audit gp35-78: damaged localStorage values fall back cleanly in isolation", () => {
  it("falls back to printer play when stored clearance threshold is damaged while keeping valid splitParts", () => {
    window.localStorage.setItem("layerling.clearanceCheck", JSON.stringify({ threshold: "bad", splitParts: false }));
    expect(readClearanceSettings(0.25)).toEqual({ threshold: 0.25, splitParts: false });

    window.localStorage.setItem("layerling.clearanceCheck", "[]");
    expect(readClearanceSettings(0.25)).toEqual({ threshold: 0.25, splitParts: true });
  });

  it("keeps caller nozzle fallback when layerCheck storage holds a JSON array or damaged nozzle", () => {
    window.localStorage.setItem("layerling.layerCheck", "[]");
    expect(readLayerCheckSettings(0.6).nozzle).toBe(0.6);

    window.localStorage.setItem("layerling.layerCheck", JSON.stringify({ nozzle: "bad", layerHeight: 0.3 }));
    const parsed = readLayerCheckSettings(0.6);
    expect(parsed.nozzle).toBe(0.6);
    expect(parsed.layerHeight).toBe(0.3);
  });

  it("keeps fallbackNozzle when supportRib storage holds a JSON array or damaged nozzle", () => {
    window.localStorage.setItem("layerling.supportRib", "[]");
    expect(readSupportRibSettings(0.6).nozzle).toBe(0.6);

    window.localStorage.setItem("layerling.supportRib", JSON.stringify({ nozzle: "bad", bridgeSpacing: 20 }));
    const parsed = readSupportRibSettings(0.6);
    expect(parsed.nozzle).toBe(0.6);
    expect(parsed.bridgeSpacing).toBe(20);
  });

  it("does not turn a stored JSON array into numeric keys when saving edgeModifier settings", () => {
    window.localStorage.setItem(EDGE_MODIFIER_SETTINGS_KEY, "[1,2,3]");
    expect(readEdgeModifierSettings("fillet")).toEqual({});
    rememberEdgeModifierSetting("fillet", { amount: 2 });
    const raw = JSON.parse(window.localStorage.getItem(EDGE_MODIFIER_SETTINGS_KEY) || "{}");
    expect(raw).toEqual({ fillet: { amount: 2 } });
  });

  it("still reads custom-shape sort order when layerling.myShapesOpenFolders contains broken JSON", () => {
    window.localStorage.setItem("layerling.myShapesOpenFolders", "{broken");
    window.localStorage.setItem("layerling.myShapesOrder", "name");
    window.localStorage.setItem("layerling.myShapesCollapsed", "false");

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);
    try {
      act(() => {
        root.render(
          React.createElement(MyShapesSection, {
            shapes: [
              { id: "1", name: "Zebra", thumbnail: "", location: "browser", folderId: null },
              { id: "2", name: "Alpha", thumbnail: "", location: "browser", folderId: null },
            ],
            folders: [],
            serverAvailable: false,
            canSave: false,
            defaultName: "Shape",
            onInsert: () => {},
            onSave: async () => true,
            onRename: () => {},
            onDelete: () => {},
            onMoveToServer: () => {},
            onMoveToFolder: () => {},
            onCreateFolder: async () => null,
            onRenameFolder: async () => null,
            onDeleteFolder: () => {},
            onBackup: () => {},
            onLoad: () => {},
            onShown: () => {},
            onDragDone: () => {},
          }),
        );
      });
      const labels = [...container.querySelectorAll<HTMLButtonElement>(".my-shape-item")].map((b) => b.getAttribute("aria-label"));
      expect(labels).toEqual(["Alpha", "Zebra"]);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
