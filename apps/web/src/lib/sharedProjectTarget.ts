/**
 * Which file on the server a save goes to, and whether it overwrites the one
 * the project was opened from.
 *
 * This used to be decided inline by comparing the export name with the project
 * name, which quietly stopped working the moment the two differed - and a file
 * name never equals a project name, because one of them carries the extension.
 * The automatic save passed a file name, every save was therefore taken for a
 * new project, and the server refused each one. Nothing about that was visible
 * in the code, so the decision lives here where a test can pin it down.
 */

export type SharedProjectBinding = { fileName: string; revision: string } | undefined;

export type SharedProjectSaveTarget = {
  /** The name to write under. */
  fileName: string;
  /** True when this replaces the file the project came from, using its revision. */
  saveBackToSource: boolean;
};

export function sharedProjectSaveTarget(input: {
  projectName: string;
  exportName: string;
  binding: SharedProjectBinding;
  /** Set by callers that know the file to write - the automatic save does. */
  targetFileName?: string;
}): SharedProjectSaveTarget {
  const exportName = input.exportName.trim() || input.projectName;
  const saveBackToSource = Boolean(input.binding && (input.targetFileName
    ? input.targetFileName === input.binding.fileName
    : exportName === input.projectName));
  const fileName = saveBackToSource && input.binding
    ? input.binding.fileName
    : `${exportName.replace(/\.(lyl|skf)$/i, "")}.lyl`;
  return { fileName, saveBackToSource };
}

/**
 * The address both servers list a design's picture under: its file, folder and the revision it shows. Built from the
 * revision the server just answered with, not from a card or a working copy's binding: either can name a revision the
 * file no longer has, which both servers answer with 404, and a save sent without the picture deleted the server's.
 */
export function sharedProjectThumbnailUrl(endpoint: string, design: { fileName: string; path?: string; revision: string }) {
  const query = new URLSearchParams({ fileName: design.fileName, thumbnail: "1", v: design.revision });
  if (design.path) query.set("path", design.path);
  return `${endpoint}?${query.toString()}`;
}

/**
 * Decides whether a failed listing request to the shared-projects endpoint should keep the server tab visible
 * and which notice to show (`null` means stay silent, `""` means show the generic load-failed notice).
 */
export function sharedListingFailureOutcome(input: {
  status: number | null;
  payload: { enabled?: boolean; error?: string } | null;
  wasEnabled: boolean;
}): { keepEnabled: boolean; notice: string | null } {
  if (input.payload?.enabled === false) return { keepEnabled: false, notice: null };
  // Before the server tab was ever shown, only a store that says it is on may speak up: a host without one answers
  // with 403, 404, a network error or an HTML page, and the start page must stay quiet then, as it always did.
  if (!input.wasEnabled && !input.payload?.enabled) return { keepEnabled: false, notice: null };
  return {
    keepEnabled: input.wasEnabled || Boolean(input.payload?.enabled),
    notice: typeof input.payload?.error === "string" ? input.payload.error : "",
  };
}
