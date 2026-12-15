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

/** The address both servers list a design's picture under: its file, folder and the revision it shows. */
export function sharedProjectThumbnailUrl(endpoint: string, design: { fileName: string; path?: string; revision: string }) {
  const query = new URLSearchParams({ fileName: design.fileName, thumbnail: "1", v: design.revision });
  if (design.path) query.set("path", design.path);
  return `${endpoint}?${query.toString()}`;
}

/**
 * A server card with the file name, folder and revision its working copy left after a save or rename that was still
 * on its way. The card's picture address named the file and revision it was listed with, which both servers then
 * answer with 404: it is written anew for the settled file, or a description saved from such a card went up without
 * the picture, and the server deleted the one it had.
 */
export function settledSharedCardFields<T extends { fileName: string; path?: string; revision: string; thumbnailUrl?: string }>(
  endpoint: string,
  card: T,
  binding: { fileName: string; path?: string; revision: string } | undefined,
): T {
  if (!binding) return card;
  const path = binding.path ?? "";
  const changed = binding.fileName !== card.fileName || path !== (card.path ?? "") || binding.revision !== card.revision;
  return {
    ...card,
    fileName: binding.fileName,
    path,
    revision: binding.revision,
    ...(changed ? { thumbnailUrl: sharedProjectThumbnailUrl(endpoint, { fileName: binding.fileName, path, revision: binding.revision }) } : {}),
  };
}
