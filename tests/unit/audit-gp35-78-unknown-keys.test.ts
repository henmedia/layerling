// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { writeClearanceSettings } from "@/lib/clearanceCheck";
import { EDGE_MODIFIER_SETTINGS_KEY, rememberEdgeModifierSetting } from "@/lib/edgeModifierMemory";
import { FAVORITE_TOOLS_STORAGE_KEY, forgetFavoriteToolsCache, writeFavoriteTools } from "@/lib/favoriteTools";
import { FILE_BACKUP_SETTINGS_STORAGE_KEY } from "@/lib/fileBackupRules";
import { writeFileBackupSettings } from "@/lib/fileBackups";
import { readLayerCheckSettings, writeLayerCheckSettings } from "@/lib/layerCheckSettings";
import { readMoldSettings, writeMoldSettings } from "@/lib/moldSettings";
import { readPrintCheckSettings, writePrintCheckSettings } from "@/lib/printCheck";
import { rememberSketchCornerSize, SKETCH_CORNER_STORAGE_KEY } from "@/lib/sketchCornerMemory";
import { readSpaceMouseInvert, saveSpaceMouseInvert } from "@/lib/spaceMouse";
import { rememberSplitConnectors, SPLIT_CONNECTORS_STORAGE_KEY } from "@/lib/splitConnectorMemory";
import { readStencilBridgeToolSettings, writeStencilBridgeToolSettings } from "@/lib/stencilBridgeTool";
import { readSupportRibSettings, writeSupportRibSettings } from "@/lib/supportRib";
import { forgetViewBarsCache, VIEW_BARS_STORAGE_KEY, writeViewBars } from "@/lib/viewBars";
import { storeViewHabits, VIEW_HABITS_STORAGE_KEY } from "@/lib/viewHabits";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  saveShapeDefaultsForNewDesigns,
  saveWorkspaceDefault,
  WORKSPACE_DEFAULT_STORAGE_KEY,
} from "@/lib/workplaneSettings";

afterEach(() => {
  window.localStorage.clear();
  forgetFavoriteToolsCache();
  forgetViewBarsCache();
});

describe("Audit gp35-78: unknown keys from a newer version are kept when writing settings", () => {
  it("preserves unknown top-level, workspace, and shapeCustomizations keys in workspace default", () => {
    window.localStorage.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, JSON.stringify({
      futureTop: 123,
      workspace: {
        width: 250,
        futureWsKey: "keep-me",
        shapeCustomizations: {
          box: { height: 30, futureField: 7 },
          futureShape: { a: 1 },
        },
      },
      snap: "0.5 mm",
    }));

    saveShapeDefaultsForNewDesigns("cylinder", { color: "#112233" });
    const raw = JSON.parse(window.localStorage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY) || "{}");
    expect(raw.futureTop).toBe(123);
    expect(raw.workspace.futureWsKey).toBe("keep-me");
    expect(raw.workspace.shapeCustomizations.box).toEqual({ height: 30, futureField: 7 });
    expect(raw.workspace.shapeCustomizations.cylinder).toEqual({ color: "#112233" });
    expect(raw.workspace.shapeCustomizations.futureShape).toEqual({ a: 1 });

    // Resetting box removes box without losing futureShape or futureWsKey.
    saveShapeDefaultsForNewDesigns("box", null);
    const afterReset = JSON.parse(window.localStorage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY) || "{}");
    expect(afterReset.workspace.shapeCustomizations.box).toBeUndefined();
    expect(afterReset.workspace.shapeCustomizations.futureShape).toEqual({ a: 1 });
    expect(afterReset.workspace.futureWsKey).toBe("keep-me");

    // Plain saveWorkspaceDefault also preserves unknown keys while stripping design-local plates.
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 300, plates: ["P1"] }, "1.0 mm");
    const afterSave = JSON.parse(window.localStorage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY) || "{}");
    expect(afterSave.futureTop).toBe(123);
    expect(afterSave.workspace.futureWsKey).toBe("keep-me");
    expect(afterSave.workspace.plates).toBeUndefined();
  });

  it("preserves unknown keys in viewHabits and browser UI setting objects", () => {
    window.localStorage.setItem(VIEW_HABITS_STORAGE_KEY, JSON.stringify({ flushFaces: "calm", futureHabit: true }));
    storeViewHabits({ viewCubeSideLock: true });
    expect(JSON.parse(window.localStorage.getItem(VIEW_HABITS_STORAGE_KEY) || "{}")).toEqual({
      flushFaces: "calm",
      viewCubeSideLock: true,
      futureHabit: true,
    });

    window.localStorage.setItem(VIEW_BARS_STORAGE_KEY, JSON.stringify({ viewBar: true, measureBar: false, futureBar: true }));
    writeViewBars({ viewBar: true, measureBar: true });
    expect(JSON.parse(window.localStorage.getItem(VIEW_BARS_STORAGE_KEY) || "{}")).toEqual({
      viewBar: true,
      measureBar: true,
      futureBar: true,
    });

    window.localStorage.setItem(FAVORITE_TOOLS_STORAGE_KEY, JSON.stringify({ ids: ["export"], floating: false, columns: 0, collapsed: false, futureFav: 1 }));
    writeFavoriteTools({ ids: [], floating: false, columns: 0, collapsed: false });
    expect(JSON.parse(window.localStorage.getItem(FAVORITE_TOOLS_STORAGE_KEY) || "{}")).toEqual({
      ids: [],
      floating: false,
      columns: 0,
      collapsed: false,
      futureFav: 1,
    });

    window.localStorage.setItem(FILE_BACKUP_SETTINGS_STORAGE_KEY, JSON.stringify({ snapshotMinutes: 5, reminderDays: 14, folderHandle: "secret", futureBackup: true }));
    writeFileBackupSettings({ snapshotMinutes: 15, reminderDays: 14 });
    expect(JSON.parse(window.localStorage.getItem(FILE_BACKUP_SETTINGS_STORAGE_KEY) || "{}")).toEqual({
      snapshotMinutes: 15,
      reminderDays: 14,
      futureBackup: true,
    });

    window.localStorage.setItem("layerling.spaceMouseInvert", JSON.stringify({ shift: true, lift: false, zoom: false, tilt: false, twist: false, futureAxis: true }));
    saveSpaceMouseInvert({ ...readSpaceMouseInvert("hid"), lift: true }, "hid");
    expect(JSON.parse(window.localStorage.getItem("layerling.spaceMouseInvert") || "{}").futureAxis).toBe(true);
  });

  it("preserves unknown keys in tool panel settings when updating known settings", () => {
    window.localStorage.setItem("layerling.clearanceCheck", JSON.stringify({ threshold: 0.3, futureKey: "v2" }));
    writeClearanceSettings({ splitParts: false });
    expect(JSON.parse(window.localStorage.getItem("layerling.clearanceCheck") || "{}")).toEqual({
      threshold: 0.3,
      splitParts: false,
      futureKey: "v2",
    });

    window.localStorage.setItem(EDGE_MODIFIER_SETTINGS_KEY, JSON.stringify({ fillet: { amount: 2, futureOpt: 9 }, futureTool: { x: 1 } }));
    rememberEdgeModifierSetting("fillet", { sharpAngle: 35 });
    expect(JSON.parse(window.localStorage.getItem(EDGE_MODIFIER_SETTINGS_KEY) || "{}")).toEqual({
      fillet: { amount: 2, sharpAngle: 35, futureOpt: 9 },
      futureTool: { x: 1 },
    });

    window.localStorage.setItem(SPLIT_CONNECTORS_STORAGE_KEY, JSON.stringify({ diameter: 4, futureConn: "snap" }));
    rememberSplitConnectors({ depth: 6 });
    expect(JSON.parse(window.localStorage.getItem(SPLIT_CONNECTORS_STORAGE_KEY) || "{}")).toEqual({
      diameter: 4,
      depth: 6,
      futureConn: "snap",
    });

    window.localStorage.setItem(SKETCH_CORNER_STORAGE_KEY, JSON.stringify({ fillet: 3, futureBevel: 5 }));
    rememberSketchCornerSize("chamfer", 4);
    expect(JSON.parse(window.localStorage.getItem(SKETCH_CORNER_STORAGE_KEY) || "{}")).toEqual({
      fillet: 3,
      chamfer: 4,
      futureBevel: 5,
    });

    window.localStorage.setItem("layerling.layerCheck", JSON.stringify({ nozzle: 0.6, futureFlag: true }));
    writeLayerCheckSettings(readLayerCheckSettings());
    expect(JSON.parse(window.localStorage.getItem("layerling.layerCheck") || "{}").futureFlag).toBe(true);

    window.localStorage.setItem("layerling.moldTool", JSON.stringify({ wall: 4, ventsOff: [1], futureMold: "twoPart" }));
    writeMoldSettings(readMoldSettings());
    const storedMold = JSON.parse(window.localStorage.getItem("layerling.moldTool") || "{}");
    expect(storedMold.futureMold).toBe("twoPart");
    expect(storedMold.ventsOff).toBeUndefined();

    // Unsafe prototype keys are never copied over as unknown keys.
    window.localStorage.setItem("layerling.printCheck", '{"nozzle":0.6,"__proto__":{"polluted":true},"futureCheck":true}');
    writePrintCheckSettings(readPrintCheckSettings());
    const storedPrint = JSON.parse(window.localStorage.getItem("layerling.printCheck") || "{}");
    expect(storedPrint.futureCheck).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(storedPrint, "__proto__")).toBe(false);

    window.localStorage.setItem("layerling.stencilBridgeTool", JSON.stringify({ width: 3, futureBridge: 2 }));
    writeStencilBridgeToolSettings(readStencilBridgeToolSettings());
    expect(JSON.parse(window.localStorage.getItem("layerling.stencilBridgeTool") || "{}").futureBridge).toBe(2);

    window.localStorage.setItem("layerling.supportRib", JSON.stringify({ nozzle: 0.6, futureRib: 4 }));
    writeSupportRibSettings(readSupportRibSettings());
    expect(JSON.parse(window.localStorage.getItem("layerling.supportRib") || "{}").futureRib).toBe(4);
  });
});
