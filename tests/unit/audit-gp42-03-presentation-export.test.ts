import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_PRESENTATION_TEXT, writePresentationText } from "@/lib/presentationText";
import type { WorkplaneShape } from "@/types/layerling";

const sampleBox: WorkplaneShape = {
  id: "box-1",
  name: "Box",
  kind: "box",
  color: "#3b82f6",
  x: 0,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 20,
};

describe("audit gp42-03: presentation text export without projectId", () => {
  it("does not leak untitled presentation text into .lyl exports that have no projectId", async () => {
    writePresentationText(null, { ...DEFAULT_PRESENTATION_TEXT, text: "Secret untitled note" });
    try {
      const bytes = await exportLylProject({
        projectName: "Selection",
        createdAt: 1700000000000,
        modifiedAt: 1700000000000,
        shapes: [sampleBox],
        notes: [],
        history: [],
        historyIndex: 0,
        assets: [],
        workspace: { width: 220, depth: 220, units: "mm" } as never,
        snapGrid: 1,
        placementElevation: 0,
      });
      const restored = await importLylProject(bytes);
      expect(restored.presentationText).toBeUndefined();
    } finally {
      writePresentationText(null, null);
    }
  });

  it("still exports explicit presentationText even without projectId", async () => {
    const bytes = await exportLylProject({
      projectName: "Explicit",
      createdAt: 1700000000000,
      modifiedAt: 1700000000000,
      shapes: [sampleBox],
      notes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: { width: 220, depth: 220, units: "mm" } as never,
      snapGrid: 1,
      placementElevation: 0,
      presentationText: { ...DEFAULT_PRESENTATION_TEXT, text: "Explicit text" },
    });
    const restored = await importLylProject(bytes);
    expect(restored.presentationText?.text).toBe("Explicit text");
  });
});
