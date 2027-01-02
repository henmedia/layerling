import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { distinctServerPlateBaseName, projectExportFileName, projectNameWithSuffix } from "@/lib/exportNames";
import { editorPiece, editorSource } from "./editorPiece";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

// "One file per plate" sent to the server's folder or to the program around the editor. The editor's own code is run here.
type Destination = "download" | "server" | "host";
const piece = `${editorSource("const serverExportReplaceRef = useRef", "/** The view as a picture, from the viewport's own clean capture. */")}
const each = async (format, exportName, destination) => { const plateRun = null; const svgView = "silhouette";
${editorSource('if (!plateRun && buildPlates.exportPlate === "each"', "const source = plateRun ?")} };`;

function stage(save: (file: { fileName: string; blob: Blob; overwrite?: boolean }) => Promise<string>, send?: (name: string, blob: Blob) => Promise<void>) {
  const notices: string[] = [];
  const downloads: string[] = [];
  let closed = 0;
  const render = editorPiece<(format: string, name: string, destination: Destination) => Promise<void>>(piece, () => ({
    buildPlates: { exportPlate: "each", count: 2 }, historyViewStateRef: { current: null }, geometryAbortRef: { current: null }, hasSelection: false,
    workspaceSettingsRef: { current: {} }, shapesRef: { current: [{ id: "a" }] }, projectName: "Box", bedPrinter: null,
    shapesOnPlateFrame: () => [{ id: "a" }], isNonSolidShape: () => false, plateDisplayLabel: (_w: unknown, index: number) => `Plate ${index + 1}`,
    distinctServerPlateBaseName, projectNameWithSuffix, projectExportFileName,
    // As a plate's own run ends: its file is handed over and its own message shown.
    exportDesignRef: { current: async (format: string, name: string, _c: unknown, _v: unknown, _d: unknown, _b: unknown, run: { collect: (name: string, content: string) => Promise<void> }) => { await run.collect(`${name}.${format}`, `solid ${name}\nendsolid`); notices.push("status.exportedAs"); } },
    zipSync, embedHost: { name: "Shop" }, parentCallbacksRef: { current: { onSaveExportFile: save, onSendToEmbedHost: send } },
    downloadBlobFile: async (name: string) => { downloads.push(name); }, visibleExportShapes: () => ({ hiddenNote: "" }),
    setTopPanel: () => { closed += 1; }, setNotice: (text: string) => { notices.push(text); }, localizedError: (text: string) => text,
    t: (key: string, values?: Record<string, unknown>) => (values?.name ? `${key}: ${values.name}` : key), tPlural: (_n: number, key: string) => key,
  }), "each");
  // The refs live as long as the editor does.
  const each = render();
  return { each, notices, downloads, closed: () => closed };
}

describe("one file per plate, not as a download (gp35-29)", () => {
  it("puts each plate into the server's folder as a file of its own, which the server takes", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-29-"));
    const before = process.env.LAYERLING_SHARED_PROJECTS_DIR;
    process.env.LAYERLING_SHARED_PROJECTS_DIR = root;
    try {
      const { each, notices, closed } = stage(async ({ fileName, blob, overwrite }) => {
        const query = new URLSearchParams({ exportFile: fileName, ...(overwrite ? { overwrite: "1" } : {}) });
        const response = await POST(new Request(`http://localhost/api/shared-projects?${query}`, { method: "POST", headers: { Origin: "http://localhost" }, body: await blob.text() }));
        const payload = await response.json() as { error?: string; exists?: boolean };
        if (!response.ok) throw Object.assign(new Error(payload.error), { exists: payload.exists });
        return `saved ${fileName}`;
      });
      const files = async () => (await fs.readdir(root)).filter((name) => name.endsWith(".stl") || name.endsWith(".zip")).sort();
      await each("stl", "Box", "server");
      expect(await files()).toEqual(["Box - Plate 1.stl", "Box - Plate 2.stl"]);
      expect(notices.at(-1)).toBe("saved Box - Plate 1.stl · saved Box - Plate 2.stl");
      expect(closed()).toBe(1);

      // There already: both are named, nothing is replaced until it is pressed once more.
      await fs.rm(path.join(root, "Box - Plate 1.stl"));
      await fs.writeFile(path.join(root, "Box - Plate 2.stl"), "solid mine\nendsolid");
      await each("stl", "Box", "server");
      expect(notices.at(-1)).toContain("saved Box - Plate 1.stl");
      expect(notices.at(-1)).toContain("export.serverExists: Box - Plate 2.stl");
      expect(await fs.readFile(path.join(root, "Box - Plate 2.stl"), "utf8")).toContain("mine");
      expect(closed()).toBe(1);
      await each("stl", "Box", "server");
      expect(notices.at(-1)).toContain("saved Box - Plate 2.stl");
      expect(await fs.readFile(path.join(root, "Box - Plate 2.stl"), "utf8")).not.toContain("mine");
      // Asked anew the next time.
      await each("stl", "Box", "server");
      expect(notices.at(-1)).toBe("export.serverExists: Box - Plate 1.stl, Box - Plate 2.stl");
    } finally {
      if (before === undefined) delete process.env.LAYERLING_SHARED_PROJECTS_DIR;
      else process.env.LAYERLING_SHARED_PROJECTS_DIR = before;
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("says why nothing was saved, and leaves the window open", async () => {
    const server = stage(async () => { throw new Error("The store folder is not writable by the web server"); });
    await server.each("3mf", "Box", "server");
    expect(server.notices.at(-1)).toBe("The store folder is not writable by the web server");
    expect(server.closed()).toBe(0);

    const host = stage(async () => "", async () => { throw new Error("export.hostRefused"); });
    await host.each("3mf", "Box", "host");
    expect(host.notices.at(-1)).toBe("export.hostRefused");
    expect(host.closed()).toBe(0);
  });

  it("goes on as one ZIP to the downloads and to the program around the editor", async () => {
    const sent: string[] = [];
    const { each, downloads, notices } = stage(async () => "", async (name) => { sent.push(name); });
    await each("stl", "Box", "download");
    expect(downloads).toEqual(["Box.zip"]);
    expect(notices.at(-1)).toBe("status.exportedPlates");
    await each("stl", "Box", "host");
    expect(sent).toEqual(["Box.zip"]);
  });
});
