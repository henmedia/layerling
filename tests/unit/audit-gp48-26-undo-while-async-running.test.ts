import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

describe("Audit gp48-26: undo while async edge removal/relay or selection split runs drops the late result", () => {
  it("drops removeEdgeTreatment when undo happens while restoring the edge treatment", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const target = { id: "s1", kind: "box", name: "Box" } as WorkplaneShape;
    const shapesRef = { current: [target] };
    const historyJumpRef = { current: 0 };
    const commits: unknown[] = [];
    const notices: string[] = [];
    const code = editorSource("const removeEdgeTreatment = useCallback(", "const edgeIdsSoughtRef = useRef");
    const api = editorPiece<{ removeEdgeTreatment: (id: string) => Promise<void> }>(
      code,
      () => ({
        selectedShape: target,
        selectedEdgeFeatureCount: 1,
        selectedEdgeHistoryOptions: [{ id: "opt-1", path: [], entryId: "e1" }],
        bodyLocked: () => false,
        bodyLockRefusalMessage: () => "",
        projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
        projectInfoRef: { current: { projectId: "p1" } },
        historyJumpRef,
        workspaceSettingsRef: { current: { booleanTriangleLimit: 100000 } },
        restoreEdgeTreatmentInShape: async () => { await gate; return { shape: { ...target, name: "Restored" }, label: "Fillet" }; },
        geometryAbortRef: { current: new AbortController() },
        shapesRef,
        notesRef: { current: [] },
        historyViewStateRef: { current: null },
        sketchOnScreenRef: { current: false },
        edgeModifierRef: { current: null },
        edgeEditRequestRef: { current: null },
        setEdgeEditRound: () => undefined,
        invalidateCadModifierSession: () => false,
        notesOnRebuiltBody: (n: unknown) => n,
        commitShapes: (next: unknown) => { commits.push(next); return true; },
        setNotice: (m: string) => notices.push(m),
        t: (k: string) => k,
      }),
      "{ removeEdgeTreatment }",
    );
    const run = api().removeEdgeTreatment("opt-1");
    historyJumpRef.current += 1;
    release();
    await run;
    expect(commits).toHaveLength(0);
    expect(notices).toContain("status.edgeRemoveChanged");
  });
});
