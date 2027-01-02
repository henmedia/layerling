import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { distinctServerPlateBaseName, projectExportFileName, projectNameWithSuffix } from "@/lib/exportNames";
import { editorPiece, editorSource } from "./editorPiece";

type Destination = "download" | "server" | "host";
const piece = `${editorSource("const serverExportReplaceRef = useRef", "/** The view as a picture, from the viewport's own clean capture. */")}
const each = async (format, exportName, destination) => { const plateRun = null; const svgView = "silhouette";
${editorSource('if (!plateRun && buildPlates.exportPlate === "each"', "const source = plateRun ?")} };`;

function stageThreePlates() {
  const serverFiles = new Map<string, string>();
  const plateBody = ["solid p1\nendsolid", "solid p2\nendsolid", "solid p3\nendsolid"];
  const notices: string[] = [];
  let closed = 0;

  const render = editorPiece<(format: string, name: string, destination: Destination) => Promise<void>>(
    piece,
    () => ({
      buildPlates: { exportPlate: "each", count: 3 },
      historyViewStateRef: { current: null },
      geometryAbortRef: { current: null },
      hasSelection: false,
      workspaceSettingsRef: { current: {} },
      shapesRef: { current: [{ id: "a" }] },
      projectName: "Box",
      bedPrinter: null,
      shapesOnPlateFrame: () => [{ id: "a" }],
      isNonSolidShape: () => false,
      plateDisplayLabel: (_w: unknown, index: number) => `Plate ${index + 1}`,
      distinctServerPlateBaseName,
      projectNameWithSuffix,
      projectExportFileName,
      exportDesignRef: {
        current: async (
          format: string,
          name: string,
          _c: unknown,
          _v: unknown,
          _d: unknown,
          _b: unknown,
          run: { collect: (fileName: string, content: string) => Promise<void> },
        ) => {
          const match = /Plate (\d+)$/.exec(name);
          const index = match ? Number(match[1]) - 1 : 0;
          await run.collect(`${name}.${format}`, plateBody[index]);
        },
      },
      zipSync,
      embedHost: null,
      parentCallbacksRef: {
        current: {
          onSaveExportFile: async ({ fileName, blob, overwrite }: { fileName: string; blob: Blob; overwrite?: boolean }) => {
            if (serverFiles.has(fileName) && !overwrite) {
              throw Object.assign(new Error("exists"), { exists: true });
            }
            serverFiles.set(fileName, await blob.text());
            return `saved ${fileName}`;
          },
        },
      },
      downloadBlobFile: async () => undefined,
      visibleExportShapes: () => ({ hiddenNote: "" }),
      setTopPanel: () => { closed += 1; },
      setNotice: (text: string) => { notices.push(text); },
      localizedError: (text: string) => text,
      t: (key: string, values?: Record<string, unknown>) => (values?.name ? `${key}: ${values.name}` : key),
      tPlural: (_n: number, key: string) => key,
    }),
    "each",
  );

  return { each: render(), serverFiles, plateBody, notices, closed: () => closed };
}

describe("Audit gp35-89: multi-plate server save remembers unchanged skipped plates across a second conflict", () => {
  it("does not ask again about a plate already saved in attempt 1 after attempt 2 hits another conflict", async () => {
    const { each, serverFiles, plateBody, notices, closed } = stageThreePlates();
    serverFiles.set("Box - Plate 2.stl", "solid old-p2\nendsolid");

    // Attempt 1: Plate 1 and Plate 3 save; Plate 2 conflicts.
    await each("stl", "Box", "server");
    expect(notices.at(-1)).toBe("saved Box - Plate 1.stl · saved Box - Plate 3.stl. export.serverExists: Box - Plate 2.stl");
    expect(closed()).toBe(0);

    // Before attempt 2, Plate 3 changes while Plate 1 stays unchanged.
    plateBody[2] = "solid p3-v2\nendsolid";

    // Attempt 2: Plate 1 is skipped as unchanged, Plate 2 overwrites, Plate 3 conflicts because its bytes changed.
    await each("stl", "Box", "server");
    expect(notices.at(-1)).toBe("saved Box - Plate 2.stl. export.serverExists: Box - Plate 3.stl");
    expect(serverFiles.get("Box - Plate 2.stl")).toBe("solid p2\nendsolid");
    expect(closed()).toBe(0);

    // Attempt 3: confirm overwriting Plate 3. Plate 1 must still be remembered as unchanged and not asked about again.
    await each("stl", "Box", "server");
    expect(notices.at(-1)).toBe("saved Box - Plate 3.stl");
    expect(serverFiles.get("Box - Plate 3.stl")).toBe("solid p3-v2\nendsolid");
    expect(closed()).toBe(1);

    // After a completed export, a fresh press asks about every existing plate again.
    await each("stl", "Box", "server");
    expect(notices.at(-1)).toBe("export.serverExists: Box - Plate 1.stl, Box - Plate 2.stl, Box - Plate 3.stl");
  });

  it("still asks before overwriting a previously skipped plate if its bytes change before attempt 3", async () => {
    const { each, serverFiles, plateBody, notices, closed } = stageThreePlates();
    serverFiles.set("Box - Plate 2.stl", "solid old-p2\nendsolid");

    await each("stl", "Box", "server");
    plateBody[2] = "solid p3-v2\nendsolid";
    await each("stl", "Box", "server");
    // Now Plate 1 changes before attempt 3.
    plateBody[0] = "solid p1-v2\nendsolid";

    await each("stl", "Box", "server");
    expect(notices.at(-1)).toBe("saved Box - Plate 3.stl. export.serverExists: Box - Plate 1.stl");
    expect(serverFiles.get("Box - Plate 1.stl")).toBe("solid p1\nendsolid");
    expect(closed()).toBe(0);
  });
});
