import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp4-11: save_project reads the project after the picture", () => {
  it("takes shapes, history and view only once the picture awaits are over", () => {
    const start = editorSource.indexOf('if (command.action === "save_project") {');
    const end = editorSource.indexOf('if (command.action === "set_workplane") {', start);
    expect(start).toBeGreaterThan(-1);
    const save = editorSource.slice(start, end);
    // Read before the awaits, an edit made while the picture was taken went into the file with the old shapes and
    // history beside the new notes, assets and dates.
    const lastPictureAwait = save.indexOf("await projectThumbnailPngBytes(picture)");
    expect(lastPictureAwait).toBeGreaterThan(-1);
    // The picture itself asks once before whether the whole design is shown; what goes into the file is read here.
    for (const read of ["const view = historyViewStateRef.current", "historyRef.current", "shapesRef.current", "notesRef.current"]) {
      expect(save.indexOf(read), read).toBeGreaterThan(lastPictureAwait);
    }
  });
});
