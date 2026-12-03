import { listServerCustomShapes, readServerCustomShape } from "@/lib/customShapesServer";
import { isAppleTouchDevice } from "@/lib/fileAccept";
import { importLylProject } from "@/lib/lylProject";
import { packCustomShapesBackup, type CustomShapeBackupItem } from "@/lib/myShapes";
import { backupEntryPaths, backupFolderPaths, backupThumbnailPath, createBackupWriter, type BackupEntry } from "@/lib/projectBackup";
import { SHARED_PROJECTS_ENDPOINT } from "@/lib/sharedProjectsEndpoint";

/*
 * The browser side of a backup: card pictures as PNG bytes, the ZIP handed over as a download, and
 * the designs of the server gathered into the same kind of ZIP as the browser's own.
 */

/**
 * The picture of the design as its card shows it, for the file it is saved in (#1226), or "" when the view cannot give
 * one: a view of no size (a hidden tab) throws at once. The file then goes without it; saving never fails over it.
 */
export async function capturedDesignPicture(onlyIds?: readonly string[]): Promise<string> {
  try {
    return (await window.layerlingCaptureCanvasAsync?.(onlyIds)) ?? "";
  } catch {
    return "";
  }
}

/**
 * The picture a 3MF carries, of only the shapes in it (one file per plate shows its plate); none for other formats or
 * when the view gives none. Square, as PrusaSlicer writes it: macOS Quick Look stretched the wide card picture into a
 * square, so it is set in the middle of one, the sides filled with its own background.
 */
export async function exportThumbnail(format: string, shapes: readonly { id: string }[]): Promise<Uint8Array | undefined> {
  if (format !== "3mf") return undefined;
  const picture = await capturedDesignPicture(shapes.map((shape) => shape.id));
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
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    context.fillStyle = `rgb(${red}, ${green}, ${blue})`;
    context.fillRect(0, 0, side, side);
    context.drawImage(image, Math.round((side - image.width) / 2), Math.round((side - image.height) / 2));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
  } catch {
    return undefined; // The file goes without a picture; an export never fails over it.
  }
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
  const file = new File([zip], fileName, { type: "application/zip" });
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

type StoreDesign = { fileName: string; name: string; path?: string; thumbnailUrl?: string };

/**
 * Every design of the server, in its folders, with its card picture, and the folders with nothing
 * in them, written into `writer`: a ZIP that "Restore backup" brings back. `onProgress` hears of
 * each design before it is fetched; one that cannot be read is left out and named in `skipped`,
 * as in the browser's backup.
 */
export async function writeServerBackup(writer: BackupWriter, fallbackName: string, onProgress: (index: number, total: number, name: string) => void) {
  const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?all=1`, { cache: "no-store" });
  const payload = await response.json() as { projects?: StoreDesign[]; emptyFolders?: string[]; error?: string };
  if (!response.ok) throw new Error(payload.error ?? `HTTP ${response.status}`);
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
    writer.add(names[index], new Uint8Array(await file.arrayBuffer()));
    const thumbnail = await projectThumbnailPngBytes(designs[index].thumbnailUrl).catch(() => null);
    if (thumbnail) writer.add(backupThumbnailPath(names[index]), thumbnail);
  }
  backupFolderPaths((payload.emptyFolders ?? []).map(folderNames)).forEach((name) => writer.add(name, new Uint8Array()));
  return { count: designs.length - skipped.length, skipped };
}

/**
 * The custom shapes of the server, in the same folder and list as the browser's in a backup, so
 * "Restore backup" puts them among the custom shapes of a browser. The server keeps no body count
 * or fingerprint beside a shape, so each one is read to work them out, as for a loose shape file.
 */
export async function serverCustomShapesBackupEntries() {
  const listed = await listServerCustomShapes();
  if (!listed || listed.shapes.length === 0) return { entries: [] as BackupEntry[], count: 0 };
  // The fingerprint needs the mesh code, which the start page does not load otherwise.
  const { customShapeFingerprint } = await import("@/lib/customShapePackage");
  const shapes: CustomShapeBackupItem[] = [];
  for (const shape of listed.shapes) {
    const bytes = await readServerCustomShape(shape);
    const bodies = (await importLylProject(bytes)).shapes;
    const thumbnail = await projectThumbnailPngBytes(shape.thumbnailUrl);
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
  return { entries: packCustomShapesBackup(shapes, listed.folders), count: shapes.length };
}
