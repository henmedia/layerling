import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { moveServerCustomShape, saveServerCustomShape } from "@/lib/customShapesServer";
import { buildDesignFromSelection, withoutLinksOutside } from "@/lib/newDesignFromSelection";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* Antigravity round 34, points 34, 35, 36.1 and 36.3 (server, files, custom shapes). */

const root = path.resolve(__dirname, "../..");
const page = readFileSync(path.join(root, "apps/web/src/app/page.tsx"), "utf8");
const customShapes = readFileSync(path.join(root, "apps/web/src/lib/useCustomShapes.ts"), "utf8");
const store = readFileSync(path.join(root, "apps/web/public/store.php"), "utf8");

function slice(text: string, from: string, to: string) {
  const start = text.indexOf(from);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf(to, start + from.length);
  return text.slice(start, end > start ? end : undefined);
}

function box(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { kind: "box", name: id, x: 0, z: 0, width: 10, depth: 10, height: 10, elevation: 0, rotation: 0, color: "#e06d53", id, ...overrides };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("34: saving and renaming a server design wait for each other", () => {
  it("the save reads name and revision when it is its turn, behind a rename", () => {
    const save = slice(page, "const saveActiveProjectToShared = useCallback(", "const saveExportFileToShared = useCallback(");
    expect(save).toContain("await queueSharedStep(projectId, async () => {");
    expect(save).toContain("const activeProject = projectsRef.current.find((project) => project.id === projectId);");
    expect(save).toMatch(/if \(!detached\) \{\s*setSharedBindingNow\(/);
  });

  it("the rename reads the binding the save before it left, and updates the search too", () => {
    const rename = slice(page, "const renameSharedProjectFile = async (", "if (!mounted) {");
    expect(rename).toContain("await queueSharedStep(projectId, async () => {");
    expect(rename).toContain("const binding = projectsRef.current.find((project) => project.id === projectId)?.sharedProject;");
    expect(rename).toContain("setSharedBindingNow(projectId, { ...binding, fileName: renamed.fileName, revision: renamed.revision });");
    expect(rename).toContain("setSharedSearch((current) => current && {");
  });

  it("each queued step writes the list at once, so the next one reads it before React renders", () => {
    const helper = slice(page, "const queueSharedStep = (", "const [projectSaveFailure");
    expect(helper).toContain("previous.catch(() => undefined)");
    expect(helper).toContain("projectsRef.current = update(projectsRef.current);");
  });
});

describe("35: custom shapes and pictures on the server", () => {
  it("a shape without a picture goes up as the bare package, not as a form both endpoints refuse", async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
      if (init?.method === "POST" && String(input).includes("fileName=")) {
        bodies.push(init.body);
        return new Response(JSON.stringify({ project: { fileName: "Halter.lyl", name: "Halter", updatedAt: 1, size: 3, revision: "r1" } }), { status: 201 });
      }
      return new Response("{}", { status: 201 });
    }));
    await saveServerCustomShape("Halter", new Uint8Array([1, 2, 3]), "", "taken");
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toBeInstanceOf(Blob);
    expect(bodies[0]).not.toBeInstanceOf(FormData);
  });

  it("a shape with a picture still goes up as a form with it", async () => {
    const bodies: unknown[] = [];
    const png = "data:image/png;base64,iVBORw0KGgo=";
    vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
      if (String(input).startsWith("data:")) return new Response(new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
      if (init?.method === "POST" && String(input).includes("fileName=")) {
        bodies.push(init.body);
        return new Response(JSON.stringify({ project: { fileName: "Halter.lyl", name: "Halter", updatedAt: 1, size: 3, revision: "r1" } }), { status: 201 });
      }
      return new Response("{}", { status: 201 });
    }));
    await saveServerCustomShape("Halter", new Uint8Array([1, 2, 3]), png, "taken");
    expect(bodies[0]).toBeInstanceOf(FormData);
    expect((bodies[0] as FormData).get("thumbnail")).toBeInstanceOf(Blob);
  });

  it("moving a shape that changed elsewhere says so, not that the name is taken", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "The shared project changed after you loaded it.", currentRevision: "r9" }), { status: 409 })));
    await expect(moveServerCustomShape({ fileName: "Halter.lyl", folder: null, revision: "r1" }, "Brackets", "taken there")).rejects.toThrow("changed after you loaded it");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "A project of that name is already in that folder" }), { status: 409 })));
    await expect(moveServerCustomShape({ fileName: "Halter.lyl", folder: null, revision: "r1" }, "Brackets", "taken there")).rejects.toThrow("taken there");
  });

  it("the server backup names custom shapes it could not read", () => {
    const backup = slice(page, "const backupAllServerDesigns = useCallback(", "const restoreBackup = useCallback(");
    expect(backup).toContain("const left = [...skipped, ...shapes.skipped];");
  });

  it("a duplicate and a design from the history go to the server with their picture", () => {
    const duplicate = slice(page, "const duplicateProject = async (", "const createProjectFromHistoryState = useCallback(");
    expect(duplicate.indexOf("const picture = await projectThumbnailDataUrl(source.thumbnailUrl);")).toBeLessThan(duplicate.indexOf("await placeNewDesign("));
    expect(duplicate).toContain("picture ? { ...copy, thumbnailUrl: picture } : copy");
    const history = slice(page, "const createProjectFromHistoryState = useCallback(", "const renameProject = (");
    expect(history).toContain("request.thumbnailDataUrl ? { ...copy, thumbnailUrl: request.thumbnailDataUrl } : copy");
  });

  it("store.php answers a folder over a file of that name with 409, as the Node route", () => {
    const create = slice(store, "function handle_create_folder(", "function handle_rename_folder(");
    expect(create).toContain("if (path_exists($target)) {");
  });

  it("store.php drops stale pictures of the new name when renaming and copying", () => {
    expect(slice(store, "function handle_rename_file(", "function handle_copy(")).toContain("remove_thumbnails($folder, $newFileName);");
    expect(slice(store, "function handle_copy(", "// --------------------------------------------------------------------- entry")).toContain("remove_thumbnails($folder, $copyFileName);");
  });
});

describe("35.4: a stale picture under the new name is not shown (Node route)", () => {
  const ENV = "LAYERLING_SHARED_PROJECTS_DIR";
  let storeRoot = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[ENV];
    storeRoot = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-ag34h-"));
    process.env[ENV] = storeRoot;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[ENV];
    else process.env[ENV] = previous;
    await fs.rm(storeRoot, { recursive: true, force: true });
  });

  async function listed(fileName: string) {
    const response = await GET(new Request("http://localhost/api/shared-projects"));
    const payload = await response.json() as { projects: Array<{ fileName: string; revision: string; thumbnailUrl?: string }> };
    return payload.projects.find((project) => project.fileName === fileName);
  }

  async function staleFor(fileName: string, revision: string) {
    await fs.mkdir(path.join(storeRoot, ".thumbnails"), { recursive: true });
    const stale = path.join(storeRoot, ".thumbnails", `${fileName}.${revision}.png`);
    await fs.writeFile(stale, "stale picture of a design deleted outside the app");
    return stale;
  }

  function request(query: Record<string, string>, revision: string) {
    const headers = new Headers({ Origin: "http://localhost", "If-Match": `"${revision}"` });
    return new Request(`http://localhost/api/shared-projects?${new URLSearchParams(query).toString()}`, { method: "POST", headers });
  }

  it("renaming", async () => {
    await fs.writeFile(path.join(storeRoot, "Alt.lyl"), "bytes");
    const project = (await listed("Alt.lyl"))!;
    const stale = await staleFor("Neu.lyl", project.revision);
    const response = await POST(request({ fileName: "Alt.lyl", renameFileTo: "Neu" }, project.revision));
    expect(response.status).toBe(200);
    await expect(fs.access(stale)).rejects.toThrow();
    expect((await listed("Neu.lyl"))?.thumbnailUrl).toBeUndefined();
  });

  it("copying", async () => {
    await fs.writeFile(path.join(storeRoot, "Alt.lyl"), "bytes");
    const project = (await listed("Alt.lyl"))!;
    // The copy is new, so its revision is not known beforehand: a stale picture of the same size is found by size.
    await staleFor("Kopie.lyl", project.revision);
    const response = await POST(request({ fileName: "Alt.lyl", copyTo: "Kopie" }, project.revision));
    expect(response.status).toBe(201);
    const left = (await fs.readdir(path.join(storeRoot, ".thumbnails"))).filter((name) => name.startsWith("Kopie.lyl."));
    expect(left).toEqual([]);
  });
});

describe("36.1: links and pins to bodies not taken along", () => {
  it("cleans the states kept for undoing an edge treatment", () => {
    const lid = box("lid", { lidFor: { body: "gone" } as WorkplaneShape["lidFor"] });
    const shape = box("lid", { edgeTreatmentHistory: [{ before: lid } as NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]] });
    const [cleaned] = withoutLinksOutside([shape]);
    expect(cleaned!.edgeTreatmentHistory![0]!.before.lidFor).toBeUndefined();
  });

  it("keeps pins on bodies taken along, drops pins left with fewer than two", () => {
    const pins = [
      { key: "a|b|c", ids: ["a", "b", "c"], axes: ["width" as const] },
      { key: "a|x", ids: ["a", "x"], axes: ["height" as const] },
    ];
    const [a] = withoutLinksOutside([box("a", { pinnedSelections: pins }), box("b")]);
    expect(a!.pinnedSelections).toEqual([{ key: "a|b", ids: ["a", "b"], axes: ["width"] }]);
    const [alone] = withoutLinksOutside([box("a", { pinnedSelections: pins })]);
    expect(alone!.pinnedSelections).toBeUndefined();
  });

  it("leaves a pin whose bodies are all there as it was", () => {
    const pins = [{ key: "a|b", ids: ["a", "b"], axes: ["width" as const] }];
    const [a] = withoutLinksOutside([box("a", { pinnedSelections: pins }), box("b")]);
    expect(a!.pinnedSelections![0]).toBe(pins[0]);
  });

  it("a new design from the selection drops them too", () => {
    const pins = [{ key: "a|b", ids: ["a", "b"], axes: ["width" as const] }];
    const design = buildDesignFromSelection({ shapes: [box("a", { pinnedSelections: pins }), box("b")], selectedIds: ["a"], assets: [], workspace: { ...DEFAULT_WORKPLANE_WORKSPACE }, snapGrid: 1 });
    expect(design!.shapes[0]!.pinnedSelections).toBeUndefined();
  });
});

describe("36.3: inserting in the History view", () => {
  it("is refused before the source files are added", () => {
    const add = slice(customShapes, "const addInsertedBodies = (", "const insertMyShape = useCallback(");
    expect(add.indexOf("if (historyViewStateRef.current) throw new Error(")).toBeLessThan(add.indexOf("projectAssetsRef.current = nextAssets"));
    const insert = slice(customShapes, "const insertDesignFile = useCallback(", "const renameMyShapeEntry = useCallback(");
    expect(insert.indexOf("if (historyViewStateRef.current) {")).toBeLessThan(insert.indexOf("importLylProject("));
  });
});
