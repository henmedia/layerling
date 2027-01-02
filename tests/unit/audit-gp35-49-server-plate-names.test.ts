import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import * as exportNames from "@/lib/exportNames";
import { editorPiece, editorSource } from "./editorPiece";

type Destination = "download" | "server" | "host";
const piece = `${editorSource("const serverExportReplaceRef = useRef", "/** The view as a picture, from the viewport's own clean capture. */")}
const each = async (format, exportName, destination) => { const plateRun = null; const svgView = "silhouette";
${editorSource('if (!plateRun && buildPlates.exportPlate === "each"', "const source = plateRun ?")} };`;

/** Mirrors `export_file_name` in apps/web/public/store.php:2234 identically. */
function phpExportFileName(requested: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(requested);
  if (!match) return null;
  const extension = match[1].toLowerCase();
  const rawStem = requested.slice(0, -(extension.length + 1));
  const base = rawStem.slice(Math.max(rawStem.lastIndexOf("/"), rawStem.lastIndexOf("\\")) + 1);
  const replaced = base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().replace(/^[. ]+/, "");
  const cut = Array.from(replaced).slice(0, 115).join("").trim();
  const stem = cut === "" ? "Untitled export" : cut.replace(/\.(?=(?:s?html?|ph(?:p[0-9]*|ps|tml?|t|ar))(?:\.|$))/gi, "_");
  return `${stem}.${extension}`;
}

function stage(
  save: (file: { fileName: string; blob: Blob; overwrite?: boolean }) => Promise<string>,
  labelFor: (index: number) => string = (index) => `Plate ${index + 1}`,
) {
  const notices: string[] = [];
  let closed = 0;
  const render = editorPiece<(format: string, name: string, destination: Destination) => Promise<void>>(
    piece,
    () => ({
      ...exportNames,
      buildPlates: { exportPlate: "each", count: 2 },
      historyViewStateRef: { current: null },
      geometryAbortRef: { current: null },
      hasSelection: false,
      workspaceSettingsRef: { current: {} },
      shapesRef: { current: [{ id: "a" }] },
      projectName: "Box",
      bedPrinter: null,
      shapesOnPlateFrame: () => [{ id: "a" }],
      isNonSolidShape: () => false,
      plateDisplayLabel: (_w: unknown, index: number) => labelFor(index),
      exportDesignRef: {
        current: async (format: string, name: string, _c: unknown, _v: unknown, _d: unknown, _b: unknown, run: { collect: (name: string, content: string) => Promise<void> }) => {
          const fileName = exportNames.projectExportFileName(name, format as exportNames.ProjectExportFormat);
          await run.collect(fileName, `solid ${name}\nendsolid`);
        },
      },
      zipSync,
      embedHost: null,
      parentCallbacksRef: { current: { onSaveExportFile: save } },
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
  return { each: render(), notices, closed: () => closed };
}

describe("audit gp35-49: one file per plate to the server keeps long names readable and distinct (gp35-29 blocker 2)", () => {
  it("writes two distinct readable files to route.ts and store.php for names >= 107 chars without colliding", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-49-names-"));
    const before = process.env.LAYERLING_SHARED_PROJECTS_DIR;
    process.env.LAYERLING_SHARED_PROJECTS_DIR = root;
    const sentNames: string[] = [];
    try {
      const { each, closed } = stage(async ({ fileName, blob, overwrite }) => {
        sentNames.push(fileName);
        const query = new URLSearchParams({ exportFile: fileName, ...(overwrite ? { overwrite: "1" } : {}) });
        const response = await POST(new Request(`http://localhost/api/shared-projects?${query}`, { method: "POST", headers: { Origin: "http://localhost" }, body: await blob.text() }));
        const payload = await response.json() as { error?: string; exists?: boolean };
        if (!response.ok) throw Object.assign(new Error(payload.error), { exists: payload.exists });
        return `saved ${fileName}`;
      });

      const longName = "A".repeat(107);
      await each("stl", longName, "server");

      const diskFiles = (await fs.readdir(root)).filter((f) => f.endsWith(".stl")).sort();
      expect(diskFiles).toHaveLength(2);
      expect(diskFiles[0]).toContain("Plate 1");
      expect(diskFiles[1]).toContain("Plate 2");
      expect(await fs.readFile(path.join(root, diskFiles[0]), "utf8")).toContain("Plate 1");
      expect(await fs.readFile(path.join(root, diskFiles[1]), "utf8")).toContain("Plate 2");
      expect(closed()).toBe(1);

      // store.php produces the exact same two distinct names.
      const phpNames = sentNames.map((n) => phpExportFileName(n));
      expect(phpNames).toEqual(diskFiles);
    } finally {
      if (before === undefined) delete process.env.LAYERLING_SHARED_PROJECTS_DIR;
      else process.env.LAYERLING_SHARED_PROJECTS_DIR = before;
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("also keeps German Bauplatte labels and colliding server-normalized labels distinct on route.ts and store.php", async () => {
    const seen = new Set<string>();
    const sentGerman: string[] = [];
    const german = stage(
      async ({ fileName }) => {
        const php = phpExportFileName(fileName)!;
        expect(seen.has(php.toLowerCase())).toBe(false);
        seen.add(php.toLowerCase());
        sentGerman.push(php);
        return `saved ${fileName}`;
      },
      (index) => `Bauplatte ${index + 1}`,
    );
    await german.each("stl", "A".repeat(105), "server");
    expect(sentGerman).toHaveLength(2);
    expect(sentGerman[0]).toContain("Bauplatte 1");
    expect(sentGerman[1]).toContain("Bauplatte 2");

    // Two labels that normalize identically under withoutPageEnding (.php vs _php) still get distinct server files.
    const seenNormalized = new Set<string>();
    const normalized = stage(
      async ({ fileName }) => {
        const php = phpExportFileName(fileName)!;
        expect(seenNormalized.has(php.toLowerCase())).toBe(false);
        seenNormalized.add(php.toLowerCase());
        return `saved ${fileName}`;
      },
      (index) => (index === 0 ? "part.php" : "part_php"),
    );
    await normalized.each("stl", "Box", "server");
    expect(seenNormalized.size).toBe(2);
  });
});
