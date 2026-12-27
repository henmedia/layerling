/**
 * The description of a design that lies on the server, read and written from its card on the start page
 * (Discussion #2278). The text inside the `.lyl` is the true one, so it is read from the file itself, and
 * writing it saves the file again, with the revision it was read at: a file somebody else changed in the
 * meantime is not overwritten.
 */
import { normalizeDesignDescription } from "@/lib/designDescription";
import { LYL_MEDIA_TYPE } from "@/lib/lylConstants";
import { loadRepairing } from "@/lib/programFileRepair";

export type ServerDescription = {
  bytes: Uint8Array;
  revision: string;
  /** The design's name inside the file, which saving the description leaves as it is. */
  projectName: string;
  description: string;
};

export type ServerDescriptionSaved = { fileName: string; revision: string; path?: string };

/** A refusal of the server, with its own words when it gave some. */
export class ServerDescriptionError extends Error {}

export async function loadServerDescription(url: string, listedRevision: string): Promise<ServerDescription> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    throw new ServerDescriptionError(payload.error ?? "");
  }
  const revision = response.headers.get("etag")?.replace(/^W\//, "").replace(/^"|"$/g, "") || listedRevision;
  const bytes = new Uint8Array(await response.arrayBuffer());
  const { readLylCardText } = await loadRepairing(() => import("@/lib/lylProject"));
  const text = await readLylCardText(bytes);
  if (!text) throw new ServerDescriptionError("");
  return { bytes, revision, ...text };
}

export async function saveServerDescription(url: string, fileName: string, loaded: ServerDescription, description: string, picture: Blob | null): Promise<ServerDescriptionSaved> {
  const { withLylProjectName } = await loadRepairing(() => import("@/lib/lylProject"));
  const bytes = await withLylProjectName(loaded.bytes, loaded.projectName, description);
  const file = new Blob([bytes.slice().buffer as ArrayBuffer], { type: LYL_MEDIA_TYPE });
  const text = normalizeDesignDescription(description);
  let body: BodyInit = file;
  // The card keeps its picture; the server drops the old one with the old revision. The description goes
  // beside the file, for the listing. With neither, the bare package is enough.
  if (picture || text) {
    const form = new FormData();
    form.append("project", file, fileName);
    if (picture) form.append("thumbnail", picture, `${fileName}.png`);
    if (text) form.append("description", text);
    body = form;
  }
  const response = await fetch(url, { method: "POST", headers: { "If-Match": `"${loaded.revision}"` }, body });
  const payload = await response.json().catch(() => ({})) as { error?: string; project?: ServerDescriptionSaved };
  if (!response.ok || !payload.project) throw new ServerDescriptionError(payload.error ?? "");
  return payload.project;
}

/**
 * The description of an open design into its file on the server, saved over the revision the working copy stands at and
 * no other: a file changed there since is refused by the server in its own words, never overwritten unseen (Antigravity,
 * Discussion #2998). Null when the file says it already.
 */
export async function sendServerDescription({ url, fileName, revision, description, picture }: {
  url: string;
  fileName: string;
  revision: string;
  description: string;
  picture: () => Promise<Blob | null>;
}): Promise<ServerDescriptionSaved | null> {
  const loaded = await loadServerDescription(url, revision);
  if (loaded.description === description) return null;
  return saveServerDescription(url, fileName, { ...loaded, revision }, description, await picture());
}
