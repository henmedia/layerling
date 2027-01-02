import { describe, expect, it } from "vitest";
import { DEFAULT_OVERHANG_ANGLE, normalizeOverhangAngle } from "@/lib/overhangLimits";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-24: show_overhangs, add_note, update_note, set_section_view, and saved_view parse string switches via mcpReadSwitches", () => {
  it("accepts 'true'/'false' and blank in show_overhangs", async () => {
    let visible = false;
    const scope = {
      DEFAULT_OVERHANG_ANGLE,
      normalizeOverhangAngle,
      viewedShapes: () => [],
      mcpObjectIds: () => [],
      historyViewStateRef: { current: null },
      workspaceSettingsRef: { current: { overhangAngle: 45 } },
      snapGridRef: { current: 1 },
      overhangsVisibleRef: { current: visible },
      setOverhangsVisible: (next: boolean) => { visible = next; },
      updateProjectWorkspaceSettings: () => {},
      viewedWorkspace: () => scope.workspaceSettingsRef.current,
      overhangCover: () => null,
      overhangBodies: () => [],
      bodyOverhang: () => ({ areaMm2: 0, lowestY: null, steepestDegrees: null }),
    };

    const turnedOn = await runMcpAction("show_overhangs", { enabled: "true" }, scope);
    expect(turnedOn.enabled).toBe(true);
    expect(visible).toBe(true);

    const blankKeepsState = await runMcpAction("show_overhangs", { enabled: "  " }, scope);
    expect(blankKeepsState.enabled).toBe(true);

    const turnedOff = await runMcpAction("show_overhangs", { enabled: " FALSE " }, scope);
    expect(turnedOff.enabled).toBe(false);
    expect(visible).toBe(false);

    await expect(runMcpAction("show_overhangs", { enabled: "yes" }, scope)).rejects.toThrow("enabled must be true or false");
  });

  it("accepts 'true'/'false' and blank for forAi in add_note and update_note", async () => {
    const notes: Array<Record<string, unknown>> = [];
    const scope = {
      NOTE_COUNT_LIMIT: 100,
      NOTE_TEXT_LIMIT: 500,
      MCP_MAX_POSITION: 10_000,
      notesRef: { current: notes },
      currentShapes: () => [],
      isConstructionNote: () => false,
      createNoteId: () => `n${notes.length + 1}`,
      showNotes: () => {},
      t: (key: string) => key,
      mcpCheckRange: () => {},
      commitNotes: (next: Array<Record<string, unknown>>) => {
        notes.length = 0;
        notes.push(...next);
      },
      updateNote: (id: string, patch: Record<string, unknown>) => {
        const target = notes.find((entry) => entry.id === id);
        if (target) Object.assign(target, patch);
      },
      normalizeNotes: (list: unknown) => list,
      mcpNoteInfo: (note: unknown) => note,
    };

    const addedTrue = await runMcpAction("add_note", { text: "check overhang", at: { x: 0, z: 0 }, forAi: "true" }, scope);
    expect(addedTrue.added.forAi).toBe(true);

    const addedFalse = await runMcpAction("add_note", { text: "plain", at: { x: 1, z: 1 }, forAi: "false" }, scope);
    expect(addedFalse.added.forAi).toBeUndefined();

    const updated = await runMcpAction("update_note", { id: "n1", reply: "fixed", forAi: "TRUE" }, scope);
    expect(updated.updated.forAi).toBe(true);

    const closed = await runMcpAction("update_note", { id: "n1", forAi: "false" }, scope);
    expect(closed.updated.forAi).toBe(false);

    await expect(runMcpAction("add_note", { text: "bad", at: { x: 0, z: 0 }, forAi: "maybe" }, scope)).rejects.toThrow("forAi must be true or false");
    await expect(runMcpAction("update_note", { id: "n1", forAi: "maybe" }, scope)).rejects.toThrow("forAi must be true or false");
  });

  it("accepts 'true'/'false' and blank switches in set_section_view", async () => {
    let received: Record<string, unknown> = {};
    const scope = {
      SECTION_CUT_FACES: ["hatch", "fill", "open"],
      window: {
        layerlingSectionView: (req: Record<string, unknown>) => {
          received = req;
          return { settings: req };
        },
      },
    };

    await runMcpAction("set_section_view", {
      enabled: "true",
      center: " TRUE ",
      flipped: "false",
      showPlane: "true",
      followView: "false",
      moveWithCamera: " ",
    }, scope);
    expect(received).toEqual({
      enabled: true,
      center: true,
      flipped: false,
      showPlane: true,
      followView: false,
    });

    await expect(runMcpAction("set_section_view", { showPlane: "yes" }, scope)).rejects.toThrow("showPlane must be true or false");
  });

  it("accepts 'true'/'false' and blank switches in saved_view", async () => {
    let received: Record<string, unknown> = {};
    const scope = {
      SAVED_VIEW_KEYS: ["7", "8", "9", "0"] as const,
      viewedShapes: () => [{ id: "s1" }],
      mcpObjectIds: (raw: unknown) => (Array.isArray(raw) ? raw : []),
      window: {
        layerlingSavedViews: (req: Record<string, unknown>) => {
          received = req;
          return { keys: [], startView: false };
        },
      },
    };

    await runMcpAction("saved_view", { lookOntoWorkplane: "true", frame: " TRUE ", ids: ["s1"] }, scope);
    expect(received).toEqual({ ontoWorkplane: true, frame: ["s1"] });

    await runMcpAction("saved_view", { lookOntoWorkplane: "false", frame: "" }, scope);
    expect(received).toEqual({});

    await expect(runMcpAction("saved_view", { ids: ["s1"], frame: "false" }, scope)).rejects.toThrow("ids goes with frame: true");
    await expect(runMcpAction("saved_view", { lookOntoWorkplane: "yes" }, scope)).rejects.toThrow("lookOntoWorkplane must be true or false");
  });
});
