import type { Language } from "@/lib/i18n";
import type { PreparedImportedMeshDisplay } from "@/lib/importedMeshDisplay";
import type { WorkplaneShape } from "@/types/layerling";

/** What the page asks the geometry worker (workers/geometry.worker.ts) to work out. */
export type GeometryTask = "group" | "looseHoles" | "punchFillLoose" | "verifyLoose" | "split" | "splitConnectors" | "stl" | "obj" | "step" | "stepExport" | "meshExport" | "sectionMeshes" | "estimate" | "simplify" | "simplifyForget" | "simplifyPainted" | "partColors" | "meshOffset" | "meshHollow" | "sectionShell" | "openWall" | "face" | "flexi" | "jigsaw" | "jigsawOutline" | "adapter" | "blend" | "looseBricks" | "brickRuin" | "lid" | "lidTop" | "lidRooms" | "boltSplit" | "colorSplit" | "heightBands" | "mold" | "moldCheck" | "moldCheckForget" | "clearance" | "fitPiece" | "printCheck" | "layerCheck" | "overhangFigures" | "lightLettersPlan" | "lightStack" | "warm";

export interface GeometryWorkerRequest {
  requestId: number;
  task: GeometryTask;
  /** Messages in the result (failure notices, split errors) come in the page's language. */
  language: Language;
  /** Where manifold.js lies; a worker cannot tell from its own address. */
  assetBase: string;
  /** The task's arguments, packed by lib/geometryTransfer.ts. */
  payload: unknown;
  buffers: Float64Array[];
}

export type GeometryWorkerResponse =
  | {
    requestId: number;
    ok: true;
    payload: unknown;
    buffers: Float64Array[];
    /** The view's geometry for each of resultMeshes(task, result), in that order (lib/importedMeshDisplay.ts). */
    displays: Array<PreparedImportedMeshDisplay | null>;
    /** The kernel's memory gave out on the way, though there is an answer: the worker is replaced. */
    kernelLost?: boolean;
  }
  | { requestId: number; ok: false; message: string; name: string; kernelLost?: boolean }
  /** How far a long task got (0 to 1), sent now and then before its answer; the layer check sends it. */
  | { requestId: number; progress: number };

type ImportedMesh = NonNullable<WorkplaneShape["importedMesh"]>;

/** The meshes a task's result brings into the view: the new group, the two halves of a split and its dowels, the links of a flexi body, the pieces of a puzzle, a lid (and the posts for its magnets), an import. */
export function resultMeshes(task: GeometryTask, result: unknown): Array<ImportedMesh | undefined> {
  if (!result || typeof result !== "object") return [];
  if (task === "group" || task === "blend") return [(result as { group?: WorkplaneShape | null }).group?.importedMesh];
  if (task === "split") return ((result as { parts?: WorkplaneShape[] | null }).parts ?? []).map((part) => part.importedMesh);
  if (task === "jigsaw") {
    const { pieces, tray } = result as { pieces?: WorkplaneShape[] | null; tray?: WorkplaneShape | null };
    return [...(pieces ?? []), ...(tray ? [tray] : [])].map((piece) => piece.importedMesh);
  }
  if (task === "flexi") return ((result as { links?: WorkplaneShape[] | null }).links ?? []).map((link) => link.importedMesh);
  if (task === "adapter") return [(result as { adapter?: WorkplaneShape | null }).adapter?.importedMesh];
  if (task === "heightBands") return ((result as { parts?: WorkplaneShape[] | null }).parts ?? []).map((part) => part.importedMesh);
  if (task === "colorSplit") return ((result as { parts?: WorkplaneShape[] | null }).parts ?? []).map((part) => part.importedMesh);
  if (task === "boltSplit") return ((result as { parts?: WorkplaneShape[] | null }).parts ?? []).map((part) => part.importedMesh);
  if (task === "lid") {
    const made = result as { lid?: WorkplaneShape | null; magnets?: { posts?: WorkplaneShape[] } };
    return [made.lid?.importedMesh, ...(made.magnets?.posts ?? []).map((post) => post.importedMesh)];
  }
  if (task === "fitPiece") return ((result as { pieces?: WorkplaneShape[] | null }).pieces ?? []).map((piece) => piece.importedMesh);
  if (task === "mold") return ((result as { parts?: WorkplaneShape[] | null }).parts ?? []).map((part) => part.importedMesh);
  if (task === "stl") return [(result as WorkplaneShape).importedMesh];
  if (task === "obj" || task === "step") return ((result as { shapes?: WorkplaneShape[] }).shapes ?? []).map((shape) => shape.importedMesh);
  // A simplified mesh becomes a body with exactly these positions and no normals of its own.
  // (A mesh the worker no longer keeps is answered with `missing` and no positions.)
  if (task === "simplify") return (result as { positions?: number[] }).positions ? [{ positions: (result as { positions: number[] }).positions } as ImportedMesh] : [];
  if (task === "simplifyPainted") return [(result as WorkplaneShape | null)?.importedMesh];
  // A mesh offset (Issue #1562) or a mesh hollowing is not listed: its world positions are moved into the body's own frame on the page, so a
  // display prepared here for them would never be found.
  return [];
}
