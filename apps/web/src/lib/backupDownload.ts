import { CUSTOM_SHAPES_FOLDER, listServerCustomShapes, readServerCustomShapeWithRevision } from "@/lib/customShapesServer";
import { isAppleTouchDevice } from "@/lib/fileAccept";
import { packCustomShapesBackup, type CustomShapeBackupItem } from "@/lib/myShapes";
import { loadRepairing } from "@/lib/programFileRepair";
import type { createBackupWriter } from "@/lib/projectBackup";
import { backupEntryPaths, backupFolderPaths, backupThumbnailPath, type BackupEntry } from "@/lib/projectBackupNames";
import { SHARED_PROJECTS_ENDPOINT } from "@/lib/sharedProjectsEndpoint";
import { sharedProjectThumbnailUrl } from "@/lib/sharedProjectTarget";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The browser side of a backup: card pictures as PNG bytes, the ZIP handed over as a download, and
 * the designs of the server gathered into the same kind of ZIP as the browser's own.
 */

/**
 * The picture of the design as its card shows it, for the file it is saved in (#1226), or "" when the view cannot give
 * one: a view of no size (a hidden tab) throws at once. The file then goes without it; saving never fails over it.
 * `deadlineMs` ends the wait in any case, Infinity never; without one a view that is shown may take its time, and one that is
 * hidden is waited for no longer than an export waits.
 */
export async function capturedDesignPicture(onlyIds?: readonly string[], deadlineMs?: number): Promise<string> {
  let look: ReturnType<typeof setTimeout> | undefined;
  try {
    const picture = Promise.resolve(window.layerlingCaptureCanvasAsync?.(onlyIds) ?? "");
    if (deadlineMs === Infinity) return await picture;
    picture.catch(() => undefined);
    // A canvas of a hidden tab or a minimised window never gives its picture back (toBlob waits for a frame).
    return await Promise.race([picture, new Promise<string>((resolve) => {
      const giveUp = () => {
        if (deadlineMs !== undefined || typeof document === "undefined" || document.hidden) resolve("");
        else look = setTimeout(giveUp, EXPORT_PICTURE_DEADLINE_MS);
      };
      look = setTimeout(giveUp, deadlineMs ?? EXPORT_PICTURE_DEADLINE_MS);
    })]);
  } catch {
    return "";
  } finally {
    clearTimeout(look);
  }
}

/** How long an export waits for the picture of its 3MF before it goes without one. */
export const EXPORT_PICTURE_DEADLINE_MS = 2500;

/**
 * The picture a 3MF carries, of only the shapes in it (one file per plate shows its plate); none for other formats or
 * when the view gives none. Square, as PrusaSlicer writes it: macOS Quick Look stretched the wide card picture into a
 * square, so it is set in the middle of one, the sides filled with its own background.
 */
export async function exportThumbnail(format: string, shapes: readonly { id: string; kind?: string; hole?: boolean; hidden?: boolean; imagePlate?: unknown }[]): Promise<Uint8Array | undefined> {
  if (format !== "3mf") return undefined;
  // Like the file: no hidden shapes, no reference images, no rulers and no loose holes (the file holds none of them).
  // Nothing left shows nothing (an empty list would show all).
  const shown = shapes.filter((shape) => !shape.hidden && !shape.imagePlate && shape.kind !== "ruler" && !shape.hole);
  if (shown.length === 0) return undefined;
  // The whole picture (capture, decoding, drawing, PNG) waits at most this long: any of its steps can stand still in a hidden tab.
  return withinDeadline(squareThumbnail(shown.map((shape) => shape.id)), EXPORT_PICTURE_DEADLINE_MS);
}

function withinDeadline<T>(work: Promise<T | undefined>, deadlineMs: number): Promise<T | undefined> {
  work.catch(() => undefined);
  return Promise.race([work, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), deadlineMs))]);
}

async function squareThumbnail(ids: readonly string[]): Promise<Uint8Array | undefined> {
  const picture = await capturedDesignPicture(ids);
  if (!picture) return undefined;
  try {
    const image = new Image();
    image.src = picture;
    await image.decode();
    const side = Math.max(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return undefined;
    context.drawImage(image, 0, 0);
    context.fillStyle = `rgb(${cornerColor(context, image.width, image.height).join(", ")})`;
    context.fillRect(0, 0, side, side);
    context.drawImage(image, Math.round((side - image.width) / 2), Math.round((side - image.height) / 2));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
  } catch {
    return undefined; // The file goes without a picture; an export never fails over it.
  }
}

/**
 * The colour the picture's four corners share most: a single pixel can sit on a grid line or the plate's edge, which
 * would paint the whole margin in the line's colour.
 */
function cornerColor(context: CanvasRenderingContext2D, width: number, height: number): [number, number, number] {
  const block = Math.max(1, Math.min(8, width, height));
  const count = new Map<number, number>();
  for (const [x, y] of [[0, 0], [width - block, 0], [0, height - block], [width - block, height - block]]) {
    const data = context.getImageData(x, y, block, block).data;
    for (let index = 0; index < data.length; index += 4) {
      const key = (data[index] << 16) | (data[index + 1] << 8) | data[index + 2];
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  }
  let best = 0;
  let bestCount = -1;
  for (const [key, n] of count) if (n > bestCount) { best = key; bestCount = n; }
  return [(best >> 16) & 255, (best >> 8) & 255, best & 255];
}

/** The card picture as a PNG the server will take, or nothing. */
export async function projectThumbnailBlob(thumbnailUrl: string | null | undefined): Promise<Blob | null> {
  if (!thumbnailUrl) return null;
  try {
    const blob = await (await fetch(thumbnailUrl)).blob();
    if (blob.type !== "image/png" || blob.size === 0 || blob.size > 5 * 1024 * 1024) return null;
    return blob;
  } catch {
    return null;
  }
}

/**
 * The card picture as PNG bytes for a backup, or nothing. A picture kept as a data address is
 * read without fetching it.
 */
export async function projectThumbnailPngBytes(thumbnailUrl: string | null | undefined): Promise<Uint8Array | null> {
  if (!thumbnailUrl) return null;
  const inline = /^data:image\/png;base64,(.+)$/.exec(thumbnailUrl);
  if (inline) {
    try {
      const text = atob(inline[1]);
      const bytes = new Uint8Array(text.length);
      for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
      return bytes;
    } catch {
      return null;
    }
  }
  if (thumbnailUrl.startsWith("data:")) return null;
  const blob = await projectThumbnailBlob(thumbnailUrl);
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

/** PNG bytes from a backup as the data address a card picture is handed over with. */
export function pngDataUrl(bytes: Uint8Array) {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return `data:image/png;base64,${btoa(text)}`;
}

/** Hands a backup ZIP to the browser as a download. */
export function downloadBackup(zip: Blob, fileName: string) {
  const url = URL.createObjectURL(zip);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * On an iPhone or iPad a backup goes out through the share sheet, where "Save to Files" lets one pick the folder,
 * instead of as a download: Safari asks about every download with its own "Do you want to download ... on
 * layerling.com?", which reads as if the file went to the website (mail from Jürgen Keller, 03.12.2026). The ZIP as
 * the file to share, or null where the share sheet cannot take it - every other device, and an older iOS - and the
 * download stays.
 */
export function backupShareFile(zip: Blob, fileName: string, nav: Navigator | undefined = typeof navigator === "undefined" ? undefined : navigator): File | null {
  if (!nav || !isAppleTouchDevice(nav.userAgent, nav.maxTouchPoints)) return null;
  if (typeof nav.share !== "function" || typeof nav.canShare !== "function") return null;
  // A backup is a ZIP; the design list (Discussion #2763) says it is a CSV.
  const file = new File([zip], fileName, { type: zip.type || "application/zip" });
  try {
    return nav.canShare({ files: [file] }) ? file : null;
  } catch {
    return null;
  }
}

/**
 * What became of a backup handed to the share sheet: "saved" once something took it, "cancelled" when the sheet was
 * closed without that, "needsTap" when the browser wants a fresh tap first (the tap on Back up is too long ago after
 * the designs were packed), "failed" for anything else, which the download then covers.
 */
export type BackupShareResult = "saved" | "cancelled" | "needsTap" | "failed";

export function backupShareErrorResult(error: unknown): Exclude<BackupShareResult, "saved"> {
  const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name: unknown }).name) : "";
  if (name === "AbortError") return "cancelled";
  if (name === "NotAllowedError") return "needsTap";
  return "failed";
}

export async function shareBackupFile(file: File, nav: Navigator = navigator): Promise<BackupShareResult> {
  try {
    await nav.share({ files: [file] });
    return "saved";
  } catch (error) {
    return backupShareErrorResult(error);
  }
}

/**
 * The message after a backup, with "1 design" and "1 custom shape" in the singular (mail from Jürgen Keller,
 * 03.12.2026: "1 Entwürfe in ... gesichert").
 */
export function backupDoneKey(count: number, shapes: number) {
  if (!shapes) return count === 1 ? "notice.backupDoneOne" : "notice.backupDone";
  if (count === 1) return shapes === 1 ? "notice.backupDoneWithShapesOneEach" : "notice.backupDoneWithShapesOneDesign";
  return shapes === 1 ? "notice.backupDoneWithShapesOneShape" : "notice.backupDoneWithShapes";
}

type BackupWriter = ReturnType<typeof createBackupWriter>;

type StoreDesign = { fileName: string; name: string; path?: string; revision?: string; thumbnailUrl?: string };

/**
 * Every design of the server, in its folders, with its card picture, and the folders with nothing
 * in them, written into `writer`: a ZIP that "Restore backup" brings back. `onProgress` hears of
 * each design before it is fetched; one that cannot be read is left out and named in `skipped`,
 * as in the browser's backup.
 */
export async function writeServerBackup(writer: BackupWriter, fallbackName: string, onProgress: (index: number, total: number, name: string) => void) {
  const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?all=1`, { cache: "no-store" });
  const payload = await response.json().catch(() => null) as { projects?: StoreDesign[]; emptyFolders?: string[]; truncated?: boolean; error?: string } | null;
  if (!response.ok) throw new Error(payload?.error ?? `HTTP ${response.status}`);
  if (!payload) throw new Error(`HTTP ${response.status}`);
  // An older server answers `all=1` with the top folder only: a backup of that would quietly leave out the folders.
  if (!Array.isArray(payload.emptyFolders)) throw new Error("This server cannot list all of its designs yet");
  const designs = Array.isArray(payload.projects) ? payload.projects : [];
  const folderNames = (path: string | undefined) => (path ?? "").split("/").filter(Boolean);
  const names = backupEntryPaths(designs.map((design) => ({ name: design.name, folder: folderNames(design.path) })), fallbackName);
  const skipped: string[] = [];
  for (let index = 0; index < designs.length; index += 1) {
    onProgress(index + 1, designs.length, designs[index].name);
    const query = new URLSearchParams({ fileName: designs[index].fileName });
    if (designs[index].path) query.set("path", designs[index].path!);
    const file = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { cache: "no-store" }).catch(() => null);
    if (!file?.ok) {
      skipped.push(designs[index].name);
      continue;
    }
    const bytes = await file.arrayBuffer().then((buffer) => new Uint8Array(buffer), () => null);
    if (!bytes) {
      skipped.push(designs[index].name);
      continue;
    }
    writer.add(names[index], bytes);
    // Ask for the picture at the revision just fetched: a save between `?all=1` and here makes the listed
    // thumbnailUrl a 404, which would quietly drop the picture from the backup.
    const revision = file.headers.get("etag")?.replace(/^W\//, "").replace(/^"|"$/g, "");
    const listedUrl = designs[index].thumbnailUrl;
    const thumbnailUrl = revision && (listedUrl || (designs[index].revision && revision !== designs[index].revision))
      ? sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: designs[index].fileName, path: designs[index].path, revision })
      : listedUrl;
    const thumbnail = await projectThumbnailPngBytes(thumbnailUrl).catch(() => null);
    if (thumbnail) writer.add(backupThumbnailPath(names[index]), thumbnail);
  }
  backupFolderPaths((payload.emptyFolders ?? []).map(folderNames)).forEach((name) => writer.add(name, new Uint8Array()));
  return { count: designs.length - skipped.length, skipped, truncated: Boolean(payload.truncated) };
}

/**
 * The custom shapes of the server, in the same folder and list as the browser's in a backup, so
 * "Restore backup" puts them among the custom shapes of a browser. The server keeps no body count
 * or fingerprint beside a shape, so each one is read to work them out, as for a loose shape file.
 * Throws when they cannot be read as a whole.
 */
export async function serverCustomShapesBackupEntries() {
  const listed = await listServerCustomShapes();
  // Only asked for once the server has given its designs: no answer means they cannot be read, not that there are none.
  if (!listed) throw new Error("Could not list the custom shapes on the server");
  if (listed.shapes.length === 0) return { entries: [] as BackupEntry[], count: 0, skipped: [] as string[] };
  // The fingerprint needs the mesh code, which the start page does not load otherwise.
  const { customShapeFingerprint } = await loadRepairing(() => import("@/lib/customShapePackage"));
  const shapes: CustomShapeBackupItem[] = [];
  const skipped: string[] = [];
  // The fingerprint measures texts in the font the shape brought; no design opened later is offered it.
  let fontsRead: (() => void) | undefined;
  try {
    for (const shape of listed.shapes) {
      // One shape that cannot be read (damaged, or deleted meanwhile) is left out and named, as a design is in
      // writeServerBackup; before, it cost the backup every other shape (Antigravity round 31).
      let bytes: Uint8Array;
      let revision: string | undefined;
      let bodies: WorkplaneShape[];
      try {
        const downloaded = await readServerCustomShapeWithRevision(shape);
        bytes = downloaded.bytes;
        revision = downloaded.revision;
        const { importLylProject, readingPassingFonts } = await loadRepairing(() => import("@/lib/lylProject"));
        fontsRead ??= readingPassingFonts();
        bodies = (await importLylProject(bytes, { inPassing: true })).shapes;
      } catch {
        skipped.push(shape.name);
        continue;
      }
      // Without its picture it is still kept. Ask for the picture at the revision just fetched, as writeServerBackup
      // does: a save between listing and here makes shape.thumbnailUrl a 404.
      const listedUrl = shape.thumbnailUrl;
      const shapePath = shape.folder ? `${CUSTOM_SHAPES_FOLDER}/${shape.folder}` : CUSTOM_SHAPES_FOLDER;
      const thumbnailUrl = revision && (listedUrl || (shape.revision && revision !== shape.revision))
        ? sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: shape.fileName, path: shapePath, revision })
        : listedUrl;
      const thumbnail = await projectThumbnailPngBytes(thumbnailUrl).catch(() => null);
      shapes.push({
        bytes,
        name: shape.name,
        createdAt: shape.updatedAt,
        thumbnail: thumbnail ? pngDataUrl(thumbnail) : "",
        bodyCount: bodies.length,
        fingerprint: bodies.length ? customShapeFingerprint(bodies) : undefined,
        ...(shape.folder ? { folder: shape.folder } : {}),
      });
    }
  } finally {
    fontsRead?.();
  }
  return { entries: packCustomShapesBackup(shapes, listed.folders), count: shapes.length, skipped };
}
