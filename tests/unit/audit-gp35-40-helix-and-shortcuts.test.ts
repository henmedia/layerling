// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ShortcutsModal } from "@/components/workplane/ShortcutsModal";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { expandShortcutCombo } from "@/lib/customShortcuts";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ROOT = path.resolve(__dirname, "../..");
const RAW_HELIX_ERROR = "This revolved body is a helix and only a mesh; it has no exact body for this tool";
const RAW_OLD_REVOLVE_ERROR = "This revolved body is a mesh from an older layerling; open Edit sketch and finish it again to make it exact";

describe("Audit gp35-40: helix mesh error and new wheel shortcuts", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(async () => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    await setLanguage("en");
  });

  it("checks for a helix (pitch > 0) before the older-revolve check in LayerlingEditor", () => {
    const src = readFileSync(path.join(ROOT, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const helixPos = src.indexOf("This revolved body is a helix and only a mesh");
    const oldRevolvePos = src.indexOf("This revolved body is a mesh from an older layerling");
    expect(helixPos).toBeGreaterThan(-1);
    expect(oldRevolvePos).toBeGreaterThan(helixPos);
    const guardSlice = src.slice(Math.max(0, helixPos - 260), helixPos);
    expect(guardSlice).toContain('sketchOperation === "revolve"');
    expect(guardSlice).toContain("sketchRevolve?.pitch");
  });

  it("maps the raw helix error to edge.errorHelixMesh in EN and DE without changing old revolve errors", async () => {
    for (const lang of ["en", "de"] as const) {
      await setLanguage(lang);
      expect(cadModifierUserErrorMessage(RAW_HELIX_ERROR)).toBe(t("edge.errorHelixMesh"));
      expect(localizedError(RAW_HELIX_ERROR)).toBe(t("edge.errorHelixMesh"));
      expect(cadModifierUserErrorMessage(RAW_HELIX_ERROR)).not.toBe(t("edge.errorOldRevolve"));
      expect(cadModifierUserErrorMessage(RAW_OLD_REVOLVE_ERROR)).toBe(t("edge.errorOldRevolve"));
    }
  });

  it("renders shortcuts.dragWheel in 3D and sketch modes and Z+Wheel properly in sketch mode", async () => {
    const mount = (sketchMode: boolean) => {
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      act(() => root!.render(createElement(ShortcutsModal, { sketchMode, onClose: () => {} })));
    };

    mount(false);
    const rows3d = [...container!.querySelectorAll(".shortcuts-modal-body .shortcuts-row dt")].map((el) => el.textContent);
    expect(rows3d).toContain(t("shortcuts.dragWheel"));
    expect(rows3d).not.toContain(t("shortcuts.sketchZWheel"));

    act(() => root?.unmount());
    container?.remove();

    await setLanguage("de");
    mount(true);
    const rowsSketch = [...container!.querySelectorAll(".shortcuts-modal-body .shortcuts-row")];
    const zRow = rowsSketch.find((row) => row.querySelector("dt")?.textContent === t("shortcuts.sketchZWheel"));
    expect(zRow).toBeTruthy();
    const kbds = [...zRow!.querySelectorAll("kbd")].map((k) => k.textContent);
    expect(kbds).toEqual(["Z", t("shortcuts.wheel")]);
    expect(zRow!.querySelector(".shortcuts-plus")?.textContent).toBe("+");
    expect(rowsSketch.some((row) => row.querySelector("dt")?.textContent === t("shortcuts.dragWheel"))).toBe(true);
    expect(expandShortcutCombo("Z+Wheel")).toEqual([]);
  });
});
