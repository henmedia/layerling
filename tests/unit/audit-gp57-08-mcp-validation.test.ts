import { describe, expect, it } from "vitest";
import { DEFAULT_OVERHANG_ANGLE, MAX_OVERHANG_ANGLE, normalizeOverhangAngle } from "@/lib/overhangLimits";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-08: show_overhangs, set_section_view, punch and notes validation", () => {
  it("validates show_overhangs enabled before mutating overhangAngle and reports clamped angle", async () => {
    let savedAngle = 45;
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
      updateProjectWorkspaceSettings: ({ workspace }: { workspace: { overhangAngle: number } }) => {
        savedAngle = workspace.overhangAngle;
        scope.workspaceSettingsRef.current.overhangAngle = workspace.overhangAngle;
      },
      viewedWorkspace: () => scope.workspaceSettingsRef.current,
      overhangCover: () => null,
      overhangBodies: () => [],
      bodyOverhang: () => ({ areaMm2: 0, lowestY: null, steepestDegrees: null }),
    };

    await expect(runMcpAction("show_overhangs", { angle: 60, enabled: "true" }, scope)).rejects.toThrow("enabled must be true or false");
    expect(savedAngle).toBe(45);

    const clamped = await runMcpAction("show_overhangs", { angle: 120, enabled: true }, scope);
    expect(clamped.angle).toBe(MAX_OVERHANG_ANGLE);
    expect(clamped.note).toContain(`Not every number could be used as given: angle 120 became ${MAX_OVERHANG_ANGLE}.`);
  });

  it("refuses non-boolean flags in set_section_view and trims padded case-insensitive enums", async () => {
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
    await expect(runMcpAction("set_section_view", { enabled: "true" }, scope)).rejects.toThrow("enabled must be true or false");
    await expect(runMcpAction("set_section_view", { flipped: 1 }, scope)).rejects.toThrow("flipped must be true or false");
    await expect(runMcpAction("set_section_view", { center: "yes" }, scope)).rejects.toThrow("center must be true or false");
    await runMcpAction("set_section_view", { axis: " Y ", orientation: " Workplane ", cutFace: " Fill ", enabled: true }, scope);
    expect(received).toMatchObject({ axis: "y", orientation: "workplane", cutFace: "fill", enabled: true });
  });

  it("trims padded direction in punch instead of falling back to auto-axis", async () => {
    let usedAxis = "";
    const punchBody = { id: "p", name: "Punch", hidden: false };
    const targetBody = { id: "t", name: "Target", hidden: false };
    const scope = {
      MAX_PUNCH_CLEARANCE: 5,
      findShape: (id: unknown) => (id === "p" ? punchBody : id === "t" ? targetBody : null),
      punchAxisBetween: () => { throw new Error("should not auto-detect axis"); },
      meshForShape: () => null,
      punchShape: async (_p: unknown, _t: unknown, axis: string) => {
        usedAxis = axis;
        return { group: targetBody, side: 1, through: true, closedHoles: 0, loosePiecesRemoved: 0, loosePiecesLeft: 0 };
      },
      cutResultWarning: () => null,
      cutResultNotice: (msg: string) => msg,
      displayShapeName: (s: { name: string }) => s.name,
      shapesRef: { current: [punchBody, targetBody] },
      commitShapes: () => true,
      punchSideName: () => "front",
      committedSummary: (s: unknown) => s,
    };
    const result = await runMcpAction("punch", { punchId: "p", targetId: "t", direction: " X " }, scope);
    expect(usedAxis).toBe("x");
    expect(result.direction).toBe("x");
  });

  it("refuses wrong-type fields in add_note, update_note and remove_notes", async () => {
    const note = { id: "n1", text: "hi", x: 0, y: 0, z: 0 };
    const scope = {
      NOTE_COUNT_LIMIT: 100,
      NOTE_TEXT_LIMIT: 500,
      notesRef: { current: [note] },
      currentShapes: () => [{ id: "s1" }],
      isConstructionNote: () => false,
      updateNote: () => undefined,
      normalizeNotes: (list: unknown) => list,
      mcpNoteInfo: (n: unknown) => n,
      commitNotes: () => undefined,
    };
    await expect(runMcpAction("add_note", { text: "ok", objectId: "s1", forAi: "true" }, scope)).rejects.toThrow("forAi must be true or false");
    await expect(runMcpAction("add_note", { text: "ok", objectId: 123, at: { x: 0, z: 0 } }, scope)).rejects.toThrow("objectId must be an object id");
    await expect(runMcpAction("add_note", { text: "ok", objectId: "s1", at: "0,0" }, scope)).rejects.toThrow("at must be { x, z, elevation }");

    await expect(runMcpAction("update_note", { id: "n1", text: "ok", forAi: "false" }, scope)).rejects.toThrow("forAi must be true or false");
    await expect(runMcpAction("update_note", { id: "n1", reply: "done", text: 42 }, scope)).rejects.toThrow("text must be a string");
    await expect(runMcpAction("update_note", { id: "n1", text: "ok", reply: 42 }, scope)).rejects.toThrow("reply must be a string");

    await expect(runMcpAction("remove_notes", { ids: [123, "n1"] }, scope)).rejects.toThrow("ids must be a list of note ids");
    await expect(runMcpAction("remove_notes", { ids: [] }, scope)).rejects.toThrow("ids must be a list of note ids");
  });
});
