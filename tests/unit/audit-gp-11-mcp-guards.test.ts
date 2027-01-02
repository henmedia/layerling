import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editorSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = editorSource.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("Audit gp-11: MCP async guards in LayerlingEditor", () => {
  it("guards projectId after await in sweep_sketch, create_tool_insert, create_qr_code, create_sbc_board, create_fan", () => {
    const sweep = sliceBetween('if (command.action === "sweep_sketch") {', 'if (command.action === "reference_image") {');
    expect(sweep).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(sweep).toContain("if (projectInfoRef.current.projectId !== sourceProjectId)");

    const toolInsert = sliceBetween('if (command.action === "create_tool_insert") {', 'if (command.action === "create_qr_code") {');
    expect(toolInsert).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    // After the photo, the PDF, the outlines of the design's own objects, label fonts and the finished insert.
    expect(toolInsert.match(/projectInfoRef\.current\.projectId !== sourceProjectId/g)?.length).toBe(5);

    const qr = sliceBetween('if (command.action === "create_qr_code") {', 'if (command.action === "create_sbc_board") {');
    expect(qr).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(qr).toContain("if (projectInfoRef.current.projectId !== sourceProjectId)");

    const sbc = sliceBetween('if (command.action === "create_sbc_board") {', 'if (command.action === "create_fan") {');
    expect(sbc).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(sbc).toContain("if (projectInfoRef.current.projectId !== sourceProjectId)");

    const fan = sliceBetween('if (command.action === "create_fan") {', 'if (command.action === "create_folding_handle") {');
    expect(fan).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(fan).toContain("if (projectInfoRef.current.projectId !== sourceProjectId)");
  });

  it("guards target/project and sketchActiveRef after await in sketch_from_face, sketch_from_outline, sketch_from_section", () => {
    const face = sliceBetween('if (command.action === "sketch_from_face") {', 'if (command.action === "sketch_from_outline") {');
    expect(face).toContain("const targetUnchanged = () => {");
    expect(face.match(/if \(!targetUnchanged\(\)\)/g)?.length).toBe(2);
    expect(face).toContain("if (sketchActiveRef.current) throw new Error");

    const outline = sliceBetween('if (command.action === "sketch_from_outline") {', 'if (command.action === "sketch_from_section") {');
    expect(outline).toContain("const targetsUnchanged = () => {");
    expect(outline.match(/if \(!targetsUnchanged\(\)\)/g)?.length).toBe(2);
    expect(outline).toContain("if (sketchActiveRef.current) throw new Error");

    const section = sliceBetween('if (command.action === "sketch_from_section") {', 'if (command.action === "export_drawing") {');
    expect(section).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(section).toContain("const sceneUnchanged = () => (");
    expect(section.match(/if \(!sceneUnchanged\(\)\)/g)?.length).toBe(2);
    expect(section).toContain("if (sketchActiveRef.current) throw new Error");
  });

  it("guards projectId and projectInteractionActiveRef across awaits in save_project", () => {
    const save = sliceBetween('if (command.action === "save_project") {', 'if (command.action === "set_workplane") {');
    expect(save).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(save).toContain("projectId: sourceProjectId,");
    expect(save.match(/projectInfoRef\.current\.projectId !== sourceProjectId/g)?.length).toBe(2);
  });
});
