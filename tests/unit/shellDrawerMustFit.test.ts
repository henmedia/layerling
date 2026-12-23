import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { shellDrawerMustFit } from "@/lib/shellGridLimits";
import { RAILS_FAILED_MESSAGE, RAILS_NEED_SIDE_MESSAGE, RAILS_NO_ROOM_MESSAGE, shellDrawerMouth } from "@/lib/shellRailLimits";
import { localizedError } from "@/lib/userErrors";
import { LANGUAGES, ensureLanguageLoaded, setLanguage, t } from "@/lib/i18n";

/* A drawer that cannot be made leaves the design as it was (Discussion #2953, found reviewing PR #2985). */

const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

describe("a drawer that must fit its box", () => {
  afterEach(() => setLanguage("en"));

  it("is one with rails, a front or a handle that came with them, and no tray of before", () => {
    const tray = { x: 0, z: 0, insert: true };
    for (const more of [{ insertRails: "under" }, { insertRails: "sides" }, { insertFront: "flat" }, { insertKnob: "bow" }, { insertKnob: "cup" }, { insertKnob: "notch" }] as const) expect(shellDrawerMustFit({ ...tray, ...more })).toBe(true);
    for (const kept of [tray, { ...tray, insertKnob: "knob" as const }, { ...tray, insertKnob: "bar" as const }, { x: 2, z: 0, insert: true, insertFront: "flat" as const }, { x: 0, z: 0, insertRails: "under" as const }, null, undefined]) expect(shellDrawerMustFit(kept)).toBe(false);
  });

  it("is refused before anything is laid into the design, on all three ways of hollowing", () => {
    for (const [start, call] of [["const applyShellTool = useCallback", "drawerRefusal(modifiedShape, next)"], ["const keepHollowing = useCallback", "drawerRefusal(modifiedShape, next)"], ['if (command.action === "hollow_object")', "drawerRefusal(modifiedShape, lids)"]]) {
      const from = editor.indexOf(start);
      const made = editor.indexOf("await withPartsRemade(", from);
      const refused = editor.indexOf(call, made);
      expect(from).toBeGreaterThan(0);
      expect(refused).toBeGreaterThan(made);
      expect(refused).toBeLessThan(editor.indexOf("notesRef.current = notesOnNewFrame", made));
      expect(refused).toBeLessThan(editor.indexOf("commitShapes(", made));
    }
  });

  // The rule itself is run in drawerRebuild.test.ts; here only that the editor lays nothing in past it.
  it("goes by the one rule for a refused drawer wherever a resized box is hollowed again", () => {
    const rebuilds = editor.slice(editor.indexOf("const rebuildResized = useCallback"), editor.indexOf("const fitBodyToNeck = useCallback"));
    expect(rebuilds).toContain("rebuildResizedBox(drawerRebuildEditorRef.current, stale)");
    expect(rebuilds.match(/replaceRebuiltShape\(/g)).toHaveLength(1);
    expect(rebuilds.indexOf("settleRefusedDrawer(drawerRebuildEditorRef.current, stale.id, fingerprint, refusal);")).toBeLessThan(rebuilds.indexOf("replaceRebuiltShape("));
    expect(editor.slice(editor.indexOf("box grouped with its lid's parts (a hinge's knuckles"), editor.indexOf("The lid panel's line on the body's top")).match(/rebuildResized\(stale\)/g)).toHaveLength(1);
  });

  it("is made sure of before a tool call resizes anything", () => {
    for (const [action, commit] of [["update_object", "commitShapes(\n          committedNextShapes"], ["scale_objects", "result.commit.lay("]]) {
      const from = editor.indexOf(`if (command.action === "${action}")`);
      const asked = editor.indexOf("await resizedLikeAsked(", from);
      expect(from).toBeGreaterThan(0);
      expect(asked, action).toBeGreaterThan(from);
      expect(editor.indexOf(commit, from), action).toBeGreaterThan(action === "update_object" ? asked : from);
      expect(asked - editor.indexOf(commit, from), action).toBeLessThan(40);
    }
  });

  it("says so when a lid leaves it no room", () => {
    const lids = editor.slice(editor.indexOf("const makeLid = useCallback"), editor.indexOf("const applyShellTool = useCallback"));
    expect(lids.match(/insertFailed: (again|next)\.insertFailed/g)).toHaveLength(3);
    expect(lids).not.toContain('t("status.insertRemade")');
    // "Making the lid…" does not stay behind where the box is refused after its lid was worked out.
    expect(lids).toContain('if (lids.length && noticeRef.current === t("lid.working")) dismissNotice();');
  });

  it("is checked before a tool call hollows anything", () => {
    const from = editor.indexOf('if (command.action === "hollow_object")');
    const hollowed = editor.indexOf("const rebuildEntry = shellRebuildEntry(body);", from);
    for (const check of ['mcpCheckEnum(params.insertKnob, SHELL_INSERT_KNOB_KINDS, "insertKnob")', "needs dividerInsert: true", "insertFront needs a drawer without dividers", "insertFront needs a body hollowed with one upright side open"]) {
      const at = editor.indexOf(check, from);
      expect(at, check).toBeGreaterThan(from);
      expect(at, check).toBeLessThan(hollowed);
    }
  });

  it("says why in the person's language", async () => {
    for (const language of ["de", "uk", "fr"] as const) {
      await ensureLanguageLoaded(language);
      setLanguage(language);
      expect(localizedError(RAILS_NEED_SIDE_MESSAGE)).toBe(t("shell.errorRailsNeedSide"));
      expect(localizedError(RAILS_NO_ROOM_MESSAGE)).toBe(t("shell.errorRailsNoRoom"));
      expect(localizedError(RAILS_FAILED_MESSAGE)).toBe(t("shell.errorRailsFailed"));
    }
  });

  it("words the refusal once in every language, also when the panel words it again", async () => {
    const reasons = ["shell.insertError.notOpen", "shell.insertError.trayTooSmall", "shell.insertError.lipped", "shell.insertError.knobClosed", "shell.insertError.knobNoRoom", "shell.errorRailsNoRoom", "shell.insertError.frontClosed", "shell.insertError.kernel"] as const;
    const twice: string[] = [];
    for (const language of LANGUAGES) {
      await ensureLanguageLoaded(language);
      setLanguage(language);
      for (const key of reasons) {
        const refusal = t("status.insertFailed", { reason: t(key).replace(/[.。।]\s*$/, "") });
        if (localizedError(refusal) !== refusal) twice.push(`${language} ${key}: ${localizedError(refusal)}`);
      }
    }
    expect(twice).toEqual([]);
  }, 60000);

  it("measures the mouth of a turned box at the side that opens", () => {
    expect(shellDrawerMouth(["front"], 96, 18)).toBe(96);
    expect(shellDrawerMouth(["top", "front"], 96, 18, 90)).toBe(18);
    expect(shellDrawerMouth(["left"], 96, 18, 180)).toBe(18);
    expect(shellDrawerMouth(["left"], 96, 18, -90)).toBe(96);
    expect(shellDrawerMouth(["left"], 96, 18, 45)).toBe(96);
    expect(shellDrawerMouth(["front"], 96, 18, Number.NaN)).toBe(96);
  });
});
