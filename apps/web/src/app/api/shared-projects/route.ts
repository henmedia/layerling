import { randomUUID } from "crypto";
import { constants as fsConstants, promises as fs } from "fs";
import { Readable } from "stream";
import path from "path";
import { NextResponse } from "next/server";
import { designMatchesQuery, designQuery, nameMatchesQuery } from "@/lib/designSearch";
import { inspectLylProjectPackage, LYL_LIMITS, LYL_MEDIA_TYPE } from "@/lib/lylProject";
import { originMatchesRequest } from "@/lib/sameOrigin";
import { CUSTOM_SHAPES_FOLDER } from "@/lib/customShapesServer";
import { storeFolderNameOnDisk, storeFolderNameProblem } from "@/lib/storeFolderName";
import { normalizeDesignDescription } from "@/lib/designDescription";
import { acquireStoreLock, folderIsHeld, folderPlace, freshLocksIn, insist, isStoreLockName, releaseStoreLocks, STALE_LOCK_MS, type HeldStoreLock } from "@/lib/storeLock";
import { temporaryName, temporaryStarts } from "@/lib/storeTemporary";
import { EMBED_HOST_ORIGINS_ENV, parseHostOrigins } from "@/lib/embedHost";
import { canonicalUserIdentity, decodeHeaderIdentity, legacyUserFolderName, userFolderName } from "@/lib/userFolderName";

export const runtime = "nodejs";
export const revalidate = false;

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const USER_HEADER_ENV = "LAYERLING_USER_HEADER";
/** Signed-in users who may read every user's folder (Discussion #2536), separated by commas. */
const TEACHERS_ENV = "LAYERLING_TEACHERS";
/** Where each signed-in user's own folder lies; to a teacher it is the read-only folder of the students. */
const STUDENTS_FOLDER = ".users";
const SHARED_THUMBNAILS_DIR = ".thumbnails";
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
/** A description is 2000 characters at most (designDescription.ts); a file beyond this is not one the app wrote. */
const MAX_DESCRIPTION_BYTES = 16 * 1024;
const MAX_MULTIPART_OVERHEAD_BYTES = 1024 * 1024;
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
/** Grenzen der Suche: so viele Treffer, so tief, so viele Ordner. */
const SEARCH_RESULT_LIMIT = 200;
const SEARCH_DEPTH_LIMIT = 12;
const SEARCH_FOLDER_LIMIT = 2000;
/** What an export can be called on the server (#779): the files a slicer or a laser software opens. */
const EXPORT_FILE_EXTENSIONS = ["stl", "3mf", "obj", "step", "stp", "svg", "dxf", "png", "pdf"];
/** As store.php: an SVG is read whole to be checked. */
const MAX_SVG_EXPORT_BYTES = 32 * 1024 * 1024;

type SharedProjectFile = {
  fileName: string;
  path: string;
  name: string;
  updatedAt: number;
  size: number;
  revision: string;
  thumbnailUrl?: string;
  /** The design's description (Discussion #2278), when one came with its last save. */
  description?: string;
};

/** A refusal with the status it deserves, so handlers can simply throw. */
class RequestFailure extends Error {
  constructor(message: string, readonly status: number, readonly extra: Record<string, unknown> = {}) {
    super(message);
  }
}

function failureResponse(error: unknown, fallback: string, fallbackStatus = 500) {
  if (error instanceof RequestFailure) {
    return NextResponse.json({ error: error.message, ...error.extra }, { status: error.status });
  }
  return NextResponse.json({ error: shownErrorText(error, fallback) }, { status: fallbackStatus });
}

/**
 * What the browser is told about an error. One the file system raised ("ENOTEMPTY: directory not empty, rename
 * '/data/abc' -> ...") carries the server's own paths and is not for the user to read: it goes to the server's log,
 * and the browser gets the plain sentence.
 */
function shownErrorText(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (typeof (error as NodeJS.ErrnoException).code === "string" || typeof (error as NodeJS.ErrnoException).syscall === "string") {
    console.error("shared-projects:", error);
    return fallback;
  }
  return error.message;
}

/**
 * A step on the disk that failed: store.php answers each with a sentence of its own and 500, so the route does too.
 * What the file system said carries the server's paths and goes to the log. A refusal thrown inside the step
 * (a name that is taken) stays what it is.
 */
function diskFailure(failure: RequestFailure) {
  return (error: unknown): never => {
    if (error instanceof RequestFailure) throw error;
    console.error("shared-projects:", error);
    throw failure;
  };
}

/**
 * The request's body, read no further than `limit` bytes. Content-Length alone is no limit: a request sent in chunks
 * declares none, and its whole body would be held in memory before anything looked at its size.
 */
async function limitedBody(request: Request, limit: number, tooLarge: string) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => undefined);
      throw new RequestFailure(tooLarge, 413);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

type AuthenticatedUser = {
  canonical: string;
  folder: string;
  legacyFolder: string | null;
};

/**
 * Detects the authenticated user when configured with LAYERLING_USER_HEADER.
 * If the setting is unset or empty, header-based user isolation is disabled.
 *
 * Returns the canonical identity and folder name if authenticated, or null if disabled / unauthenticated.
 */
function authenticatedUser(request: Request): AuthenticatedUser | null {
  const headerName = process.env[USER_HEADER_ENV]?.trim();
  if (!headerName) {
    return null;
  }

  const raw = request.headers.get(headerName);
  if (typeof raw !== "string") {
    return null;
  }
  const decoded = decodeHeaderIdentity(raw);
  const canonical = canonicalUserIdentity(decoded);
  if (!canonical) {
    return null;
  }
  const folder = userFolderName(decoded);
  if (!folder) {
    return null;
  }
  return { canonical, folder, legacyFolder: legacyUserFolderName(raw) };
}

/**
 * Whether the signed-in user is named in LAYERLING_TEACHERS (Discussion #2536). Compared by full canonical identity
 * from the configured header, never by a shortened folder name.
 */
function isTeacher(request: Request) {
  const me = authenticatedUser(request);
  if (!me) return false;
  return (process.env[TEACHERS_ENV] ?? "").split(",").map(canonicalUserIdentity).includes(me.canonical);
}

/** The rest of a path that goes into the students' folder (".users/anna" gives "anna"), or null when it does not. */
function studentsPathRest(requested: string | null): string | null {
  const segments = (requested ?? "").replace(/\\/g, "/").trim().replace(/^\/+|\/+$/g, "").split("/");
  if (segments[0].trim() !== STUDENTS_FOLDER) return null;
  return segments.slice(1).join("/");
}

/**
 * A teacher reads the students' designs but never writes there: their files stay as the students left them. A
 * write into that folder gets a sentence of its own instead of "That folder name is not allowed".
 */
function refuseWritesToStudents(request: Request, requestUrl: URL) {
  if (!isTeacher(request)) return;
  // A design or a folder moved there (moveTo, moveFolderTo) would be a write into it too.
  const targets = [requestUrl.searchParams.get("path"), requestUrl.searchParams.get("moveTo"), requestUrl.searchParams.get("moveFolderTo")];
  if (targets.some((target) => target !== null && studentsPathRest(target) !== null)) {
    throw new RequestFailure("Designs of students can only be read", 403);
  }
}

type SharedProjectsLocation = {
  root: string;
  usersBase?: string;
  userFolder?: string;
  legacyFolder?: string | null;
};

function sharedProjectsLocation(request?: Request): SharedProjectsLocation | null {
  const configured = (process.env[SHARED_PROJECTS_ENV])?.trim();
  if (!configured) return null;
  const base = path.resolve(configured);
  if (!request) return { root: base };
  const user = authenticatedUser(request);
  if (user) {
    const usersBase = path.join(base, STUDENTS_FOLDER);
    return {
      root: path.join(usersBase, user.folder),
      usersBase,
      userFolder: user.folder,
      legacyFolder: user.legacyFolder,
    };
  }
  return { root: base };
}

function sharedProjectsDirectory(request?: Request) {
  return sharedProjectsLocation(request)?.root ?? null;
}

/**
 * The store's own folder, made if it is missing. When that fails, the bare
 * system error ("EACCES: permission denied, mkdir '/data'") leaves people
 * guessing where the path came from (#114); say which setting it is and what
 * to mount. When creating a new user folder whose name changed from an earlier
 * short folder that exists on disk, logs one hint line without moving anything.
 */
async function ensureSharedRoot(location: SharedProjectsLocation) {
  const { root, usersBase, userFolder, legacyFolder } = location;
  try {
    if (usersBase && userFolder) {
      await fs.mkdir(usersBase, { recursive: true });
      let created = false;
      try {
        await fs.mkdir(root);
        created = true;
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code !== "EEXIST" || !(await isFolder(root))) {
          throw error;
        }
      }
      if (created && legacyFolder && legacyFolder !== userFolder) {
        const legacyStat = await fs.lstat(path.join(usersBase, legacyFolder)).catch(() => null);
        if (legacyStat?.isDirectory()) {
          console.warn(
            `shared-projects: created user folder .users/${userFolder}; an earlier folder .users/${legacyFolder} exists. Nothing was moved automatically - if it belongs to this user, rename or merge it manually.`,
          );
        }
      }
      return;
    }
    await fs.mkdir(root, { recursive: true });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new RequestFailure(
      `The shared folder ${root} from ${SHARED_PROJECTS_ENV} cannot be created (${reason}). Mount a writable folder at ${root}, or set ${SHARED_PROJECTS_ENV} to the folder you mounted. In Docker, apply a changed setting with "docker compose up -d"; "restart" keeps the old one.`,
      500,
      // The store is switched on, only not usable: the start page shows the error, as before.
      { enabled: true, projects: [] },
    );
  }
}

/**
 * The first characters of a name, counted as store.php counts them: whole characters, not UTF-16 units. slice()
 * cut an emoji at the limit in half, and a name of 115 characters that store.php wrote was refused here as invalid
 * when some of them lie beyond U+FFFF.
 */
function firstCharacters(text: string, count: number) {
  return Array.from(text).slice(0, count).join("");
}

const ASCII_WHITESPACE_EDGE = /^[ \t\r\n\v\f]+|[ \t\r\n\v\f]+$/g;

function trimAsciiWhitespace(value: string) {
  return value.replace(ASCII_WHITESPACE_EDGE, "");
}

/** The longest name of a design, without its ending. */
const SHARED_STEM_LENGTH = 115;

function sharedProjectStem(requestedName: string, wideSpaces = true) {
  const base = path.basename(requestedName.replace(/\.(lyl|skf)$/i, ""))
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");
  // Without the wide spaces it is the rule store.php wrote names by before wide blanks counted as spaces.
  const collapsed = wideSpaces ? base.replace(/\s+/g, " ").trim() : trimAsciiWhitespace(base.replace(/[ \t\r\n\v\f]+/g, " "));
  // No dot in front, as in an export's name: a ".plan.lyl" is written but shown in no list.
  const withoutLeadingDots = wideSpaces ? collapsed.replace(/^[.\s]+/, "") : collapsed.replace(/^[. ]+/, "");
  // No blank at the end of the cut: read back it would be trimmed, and the design could not be opened under its name.
  const cut = firstCharacters(withoutLeadingDots, SHARED_STEM_LENGTH);
  return (wideSpaces ? cut.trimEnd() : trimAsciiWhitespace(cut)) || "Untitled project";
}

/**
 * The letters U+00C0 to U+00FF as a list sorts them: without their accent, in lower case ("*" is no letter and
 * stays). The same line is in store.php (SORT_FOLD); keep the two in step.
 */
const SORT_FOLD = "a a a a a a ae c e e e e i i i i d n o o o o o * o u u u u y th ss a a a a a a ae c e e e e i i i i d n o o o o o * o u u u u y th y".split(" ");

/**
 * The order of names in a list, the same in store.php (compare_names): A-Z in lower case and the letters of
 * Latin-1 without their accent ("\u00c4pfel" beside "apfel", not behind "Zebra"), then compared character by
 * character by their Unicode number; names that are equal that way go by their spelling as it is. localeCompare
 * follows the server's locale, which store.php cannot repeat.
 */
function sharedNameOrder(a: string, b: string) {
  const key = (name: string) => name.replace(/[A-Z\u00c0-\u00ff]/g, (letter) => {
    if (letter <= "Z") return letter.toLowerCase();
    const folded = SORT_FOLD[letter.charCodeAt(0) - 0xc0];
    return folded === "*" ? letter : folded;
  });
  // UTF-8 compared byte by byte is the order of the Unicode numbers.
  return Buffer.compare(Buffer.from(key(a), "utf8"), Buffer.from(key(b), "utf8")) || Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/** Newest first; designs saved at the same moment go by name, so both servers list them alike. */
function sharedProjectOrder(a: SharedProjectFile, b: SharedProjectFile) {
  return b.updatedAt - a.updatedAt || sharedNameOrder(a.fileName, b.fileName);
}

/**
 * A name without the ending of a web page or a script in its middle: "Lid.html.lyl" is written as "Lid_html.lyl", as in
 * store.php (without_page_ending), which says why. A file that is there under such a name keeps it.
 */
function withoutPageEnding(stem: string) {
  return stem.replace(/\.(?=(?:s?html?|ph(?:p[0-9]*|ps|tml?|t|ar))(?:\.|$))/gi, "_");
}

/** The name a new shared project is written under. Saving always writes .lyl. */
function safeProjectFileName(requestedName: string) {
  return `${withoutPageEnding(sharedProjectStem(requestedName))}.lyl`;
}

/**
 * The name of a file that is already in the folder. A project saved before the
 * rename is an .skf and keeps that name - it is downloaded and deleted under it.
 * The ending stays as it is written: a "Box.LYL" put into the folder by hand is
 * listed, so it must open, move and be deleted under that name (as in store.php).
 */
function existingProjectFileName(requestedName: string) {
  const extension = /\.(lyl|skf)$/i.exec(requestedName)?.[0] ?? ".lyl";
  // A file written before wide spaces (a no-break space, say) counted as spaces keeps such a space in its name:
  // it is listed, so it must still open, move, be renamed and deleted under the name it has (as in store.php).
  const asWritten = `${sharedProjectStem(requestedName, false)}${extension}`;
  if (asWritten === requestedName) return asWritten;
  // Up to 1.212.0 a name cut right behind a blank kept the blank: such a file is listed and must open as well.
  const stem = requestedName.slice(0, -extension.length);
  if (requestedName.endsWith(extension) && stem.endsWith(" ") && Array.from(stem).length === SHARED_STEM_LENGTH && `${stem.slice(0, -1)}${extension}` === asWritten) return requestedName;
  return `${sharedProjectStem(requestedName)}${extension}`;
}

/** Windows gives ".secret.lyl" a second, short name without the dot ("SECRET~1.LYL"): realpath says what it is really called. */
async function isHiddenWindowsAlias(filePath: string) {
  if (process.platform !== "win32") return false;
  const resolved = await fs.realpath(filePath).catch(() => null);
  return resolved !== null && path.basename(resolved).startsWith(".");
}

/**
 * Turns the path from the query into a real directory inside the store.
 *
 * This is the one place where something from the network chooses a location on
 * disk, so it is deliberately narrow: every segment is judged on its own by the
 * rules the dialog uses (`storeFolderNameProblem`, shared with store.php), and
 * the resolved result must still sit inside the store.
 */
async function resolveFolder(root: string, requested: string | null, mustExist = true, adding = false) {
  // Only plain spaces go here: a wide space at either end may belong to a folder made before those counted as spaces.
  const trimmed = trimAsciiWhitespace((requested ?? "").replace(/\\/g, "/")).replace(/^\/+|\/+$/g, "");
  if (!trimmed) return root;
  const rawSegments = trimmed.split("/");
  const asWritten = rawSegments.map((segment) => trimAsciiWhitespace(segment));
  const segments = rawSegments.map((segment) => segment.trim());
  for (const segment of segments) {
    // Folders that already exist under a bare Windows device name stay reachable, renamable and deletable.
    const problem = storeFolderNameProblem(segment, []);
    if (problem !== null && problem !== "reserved") throw new RequestFailure("That folder name is not allowed", 400);
  }
  const candidate = path.join(root, ...segments);
  if (!mustExist) return candidate;
  let resolved: string | null = null;
  if (
    asWritten.some((segment, index) => segment !== segments[index])
    && asWritten.every((segment) => {
      const problem = storeFolderNameProblem(segment, []);
      return !segment.startsWith(".") && segment.length <= 80 && (problem === null || problem === "reserved");
    })
  ) {
    // Such a folder is listed, so it must still open; looked for first when an old wide-space folder sits beside a plain one.
    resolved = await fs.realpath(path.join(root, ...asWritten)).catch(() => null);
  }
  if (!resolved) resolved = await fs.realpath(candidate).catch(() => null);
  if (!resolved && adding && process.platform === "win32") {
    // createFolder has made "Parts." as "Parts" here, and a restored backup goes on with the name it asked for. Only
    // what adds something finds it so: a delete or a rename must never reach a neighbour of another name.
    resolved = await fs.realpath(path.join(root, ...segments.map((segment) => storeFolderNameOnDisk(segment, true)))).catch(() => null);
  }
  // Windows names a folder that is just being removed outside the store until the last one looking at it is through.
  if (resolved?.includes("\\$Extend\\$Deleted\\")) resolved = null;
  const rootReal = await fs.realpath(root);
  if (!resolved) throw new RequestFailure("That folder is not on the server", 404);
  // realpath has followed every link by now, so this catches the ways out.
  if (resolved !== rootReal && !resolved.startsWith(rootReal + path.sep)) {
    throw new RequestFailure("That folder is not allowed", 400);
  }
  // Windows gives ".users" a second, short name without the dot ("USERS~1"): realpath says what it is really called.
  if (process.platform === "win32" && path.relative(rootReal, resolved).split(path.sep).some((name) => name.startsWith("."))) {
    throw new RequestFailure("That folder name is not allowed", 400);
  }
  if (!(await isFolder(resolved))) throw new RequestFailure("That folder is not on the server", 404);
  // Same folder, but under the root the caller passed in. When the root sits behind a link (on macOS /var is a link to
  // /private/var), the real path would make every folder look outside the store to the callers that compare it with root.
  return path.join(root, path.relative(rootReal, resolved));
}

/** The part of a path that goes back to the browser, always with forward slashes. */
function folderKey(root: string, folder: string) {
  if (folder === root) return "";
  return path.relative(root, folder).split(path.sep).join("/");
}

function revisionForStat(stat: { size: number; mtimeMs: number }) {
  return `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
}

function sharedThumbnailPath(folder: string, fileName: string, revision: string) {
  return path.join(folder, SHARED_THUMBNAILS_DIR, `${fileName}.${revision}.png`);
}

/**
 * The design's description (Discussion #2278) lies beside its picture, named after the same revision, so a
 * listing has it without opening a single .lyl. The one inside the .lyl stays the true one; this is what the
 * app sends along when it saves.
 */
function sharedDescriptionPath(folder: string, fileName: string, revision: string) {
  return path.join(folder, SHARED_THUMBNAILS_DIR, `${fileName}.${revision}.txt`);
}

/** The description of a file as it is now, or "". Found like its picture, also after a sync changed the time (#1874). */
async function readSharedDescription(folder: string, fileName: string, stat: { size: number; mtimeMs: number }, names?: SharedThumbnailNames) {
  const found = await findSharedThumbnail(folder, fileName, stat, names, "txt");
  if (!found || found.imageStat.size > MAX_DESCRIPTION_BYTES) return "";
  return normalizeDesignDescription(await fs.readFile(found.imagePath, "utf8").catch(() => ""));
}

/**
 * The picture folder of a folder, made when it is missing. Never with the folder itself: that one is there, or it has
 * been renamed or removed, and must not come back empty.
 */
async function makePictureFolder(folder: string) {
  await fs.mkdir(path.join(folder, SHARED_THUMBNAILS_DIR)).catch(() => undefined);
}

/**
 * Takes the picture and the description of a design along to its new place or name, or (`copy`) gives a copy of it its
 * own. What is left under the old name goes only then: one that cannot follow (the picture folder there belongs to
 * somebody else) stays where it is, and the design is moved all the same. `sameFile`: only the spelling of the name
 * changes, and a disk may keep the old one for what has been carried (a Mac's, for an umlaut in one sign or in two).
 */
async function carryPictures(
  from: { folder: string; fileName: string; stat: { size: number; mtimeMs: number } },
  to: { folder: string; fileName: string; revision: string },
  { copy = false, sameFile = false } = {},
) {
  const carried = { png: false, txt: false };
  for (const extension of ["png", "txt"] as const) {
    const found = await findSharedThumbnail(from.folder, from.fileName, from.stat, undefined, extension);
    const wanted = found !== null && (extension === "png" || found.imageStat.size <= MAX_DESCRIPTION_BYTES);
    if (wanted) {
      await makePictureFolder(to.folder);
      const target = (extension === "png" ? sharedThumbnailPath : sharedDescriptionPath)(to.folder, to.fileName, to.revision);
      carried[extension] = await (copy ? fs.copyFile(found.imagePath, target) : fs.rename(found.imagePath, target)).then(() => true, () => false);
    }
    if (!copy && (carried[extension] || !wanted)) await removeSharedThumbnails(from.folder, from.fileName, sameFile && carried[extension] ? [to.revision] : [], [extension]);
  }
  const description = carried.txt ? await fs.readFile(sharedDescriptionPath(to.folder, to.fileName, to.revision), "utf8").catch(() => "") : "";
  return { hasThumbnail: carried.png, description: normalizeDesignDescription(description) };
}

function withDescription(record: SharedProjectFile, description: string): SharedProjectFile {
  return description ? { ...record, description } : record;
}

type SharedThumbnail = { name: string; sizeHex: string; timeMicros: number };

/** The pictures ("png") and descriptions ("txt") of one folder by the file they belong to, as sharedThumbnailsOf reads them. */
type SharedThumbnailIndex = Record<"png" | "txt", { files: Map<string, SharedThumbnail[]>; owners: Set<string> }> & { unread?: boolean };

/** The folders' picture names, read and sorted by file once per request: a listing asks for many files of one folder. */
type SharedThumbnailNames = Map<string, Promise<SharedThumbnailIndex>>;

/** A file name as a disk that does not mind case compares it, taken wide: two that such a disk takes for one are one here. */
function foldedName(name: string) {
  return name.normalize("NFC").toLowerCase().toUpperCase().toLowerCase();
}

/**
 * Sorts the names of a picture directory by the file they belong to. Only names of exactly the shape
 * `<fileName>.<size hex>-<time hex>.png` count (`.txt` for a description), so a project whose own name merely starts
 * the same way ("a.lyl" and "a.lyl.1-2.png.lyl") never lends its picture. Looking through all the names once for every
 * file of a folder took seconds for some thousand designs: most have no description, and none was found only at the end.
 */
function indexSharedThumbnails(listing: readonly string[], onlyFor?: string): SharedThumbnailIndex {
  const index: SharedThumbnailIndex = { png: { files: new Map(), owners: new Set() }, txt: { files: new Map(), owners: new Set() } };
  for (const name of listing) {
    if (onlyFor !== undefined && !name.startsWith(`${onlyFor}.`)) continue;
    // Written in capitals by a sync or an old disk, a name is still found under its exact one where case does not count.
    const wide = /^([^]*)\.[0-9a-f]+--?[0-9a-f]+\.(png|txt)$/i.exec(name);
    if (!wide) continue;
    index[wide[2].toLowerCase() as "png" | "txt"].owners.add(foldedName(wide[1]));
    const match = /^([^]*)\.([0-9a-f]{1,13})-([0-9a-f]{1,13})\.(png|txt)$/.exec(name);
    if (!match) continue;
    const { files } = index[match[4] as "png" | "txt"];
    const picture = { name, sizeHex: match[2], timeMicros: parseInt(match[3], 16) };
    const known = files.get(match[1]);
    if (known) known.push(picture);
    else files.set(match[1], [picture]);
  }
  return index;
}

function sharedThumbnailIndex(folder: string, names?: SharedThumbnailNames, onlyFor?: string) {
  const known = names?.get(folder);
  if (known) return known;
  const index = fs.readdir(path.join(folder, SHARED_THUMBNAILS_DIR)).then(
    (listing) => indexSharedThumbnails(listing, names ? undefined : onlyFor),
    // Not there: no pictures. There and not to be listed (rights, a share that hangs): a picture may still be read by its name.
    (error: NodeJS.ErrnoException) => ({ ...indexSharedThumbnails([]), unread: error.code !== "ENOENT" && error.code !== "ENOTDIR" }),
  );
  names?.set(folder, index);
  return index;
}

/** The names in a folder's picture directory that are pictures of this one file, each with the revision it was written under. */
async function sharedThumbnailsOf(folder: string, fileName: string, names?: SharedThumbnailNames, extension: "png" | "txt" = "png") {
  return (await sharedThumbnailIndex(folder, names, fileName))[extension].files.get(fileName) ?? [];
}

/** False when a listing's folder certainly holds no picture ("png") or no description ("txt") of this file. */
async function mayHaveThumbnail(folder: string, fileName: string, names: SharedThumbnailNames, extension: "png" | "txt") {
  const index = await sharedThumbnailIndex(folder, names);
  return index.unread === true || index[extension].owners.has(foldedName(fileName));
}

/**
 * Finds the picture that belongs to a project file (Issue #1874).
 *
 * A picture is stored under the revision of the file it shows, and the revision is the file's size and its
 * modification time. That is exact on one computer. A store folder that a sync program carries to a second
 * computer (Google Drive for desktop, in the report) does not arrive with the same modification time - it was
 * some fifteen seconds off - so there the file has another revision, no picture of that name exists, and the
 * start page showed "No snapshot" for every design saved on the other computer.
 *
 * So when no picture carries the exact revision, a picture of the same file with the same size is taken, the
 * one whose time is nearest to the file's. The size part must still match: a picture of another size is
 * certainly of older contents. A picture of the same size can in principle be of older contents too - an
 * edit outside the app that keeps the file's length to the byte, or a save whose picture has not been synced
 * yet while an old one of that length is still there. A design is a compressed package, so that is rare, and
 * the worst that follows is an outdated picture on the start page until the next save; the saved design, and
 * the revision that guards a save against overwriting someone else's (which stays exact), are not touched.
 *
 * Reading never renames or removes a picture: two computers that see different times for the same file would
 * otherwise take it from each other in turns, with the sync program carrying every change back and forth.
 *
 * The names come from the picture directory itself and are checked against the fixed shape above, so nothing
 * from the request reaches a path here beyond the file name the caller has already validated.
 */
async function findSharedThumbnail(folder: string, fileName: string, stat: { size: number; mtimeMs: number }, names?: SharedThumbnailNames, extension: "png" | "txt" = "png") {
  if (names && !(await mayHaveThumbnail(folder, fileName, names, extension))) return null;
  const revision = revisionForStat(stat);
  const exactPath = (extension === "png" ? sharedThumbnailPath : sharedDescriptionPath)(folder, fileName, revision);
  const exactStat = await regularFileStat(exactPath);
  if (exactStat) return { imagePath: exactPath, imageStat: exactStat, exact: true };

  const sizeHex = stat.size.toString(16);
  const fileMicros = Math.round(stat.mtimeMs * 1000);
  const candidates = (await sharedThumbnailsOf(folder, fileName, names, extension))
    .filter((picture) => picture.sizeHex === sizeHex)
    .sort((a, b) => Math.abs(a.timeMicros - fileMicros) - Math.abs(b.timeMicros - fileMicros));
  for (const candidate of candidates) {
    const imagePath = path.join(folder, SHARED_THUMBNAILS_DIR, candidate.name);
    const imageStat = await regularFileStat(imagePath).catch(() => null);
    if (imageStat) return { imagePath, imageStat, exact: false };
  }
  return null;
}

/**
 * Removes the pictures of a file that no longer show it: after a save every picture but the new one, after a
 * delete, a move or a rename all that are left under the old name.
 *
 * Removing only the picture of the revision this computer saw is not enough since pictures are also found by
 * size (see findSharedThumbnail): the one written on another computer has another time in its name, would
 * stay behind, and could be shown again for later contents that happen to have the same length.
 */
async function removeSharedThumbnails(folder: string, fileName: string, keepRevisions: string[] = [], extensions: ReadonlyArray<"png" | "txt"> = ["png", "txt"]) {
  // The descriptions beside the pictures go by the same rule.
  for (const extension of extensions) {
    const keep = new Set(keepRevisions.map((revision) => `${fileName}.${revision}.${extension}`));
    for (const picture of await sharedThumbnailsOf(folder, fileName, undefined, extension)) {
      if (keep.has(picture.name)) continue;
      await fs.unlink(path.join(folder, SHARED_THUMBNAILS_DIR, picture.name)).catch(() => undefined);
    }
  }
}

/** Relative on purpose: the app may be served from a sub-directory. */
function sharedThumbnailUrl(fileName: string, revision: string, folderPath: string) {
  const query = new URLSearchParams({ fileName, thumbnail: "1", v: revision });
  if (folderPath) query.set("path", folderPath);
  return `/api/shared-projects?${query.toString()}`;
}

function projectRecord(fileName: string, stat: { size: number; mtimeMs: number }, hasThumbnail = false, folderPath = ""): SharedProjectFile {
  const revision = revisionForStat(stat);
  return {
    fileName,
    path: folderPath,
    name: fileName.replace(/\.(lyl|skf)$/i, ""),
    updatedAt: stat.mtimeMs,
    size: stat.size,
    revision,
    ...(hasThumbnail ? { thumbnailUrl: sharedThumbnailUrl(fileName, revision, folderPath) } : {}),
  };
}

function isPng(bytes: Uint8Array) {
  return bytes.byteLength >= PNG_SIGNATURE.byteLength
    && PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

async function sharedProjectRequestBytes(request: Request, limit: number) {
  const contentType = request.headers.get("content-type") ?? "";
  const body = await limitedBody(request, limit, ".lyl file exceeds the shared storage size limit");
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    return { projectBytes: body, thumbnailBytes: null as Uint8Array | null, description: "" };
  }

  const formData = await new Response(body, { headers: { "content-type": contentType } }).formData();
  const project = formData.get("project");
  const thumbnail = formData.get("thumbnail");
  if (!(project instanceof Blob)) throw new Error("Shared project upload is missing its project file");
  const sent = formData.get("description");
  const description = typeof sent === "string" ? normalizeDesignDescription(sent) : "";
  // A design without a picture may still come with its description.
  if (!(thumbnail instanceof Blob) && !description) throw new Error("Shared project upload is missing its thumbnail");
  const projectBytes = new Uint8Array(await project.arrayBuffer());
  const thumbnailBytes = thumbnail instanceof Blob ? new Uint8Array(await thumbnail.arrayBuffer()) : null;
  if (thumbnailBytes && thumbnailBytes.byteLength > MAX_THUMBNAIL_BYTES) throw new RequestFailure("Shared project thumbnail exceeds the 5 MB size limit", 413);
  if (thumbnailBytes && !isPng(thumbnailBytes)) throw new Error("Shared project thumbnail must be a PNG image");
  return { projectBytes, thumbnailBytes, description };
}

function unquoteEtag(value: string | null) {
  if (!value) return null;
  return value.trim().replace(/^W\//, "").replace(/^"|"$/g, "");
}

function sameOriginRequest(request: Request) {
  return originMatchesRequest(request);
}

async function regularFileStat(filePath: string) {
  try {
    const stat = await fs.lstat(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return null;
    return stat;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/**
 * A plain file, opened, with the size and the time of the very file that is open; null when there is none. Asked by its
 * path first and opened afterwards, a save in between gave the new design under the length and the revision of the old.
 */
async function openRegularFile(filePath: string) {
  if (!(await regularFileStat(filePath))) return null;
  const handle = await fs.open(filePath, "r").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!handle) return null;
  try {
    const stat = await handle.stat();
    if (stat.isFile()) return { handle, stat };
  } catch (error) {
    await handle.close().catch(() => undefined);
    throw error;
  }
  await handle.close().catch(() => undefined);
  return null;
}

/** The open file as an answer's body; nothing for a request that asks for the headers alone (HEAD), with the file closed. */
async function fileBody(request: Request, handle: fs.FileHandle) {
  if (request.method === "HEAD") {
    await handle.close().catch(() => undefined);
    return null;
  }
  return Readable.toWeb(handle.createReadStream()) as BodyInit;
}

async function isFolder(folder: string) {
  return (await fs.lstat(folder).catch(() => null))?.isDirectory() === true;
}

/** Whether anything already occupies `targetPath` on disk, including a directory or a broken symbolic link. */
async function pathExists(targetPath: string) {
  return fs.lstat(targetPath).then(() => true, () => false);
}

/** What is inside a folder, without looking any deeper. */
async function folderContentsCount(folder: string) {
  const entries = await fs.readdir(folder, { withFileTypes: true }).catch(() => []);
  let projects = 0;
  let folders = 0;
  let files = 0;
  for (const entry of entries) {
    if (entry.name.startsWith(".") || isStoreLockName(entry.name)) continue;
    if (entry.isDirectory()) folders += 1;
    else if (entry.isFile() && /\.(lyl|skf)$/i.test(entry.name)) projects += 1;
    else if (entry.isFile()) files += 1;
  }
  return { projects, folders, files };
}

/** Newest modification time (ms) among `files`, or null when none can be read as a regular file. */
async function latestDesignMtimeMs(files: readonly string[]): Promise<number | null> {
  if (files.length === 0) return null;
  let latest: number | null = null;
  const batchSize = 16;
  for (let index = 0; index < files.length; index += batchSize) {
    const stats = await Promise.all(files.slice(index, index + batchSize).map((file) => regularFileStat(file)));
    for (const stat of stats) {
      if (stat && (latest === null || stat.mtimeMs > latest)) latest = stat.mtimeMs;
    }
  }
  return latest;
}

/**
 * Direct counts plus the latest modification time (ms) of any .lyl/.skf inside `folder` recursively
 * (or the folder's own modification time when it contains no designs), in a single bounded walk.
 */
async function folderSummary(folder: string) {
  let projects = 0;
  let folders = 0;
  let files = 0;
  let latestDesignMs: number | null = null;
  let visited = 0;
  const reader = folderReader();

  const walk = async (current: string, depth: number): Promise<void> => {
    if (depth > SEARCH_DEPTH_LIMIT || visited >= SEARCH_FOLDER_LIMIT) return;
    visited += 1;
    const entries = await reader.read(current);
    const subfolders: string[] = [];
    const designFiles: string[] = [];
    for (const entry of entries) {
      if (entry.name.startsWith(".") || isStoreLockName(entry.name)) continue;
      if (entry.isDirectory()) {
        if (depth === 0) folders += 1;
        subfolders.push(path.join(current, entry.name));
      } else if (entry.isFile() && /\.(lyl|skf)$/i.test(entry.name)) {
        if (depth === 0) projects += 1;
        designFiles.push(path.join(current, entry.name));
      } else if (depth === 0 && entry.isFile()) {
        files += 1;
      }
    }
    if (depth < SEARCH_DEPTH_LIMIT) reader.ahead(subfolders);
    const hereLatest = await latestDesignMtimeMs(designFiles);
    if (hereLatest !== null && (latestDesignMs === null || hereLatest > latestDesignMs)) {
      latestDesignMs = hereLatest;
    }
    for (const sub of subfolders) {
      await walk(sub, depth + 1);
    }
  };

  await walk(folder, 0).finally(() => reader.stop());
  const updatedAt = latestDesignMs ?? ((await fs.lstat(folder).catch(() => null))?.mtimeMs ?? 0);
  return { projects, folders, files, updatedAt };
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * A folder and everything under it, piece by piece at its own place: should the server stop in between, what is left
 * is still found under its name, and with its pictures, which go last. Links are unlinked rather than followed.
 * With `onlyHidden` a folder that is to go as an empty one: what somebody has put into it from outside meanwhile stays.
 */
async function removeFolderTree(folder: string, onlyHidden = false) {
  const gone = (error: unknown) => {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return undefined;
  };
  for (let until = 0; ;) {
    const entries = await insist(() => fs.readdir(folder, { withFileTypes: true })).catch(gone);
    if (!entries) return;
    if (onlyHidden && entries.some((entry) => !entry.name.startsWith(".") && !isStoreLockName(entry.name))) {
      throw new RequestFailure("That folder is not empty", 409, await folderContentsCount(folder));
    }
    for (const hidden of [false, true]) {
      for (const entry of entries.filter(({ name }) => name.startsWith(".") === hidden)) {
        const full = path.join(folder, entry.name);
        if (entry.isDirectory()) await removeFolderTree(full);
        else await insist(() => fs.unlink(full)).catch(gone);
      }
    }
    try {
      return await fs.rmdir(folder).catch(gone);
    } catch (error) {
      // A request that came too late has put its lock there, which it takes back at once; or Windows is not through yet.
      until ||= Date.now() + 1000;
      if (Date.now() > until) throw error;
    }
    await pause(25);
  }
}

const beingChanged = () => new RequestFailure("This shared project is currently being changed by someone else", 409);

/** The lock of a file, or of a folder's place, at once or not at all. Says nothing about the folder it lies in: see acquireLock. */
async function takeLock(filePath: string) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const lock = await acquireStoreLock(filePath);
      if (lock) return lock;
    } catch (error) {
      // The folder itself is gone: somebody else has just renamed, moved or removed it.
      if (!(await isFolder(path.dirname(filePath)))) throw new RequestFailure("That folder is not on the server", 404);
      // Let go in that moment, or none can be created here at all: tried a few times, as store.php does.
      if (attempt >= 5) diskFailure(new RequestFailure("The store folder is not writable by the web server", 500))(error);
      await pause(20);
      continue;
    }
    throw beingChanged();
  }
}

/**
 * The lock a request needs to change something in a folder: a design, a file for a slicer, or a folder in it. Until it
 * is let go the folder stays where it is (see holdFolder). The lock is taken first and the folder asked for only then,
 * and at the end the lock is looked at once more: if the folder was moved in between, it has gone along. While the
 * folder is being changed the request waits up to two seconds, holding nothing in there; one that holds a folder's
 * place already does not wait (`waits`), or two could wait for each other. The same in store.php (acquire_lock_in).
 */
async function acquireLock(root: string, filePath: string, waits = true) {
  const folder = path.dirname(filePath);
  for (const until = Date.now() + 2000; ;) {
    // Asked beforehand too, only so as not to get in the way of somebody who is at the folder already.
    if (!(await folderIsHeld(root, folder))) {
      const lock = await takeLock(filePath);
      if (!(await folderIsHeld(root, folder)) && await isTheLockedFile(lock, filePath)) return lock;
      await releaseLocks(lock);
    }
    if (!waits || Date.now() > until) throw beingChanged();
    await pause(25);
  }
}

/**
 * Renames, moves or removes a folder while nobody else changes anything in it, nor in the place it goes to (`target`).
 * The lock of its place is taken first and the folder looked through only then, so a request at work in it is seen, and
 * nothing is touched; one that comes later sees the lock (acquireLock). The folder never leaves its place but to be in
 * the new one. The same in store.php (hold_folder).
 */
async function holdFolder<T>(root: string, folder: string, target: string | null, work: (sameFolder: boolean) => Promise<T>) {
  const locks = [await acquireLock(root, folderPlace(folder))];
  // A large folder can take longer than a lock counts.
  const beat = setInterval(() => {
    for (const lock of locks) void fs.utimes(lock.lockPath, new Date(), new Date()).catch(() => undefined);
  }, STALE_LOCK_MS / 6);
  try {
    // Only the spelling changes ("box" to "Box"): a disk that ignores case has one place, and one lock, for both names.
    const sameFolder = target !== null && await isTheLockedFile(locks[0], folderPlace(target));
    if (target !== null && !sameFolder) {
      // Beside the folder itself the first lock keeps everything where it is already.
      const beside = path.dirname(target) === path.dirname(folder);
      locks.push(await (beside ? takeLock(folderPlace(target)) : acquireLock(root, folderPlace(target), false)));
    }
    if (!(await isFolder(folder))) throw new RequestFailure("That folder is not on the server", 404);
    if ((await freshLocksIn(folder)).length > 0) throw beingChanged();
    return await work(sameFolder);
  } finally {
    clearInterval(beat);
    await releaseLocks(...locks);
  }
}

/** Puts a held folder in its new place, in one step. */
async function relocateFolder(folder: string, target: string, failure: string) {
  await insist(() => fs.rename(folder, target)).catch(async (error: unknown) => {
    // Some network drives report a failure for what they have done: the disk itself says where the folder is.
    if (await pathExists(folder) || !(await isFolder(target))) diskFailure(new RequestFailure(failure, 500))(error);
  });
  // The locks of requests that came after the folder was looked through have gone along. They start again, and cannot
  // find these any more: what stays here would block its design for a minute.
  for (const lock of await freshLocksIn(target).catch(() => [])) {
    if (isStoreLockName(path.basename(lock))) await insist(() => fs.unlink(lock)).catch(() => undefined);
  }
}

/**
 * Whether the disk takes `otherPath` for the very file a lock is held on (one that ignores case, for "Box" and "box"):
 * then the lock beside that name is this request's own. One answer in one step: asked by looking for the name and
 * reading the folder's listing, a second file that came or went in between was taken for the same one.
 */
async function isTheLockedFile(lock: HeldStoreLock, otherPath: string) {
  return (await fs.readFile(`${otherPath}.lock`, "utf8").catch(() => null)) === lock.token;
}

/**
 * Puts a finished design in its place. Windows does not replace a file somebody is reading, so a save failed whenever
 * the same design was being downloaded: it is tried again for half a second. Each time it is looked at once more, since
 * a large design takes a while to write, and one put there meanwhile by a sync program, or by a request that took this
 * lock over after its minute, is not the one this save was made for.
 */
async function putInPlace(temporaryPath: string, filePath: string, currentRevision: string | null) {
  const until = Date.now() + 500;
  for (let attempt = 1; ; attempt += 1) {
    const nowStat = await regularFileStat(filePath);
    const nowRevision = nowStat ? revisionForStat(nowStat) : null;
    if (nowRevision === null && currentRevision !== null) {
      throw new RequestFailure("The shared project no longer exists. Save it under a different name.", 409);
    }
    if (nowRevision !== null && nowRevision !== currentRevision) {
      throw new RequestFailure("The shared project changed after you opened it. Reload it or save under a different name.", 409, { currentRevision: nowRevision });
    }
    try {
      await fs.rename(temporaryPath, filePath);
      return;
    } catch (error) {
      const beingRead = nowStat !== null && ["EPERM", "EACCES", "EBUSY"].includes((error as NodeJS.ErrnoException).code ?? "");
      // A few times in any case: on a machine under load one try can take longer than all of them should.
      if (!beingRead || (attempt >= 5 && Date.now() > until)) diskFailure(new RequestFailure("The finished project could not be moved into place", 500))(error);
    }
    await pause(25);
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Removes what a request that died has left of this design: the hidden file of half a save or half a copy, by either
 * server (temporaryStarts), once it is older than a day. Under the design's lock, so that nobody is writing it.
 */
async function removeDeadUploads(folder: string, fileName: string) {
  const starts = temporaryStarts(fileName);
  for (const name of await fs.readdir(folder).catch(() => [])) {
    const start = starts.find((entry) => name.startsWith(entry));
    if (start === undefined || !/^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{16})\.tmp$/.test(name.slice(start.length))) continue;
    const stat = await regularFileStat(path.join(folder, name)).catch(() => null);
    if (stat && Date.now() - stat.mtimeMs > DAY_MS) await fs.unlink(path.join(folder, name)).catch(() => undefined);
  }
}

type HeldLock = HeldStoreLock;
const releaseLocks = releaseStoreLocks;

function disabledResponse() {
  return NextResponse.json(
    { enabled: false, projects: [], error: `${SHARED_PROJECTS_ENV} is not configured` },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  // The origins allowed to use the embedding messages `open` and `saved` (docs/EMBEDDING.md, Discussion #2536). Asked
  // by a framed editor only; answered whether or not the folder is set up, as store.php does.
  if (new URL(request.url).searchParams.get("embedHost") === "1") {
    return NextResponse.json(
      { embedHostOrigins: parseHostOrigins(process.env[EMBED_HOST_ORIGINS_ENV] ?? "") },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const location = sharedProjectsLocation(request);
  if (!location) return disabledResponse();
  const { root } = location;
  try {
    await ensureSharedRoot(location);
    const requestUrl = new URL(request.url);
    // A teacher's path that starts with ".users" reads in the students' folder, and only there (Discussion #2536).
    const teacher = isTeacher(request);
    const studentsRest = teacher ? studentsPathRest(requestUrl.searchParams.get("path")) : null;
    const studentsRoot = path.join(sharedProjectsDirectory() ?? root, STUDENTS_FOLDER);
    const readRoot = studentsRest === null ? root : studentsRoot;
    const folder = await resolveFolder(readRoot, studentsRest ?? requestUrl.searchParams.get("path"));
    const folderPath = studentsRest === null
      ? folderKey(root, folder)
      : [STUDENTS_FOLDER, folderKey(studentsRoot, folder)].filter(Boolean).join("/");
    // Eine Suche geht ueber den ganzen Speicher, nicht ueber einen Ordner -
    // `path` spielt dabei keine Rolle.
    const searchTerm = requestUrl.searchParams.get("search")?.trim();
    if (searchTerm) return await searchStore(root, searchTerm);
    const settings = requestUrl.searchParams.get("settings");
    if (settings) return await readSettings(root, settings);
    if (requestUrl.searchParams.get("all") === "1") return await allDesigns(root);
    const requestedFile = requestUrl.searchParams.get("fileName");
    if (requestedFile) {
      const fileName = existingProjectFileName(requestedFile);
      const filePath = path.join(folder, fileName);
      if (fileName !== requestedFile || await isHiddenWindowsAlias(filePath)) return NextResponse.json({ error: "Invalid shared project name" }, { status: 400 });
      if (requestUrl.searchParams.get("thumbnail") === "1") {
        const stat = await regularFileStat(filePath);
        if (!stat) return NextResponse.json({ error: "Shared project was not found" }, { status: 404 });
        const revision = revisionForStat(stat);
        const requestedRevision = requestUrl.searchParams.get("v");
        if (requestedRevision && requestedRevision !== revision) {
          return new NextResponse("Shared project thumbnail revision is stale", { status: 404 });
        }
        const found = await findSharedThumbnail(folder, fileName, stat);
        const image = found && await openRegularFile(found.imagePath);
        if (!found || !image) return new NextResponse("Shared project thumbnail was not found", { status: 404 });
        return new Response(await fileBody(request, image.handle), {
          headers: {
            // A picture found by size only (#1874) may be replaced by the exact one once the sync program has
            // brought it, under the same address - so the browser must not keep that one for a year.
            "Cache-Control": found.exact ? "private, max-age=31536000, immutable" : "no-store",
            "Content-Length": String(image.stat.size),
            "Content-Type": "image/png",
            "X-Content-Type-Options": "nosniff",
            ETag: `"${revision}"`,
          },
        });
      }
      const file = await openRegularFile(filePath);
      if (!file) return NextResponse.json({ error: "Shared project was not found" }, { status: 404 });
      return new Response(await fileBody(request, file.handle), {
        headers: {
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
          "Content-Length": String(file.stat.size),
          "Content-Type": LYL_MEDIA_TYPE,
          "X-Content-Type-Options": "nosniff",
          ETag: `"${revisionForStat(file.stat)}"`,
        },
      });
    }

    const entries = await fs.readdir(folder, { withFileTypes: true }).catch(async (error: unknown) => {
      if (await isFolder(folder)) throw error;
      throw new RequestFailure("That folder is not on the server", 404);
    });
    const thumbnailNames: SharedThumbnailNames = new Map();
    const projects = await Promise.all(entries
      // A name with a dot in front is hidden, a design as much as a folder: store.php lists neither.
      .filter((entry) => entry.isFile() && !entry.name.startsWith(".") && /\.(lyl|skf)$/i.test(entry.name))
      .map(async (entry) => {
        const stat = await regularFileStat(path.join(folder, entry.name));
        if (!stat) return null;
        const thumbnail = await findSharedThumbnail(folder, entry.name, stat, thumbnailNames);
        return withDescription(projectRecord(entry.name, stat, Boolean(thumbnail), folderPath), await readSharedDescription(folder, entry.name, stat, thumbnailNames));
      }));
    const store = await storeDesigns(root);
    const childDesignFiles = new Map<string, string[]>();
    if (studentsRest === null) {
      for (const design of store.designs) {
        const rel = path.relative(folder, design.folder);
        if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) continue;
        const top = rel.split(path.sep)[0];
        let list = childDesignFiles.get(top);
        if (!list) {
          list = [];
          childDesignFiles.set(top, list);
        }
        list.push(path.join(design.folder, design.fileName));
      }
    }
    const inCustomShapes = folderPath === CUSTOM_SHAPES_FOLDER || folderPath.startsWith(`${CUSTOM_SHAPES_FOLDER}/`);
    const folders = await Promise.all(entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map(async (entry) => {
        const childFull = path.join(folder, entry.name);
        if (studentsRest !== null || inCustomShapes || (folderPath === "" && entry.name === CUSTOM_SHAPES_FOLDER)) {
          return { name: entry.name, ...(await folderSummary(childFull)) };
        }
        const [counts, designMtime] = await Promise.all([
          folderContentsCount(childFull),
          latestDesignMtimeMs(childDesignFiles.get(entry.name) ?? []),
        ]);
        const updatedAt = designMtime ?? ((await fs.lstat(childFull).catch(() => null))?.mtimeMs ?? 0);
        return { name: entry.name, ...counts, updatedAt };
      }));
    // At the top of a teacher's own folder, the students' folder comes first.
    const studentsFolder = teacher && folderPath === "" ? [{ name: STUDENTS_FOLDER, ...(await folderSummary(studentsRoot)) }] : [];
    return NextResponse.json(
      {
        enabled: true,
        path: folderPath,
        ...(teacher ? { teacher: true } : {}),
        ...(studentsRest === null ? {} : { readOnly: true }),
        // Every design in the store, not only this folder's: the number on the start page's tab.
        total: store.designs.length,
        folders: [...studentsFolder, ...folders.sort((a, b) => sharedNameOrder(a.name, b.name))],
        allFolders: store.allFolders,
        projects: projects.filter((entry): entry is SharedProjectFile => Boolean(entry)).sort(sharedProjectOrder),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof RequestFailure) return failureResponse(error, "");
    return NextResponse.json({ enabled: true, projects: [], error: shownErrorText(error, "Could not read shared projects") }, { status: 500 });
  }
}

/** So many folders are read at once at most: a listing must not keep every other request waiting for the disk. */
const FOLDERS_READ_AHEAD = 8;

/**
 * Reads the folders of a walk through the store ahead of it, some at a time, so the walk does not wait for each of two
 * thousand folders in turn. The walk keeps its own order and its own limits. A search can end early, so the folders read
 * and not visited yet are never more than it has visited, and those few besides.
 */
function folderReader() {
  const readNow = (folder: string) => fs.readdir(folder, { withFileTypes: true }).catch(() => []);
  type Entries = Awaited<ReturnType<typeof readNow>>;
  const waiting: string[] = [];
  const started = new Map<string, Promise<Entries>>();
  const taken = new Set<string>();
  let running = 0;
  let left = SEARCH_FOLDER_LIMIT;
  const start = (folder: string) => {
    running += 1;
    left -= 1;
    const entries = readNow(folder);
    started.set(folder, entries);
    void entries.then(() => {
      running -= 1;
      pump();
    });
  };
  const pump = () => {
    while (running < FOLDERS_READ_AHEAD && started.size < FOLDERS_READ_AHEAD + taken.size && left > 0 && waiting.length > 0) {
      const next = waiting.pop()!;
      if (!taken.has(next)) start(next);
    }
  };
  return {
    /** The folders the walk goes into next, in its order. */
    ahead(folders: string[]) {
      // The first of them comes next: it is taken from the end.
      for (let index = folders.length - 1; index >= 0; index -= 1) waiting.push(folders[index]);
      pump();
    },
    read(folder: string): Promise<Entries> {
      taken.add(folder);
      const entries = started.get(folder);
      started.delete(folder);
      pump();
      return entries ?? readNow(folder);
    },
    /** The walk is over, or cut off at its limit: nothing more is read. */
    stop() {
      waiting.length = 0;
    },
  };
}

/**
 * Die Suche durch den ganzen Speicher, von oben.
 *
 * Eine Auflistung zeigt immer nur einen Ordner; wer etwas sucht, weiss aber
 * gerade nicht, in welchem es liegt. Deshalb laeuft die Suche ueber den ganzen
 * Baum und schreibt zu jedem Treffer den Ordner dazu, in dem er steht.
 *
 * Sie ist bewusst begrenzt - Treffer, Tiefe und Anzahl der Ordner -, damit ein
 * verirrter Baum die Antwort nicht aufhaelt; `truncated` sagt, dass abgebrochen
 * wurde. Verknuepfungen zaehlen nicht als Ordner, sonst liefe die Suche im
 * Kreis.
 */
async function searchStore(root: string, term: string) {
  const needle = designQuery(term);
  const projects: SharedProjectFile[] = [];
  const folders: Array<{ name: string; path: string; projects: number; folders: number; updatedAt: number }> = [];
  let truncated = false;
  let visited = 0;
  const thumbnailNames: SharedThumbnailNames = new Map();
  const reader = folderReader();

  const walk = async (folder: string, depth: number): Promise<void> => {
    if (depth > SEARCH_DEPTH_LIMIT || visited >= SEARCH_FOLDER_LIMIT) {
      truncated = true;
      return;
    }
    visited += 1;
    const entries = await reader.read(folder);
    if (depth < SEARCH_DEPTH_LIMIT) reader.ahead(entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith(".")).map((entry) => path.join(folder, entry.name)));
    const folderPath = folderKey(root, folder);
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      if (projects.length + folders.length >= SEARCH_RESULT_LIMIT) {
        truncated = true;
        return;
      }
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (nameMatchesQuery(entry.name, needle)) {
          folders.push({ name: entry.name, path: folderPath, ...(await folderSummary(full)) });
        }
        await walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile() || !/\.(lyl|skf)$/i.test(entry.name)) continue;
      const name = entry.name.replace(/\.(lyl|skf)$/i, "");
      // Another name, and no description it could be found by: nothing to look up on the disk.
      if (!nameMatchesQuery(name, needle) && !(await mayHaveThumbnail(folder, entry.name, thumbnailNames, "txt"))) continue;
      const stat = await regularFileStat(full);
      if (!stat) continue;
      // The description counts like the name, so words written into it work as tags (Discussion #2278).
      const description = await readSharedDescription(folder, entry.name, stat, thumbnailNames);
      if (!designMatchesQuery({ name, description }, needle)) continue;
      const thumbnail = await findSharedThumbnail(folder, entry.name, stat, thumbnailNames);
      projects.push(withDescription(projectRecord(entry.name, stat, Boolean(thumbnail), folderPath), description));
    }
  };

  await walk(root, 0).finally(() => reader.stop());
  return NextResponse.json(
    {
      enabled: true,
      search: term,
      truncated,
      folders: folders.sort((a, b) => sharedNameOrder(a.name, b.name)),
      projects: projects.sort(sharedProjectOrder),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Every design in the store, from the top: the number on the start page's tab and what
 * "Download all" packs. The same bounds as the search, so a stray tree cannot hold the
 * answer up, and links are not followed as folders.
 */
async function storeDesigns(root: string) {
  const designs: Array<{ folder: string; fileName: string }> = [];
  const emptyFolders: string[] = [];
  const allFolders: string[] = [];
  let truncated = false;
  let visited = 0;
  const reader = folderReader();
  const walk = async (folder: string, depth: number): Promise<void> => {
    if (depth > SEARCH_DEPTH_LIMIT || visited >= SEARCH_FOLDER_LIMIT) {
      truncated = true;
      return;
    }
    visited += 1;
    const entries = (await reader.read(folder)).filter((entry) => !entry.name.startsWith("."));
    if (depth > 0) {
      const key = folderKey(root, folder);
      allFolders.push(key);
      // A backup takes along nothing else that may lie there: a file for a slicer, a lock.
      if (!entries.some((entry) => entry.isDirectory() || (entry.isFile() && /\.(lyl|skf)$/i.test(entry.name)))) emptyFolders.push(key);
    }
    const subfolders = entries
      .filter((entry) => entry.isDirectory() && !(depth === 0 && entry.name === CUSTOM_SHAPES_FOLDER))
      .sort((a, b) => sharedNameOrder(a.name, b.name));
    for (const entry of entries) {
      if (entry.isFile() && /\.(lyl|skf)$/i.test(entry.name)) designs.push({ folder, fileName: entry.name });
    }
    if (depth < SEARCH_DEPTH_LIMIT) reader.ahead(subfolders.map((entry) => path.join(folder, entry.name)));
    for (const entry of subfolders) {
      await walk(path.join(folder, entry.name), depth + 1);
    }
  };
  await walk(root, 0).finally(() => reader.stop());
  return { designs, emptyFolders, allFolders, truncated };
}

/** Every design with the folder it is in, and the folders with neither a design nor a folder in them, for "Download all". */
async function allDesigns(root: string) {
  const { designs, emptyFolders, truncated } = await storeDesigns(root);
  const thumbnailNames: SharedThumbnailNames = new Map();
  const projects = await Promise.all(designs.map(async ({ folder, fileName }) => {
    const stat = await regularFileStat(path.join(folder, fileName));
    if (!stat) return null;
    const thumbnail = await findSharedThumbnail(folder, fileName, stat, thumbnailNames);
    return projectRecord(fileName, stat, Boolean(thumbnail), folderKey(root, folder));
  }));
  return NextResponse.json(
    { enabled: true, truncated, emptyFolders, projects: projects.filter((entry): entry is SharedProjectFile => Boolean(entry)) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Whether a folder's `entries` already have something called `name`, upper and lower case aside, other than `except`. */
function nameTakenIn(entries: readonly string[], name: string, except?: string) {
  return entries.some((entry) => entry !== except && entry.toLowerCase() === name.toLowerCase());
}

/** Creating a folder is the one write that touches no project at all. */
async function createFolder(root: string, folder: string, name: string) {
  const asked = name.trim();
  if (storeFolderNameProblem(asked, []) !== null) throw new RequestFailure("That folder name is not allowed", 400);
  const target = path.join(folder, storeFolderNameOnDisk(asked, process.platform === "win32"));
  /** Answers with the path of what is there already: its name may be written another way ("box" for "Box"), and the page goes on in it. */
  const alreadyThere = (name: string) => new RequestFailure("A folder of that name is already there", 409, { path: folderKey(root, path.join(folder, name)) });
  const entries = await fs.readdir(folder).catch(diskFailure(new RequestFailure("The folder could not be created", 500)));
  const wanted = path.basename(target);
  // "Parts." itself may be there on Windows from a version that still made it.
  const same = [asked, wanted].find((name) => entries.includes(name))
    // A second one that differs in case only would be one with it on Windows and in a backup. The custom shapes are found
    // by their folder's exact name, so that one is made all the same.
    ?? (isCustomShapesFolder(root, target) ? undefined : entries.find((entry) => nameTakenIn([entry], wanted)));
  if (same !== undefined) throw alreadyThere(same);
  if (await pathExists(target) || await pathExists(path.join(folder, asked))) throw alreadyThere(wanted);
  const lock = await acquireLock(root, folderPlace(target));
  try {
    await fs.mkdir(target).catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") throw alreadyThere(wanted);
      diskFailure(new RequestFailure("The folder could not be created", 500))(error);
    });
    return NextResponse.json({ created: true, path: folderKey(root, target) }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } finally {
    await releaseLocks(lock);
  }
}

/** The store's own folder for custom shapes, at its top level: the shapes are found by that name. */
function isCustomShapesFolder(root: string, folder: string) {
  return path.dirname(folder) === root && path.basename(folder) === CUSTOM_SHAPES_FOLDER;
}

/**
 * Renaming a folder. The projects inside travel with it, and so do their
 * pictures - they live in the folder, not in a register somewhere else.
 */
async function renameFolder(root: string, folder: string, name: string) {
  if (folder === root) throw new RequestFailure("The store folder itself cannot be renamed", 400);
  if (isCustomShapesFolder(root, folder)) throw new RequestFailure("The custom shapes folder cannot be renamed", 400);
  const asked = name.trim();
  if (storeFolderNameProblem(asked, []) !== null) throw new RequestFailure("That folder name is not allowed", 400);
  const wanted = storeFolderNameOnDisk(asked, process.platform === "win32");
  const current = path.basename(folder);
  if (wanted === current) throw new RequestFailure("That folder is already called that", 409);
  const target = path.join(path.dirname(folder), wanted);
  return holdFolder(root, folder, target, async (sameFolder) => {
    // A disk that ignores case finds the folder itself under the new name when only the spelling changes: there its
    // parent's listing says whether it is called that already.
    // On one that does not, a second folder that differs in case only would be one with this on Windows and in a backup.
    const beside = await fs.readdir(path.dirname(folder)).catch(diskFailure(new RequestFailure("The folder could not be renamed", 500)));
    if (sameFolder ? beside.includes(wanted) : await pathExists(target) || nameTakenIn(beside, wanted, current)) {
      throw new RequestFailure("A folder of that name is already there", 409);
    }
    await relocateFolder(folder, target, "The folder could not be renamed");
    return NextResponse.json(
      { renamed: true, from: folderKey(root, folder), path: folderKey(root, target) },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}

/**
 * Moving a folder into another folder (Discussion #2641). Designs, pictures
 * and descriptions live inside the directory and travel with it.
 */
async function moveFolder(root: string, folder: string, requestedTarget: string) {
  if (folder === root) throw new RequestFailure("The store folder itself cannot be moved", 400);
  if (isCustomShapesFolder(root, folder)) throw new RequestFailure("The custom shapes folder cannot be moved", 400);
  const target = await resolveFolder(root, requestedTarget);
  if (target === folder || target.startsWith(folder + path.sep)) {
    throw new RequestFailure("A folder cannot be moved into itself", 400);
  }
  if (path.dirname(folder) === target) {
    throw new RequestFailure("That folder is already in this folder", 409);
  }
  const name = path.basename(folder);
  const destination = path.join(target, name);
  return holdFolder(root, folder, destination, async () => {
    const existing = await fs.readdir(target).catch(diskFailure(new RequestFailure("The folder could not be moved", 500)));
    if (nameTakenIn(existing, name) || await pathExists(destination)) {
      throw new RequestFailure("A folder of that name is already there", 409);
    }
    await relocateFolder(folder, destination, "The folder could not be moved");
    return NextResponse.json(
      { moved: true, from: folderKey(root, folder), path: folderKey(root, destination) },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}

/**
 * Moving a project into another folder.
 *
 * Only the file and its picture travel; nothing is rewritten. rename() keeps
 * the modification time, so the revision the browser holds - and with it the
 * thumbnail's name - survives the move.
 */
async function moveProject(root: string, folder: string, requestedTarget: string, request: Request) {
  const requestUrl = new URL(request.url);
  const requested = requestUrl.searchParams.get("fileName") ?? "";
  if (!requested) throw new RequestFailure("Shared project name is required", 400);
  const fileName = existingProjectFileName(requested);
  const filePath = path.join(folder, fileName);
  if (fileName !== requested || await isHiddenWindowsAlias(filePath)) throw new RequestFailure("Invalid shared project name", 400);

  const target = await resolveFolder(root, requestedTarget);
  if (target === folder) throw new RequestFailure("That project is already in this folder", 409);

  const sourceLock = await acquireLock(root, filePath);
  let targetLock: HeldLock | null = null;
  try {
    const currentStat = await regularFileStat(filePath);
    if (!currentStat) throw new RequestFailure("Shared project was not found", 404);
    const currentRevision = revisionForStat(currentStat);
    const expectedRevision = unquoteEtag(request.headers.get("if-match"));
    if (!expectedRevision) {
      throw new RequestFailure("Reload shared projects before moving so the current revision can be verified", 428, { currentRevision });
    }
    if (expectedRevision !== currentRevision) {
      throw new RequestFailure("The shared project changed after you loaded it. Refresh the shared projects list and try again.", 409, { currentRevision });
    }

    const targetPath = path.join(target, fileName);
    // The target name is locked too, as store.php and copying do: a save under that name in the target folder
    // could otherwise land between the question below and the rename, and be overwritten by it.
    targetLock = await acquireLock(root, targetPath);
    if (await pathExists(targetPath)) {
      throw new RequestFailure("A project of that name is already in that folder", 409);
    }
    await fs.rename(filePath, targetPath).catch(diskFailure(new RequestFailure("The project could not be moved", 500)));

    const movedStat = await fs.stat(targetPath).catch(diskFailure(new RequestFailure("The project vanished right after it was moved", 500)));
    const movedRevision = revisionForStat(movedStat);
    // What a design of this name left in the target folder, deleted outside the app, is not this one's
    // (clear before moving the source picture and description, or a stale .txt at the same revision would stay).
    await removeSharedThumbnails(target, fileName);
    const { hasThumbnail, description } = await carryPictures({ folder, fileName, stat: currentStat }, { folder: target, fileName, revision: movedRevision });
    const record = withDescription(projectRecord(fileName, movedStat, hasThumbnail, folderKey(root, target)), description);
    return NextResponse.json(
      { project: record, movedFrom: folderKey(root, folder) },
      { headers: { "Cache-Control": "no-store", ETag: `"${record.revision}"` } },
    );
  } finally {
    await releaseLocks(sourceLock, targetLock);
  }
}

/**
 * Giving a project another file name inside its own folder (#265): the file is renamed, its picture
 * goes with it, and nothing else changes - the revision stays the file's own, the bytes stay as they are.
 */
async function renameProjectFile(root: string, folder: string, requestedName: string, request: Request) {
  const requestUrl = new URL(request.url);
  const requested = requestUrl.searchParams.get("fileName") ?? "";
  if (!requested) throw new RequestFailure("Shared project name is required", 400);
  const fileName = existingProjectFileName(requested);
  const filePath = path.join(folder, fileName);
  if (fileName !== requested || await isHiddenWindowsAlias(filePath)) throw new RequestFailure("Invalid shared project name", 400);

  const newFileName = safeProjectFileName(requestedName);
  if (newFileName === fileName) throw new RequestFailure("The project already has that name", 409);

  const newPath = path.join(folder, newFileName);
  const sourceLock = await acquireLock(root, filePath);
  let newLock: HeldLock | null = null;
  try {
    const currentStat = await regularFileStat(filePath);
    if (!currentStat) throw new RequestFailure("Shared project was not found", 404);
    const currentRevision = revisionForStat(currentStat);
    const expectedRevision = unquoteEtag(request.headers.get("if-match"));
    if (!expectedRevision) {
      throw new RequestFailure("Reload shared projects before renaming so the current revision can be verified", 428, { currentRevision });
    }
    if (expectedRevision !== currentRevision) {
      throw new RequestFailure("The shared project changed after you loaded it. Refresh the shared projects list and try again.", 409, { currentRevision });
    }
    // Only the spelling changes ("box" to "Box"): a file system that ignores case finds the file itself under the
    // new name, and its lock under the new name's lock, and answered "being changed by someone else" every time.
    // One that minds case may hold a second file of exactly that name, which rename() would overwrite without a
    // word - so the lock decides, not the question whether the name is found.
    const sameFile = await isTheLockedFile(sourceLock, newPath);
    if (sameFile) {
      // Asked for under another spelling than its own: it already is called that.
      if ((await fs.readdir(folder)).includes(newFileName)) {
        throw new RequestFailure("A project of that name is already in this folder", 409);
      }
    } else {
      newLock = await takeLock(newPath);
      if (await pathExists(newPath)) {
        throw new RequestFailure("A project of that name is already in this folder", 409);
      }
    }
    await fs.rename(filePath, newPath).catch(diskFailure(new RequestFailure("The project could not be renamed", 500)));

    const renamedStat = await fs.stat(newPath).catch(diskFailure(new RequestFailure("The project vanished right after it was renamed", 500)));
    const renamedRevision = revisionForStat(renamedStat);
    // What a design of the new name left here, deleted outside the app, is not this one's: pictures are also found by
    // size, so an old one could show for it (as moving does, Antigravity round 34).
    if (!sameFile) await removeSharedThumbnails(folder, newFileName);
    const { hasThumbnail, description } = await carryPictures({ folder, fileName, stat: currentStat }, { folder, fileName: newFileName, revision: renamedRevision }, { sameFile });
    const record = withDescription(projectRecord(newFileName, renamedStat, hasThumbnail, folderKey(root, folder)), description);
    return NextResponse.json(
      { project: record, renamedFrom: fileName },
      { headers: { "Cache-Control": "no-store", ETag: `"${record.revision}"` } },
    );
  } finally {
    await releaseLocks(sourceLock, newLock);
  }
}

/**
 * Duplicating a project inside its own folder.
 *
 * The file is copied, not repacked: the duplicate carries exactly the geometry
 * of the original, down to the byte, and its picture travels with it under the
 * new file's revision. The name inside the package still says the original - it
 * is put right by the first save, and until then the file name is what the
 * dashboard shows.
 */
async function copyProject(root: string, folder: string, requestedName: string, request: Request) {
  const requestUrl = new URL(request.url);
  const requested = requestUrl.searchParams.get("fileName") ?? "";
  if (!requested) throw new RequestFailure("Shared project name is required", 400);
  const fileName = existingProjectFileName(requested);
  const filePath = path.join(folder, fileName);
  if (fileName !== requested || await isHiddenWindowsAlias(filePath)) throw new RequestFailure("Invalid shared project name", 400);

  const copyFileName = safeProjectFileName(requestedName);
  if (copyFileName === fileName) throw new RequestFailure("The copy needs a name of its own", 409);

  const sourceLock = await acquireLock(root, filePath);
  let copyLock: HeldLock | null = null;
  try {
    const currentStat = await regularFileStat(filePath);
    if (!currentStat) throw new RequestFailure("Shared project was not found", 404);
    const currentRevision = revisionForStat(currentStat);
    const expectedRevision = unquoteEtag(request.headers.get("if-match"));
    if (!expectedRevision) {
      throw new RequestFailure("Reload shared projects before duplicating so the current revision can be verified", 428, { currentRevision });
    }
    if (expectedRevision !== currentRevision) {
      throw new RequestFailure("The shared project changed after you loaded it. Refresh the shared projects list and try again.", 409, { currentRevision });
    }

    const copyPath = path.join(folder, copyFileName);
    // Only the spelling differs ("box" to "Box", or an umlaut in one sign or in two): a disk that takes both for one
    // finds the original under the copy's name, and its lock under the copy's lock, and answered "being changed by
    // someone else" (Antigravity round 37). There the original itself has the name; others go on as for any other name.
    if (await isTheLockedFile(sourceLock, copyPath)) {
      throw new RequestFailure("A project of that name is already in that folder", 409);
    }
    copyLock = await takeLock(copyPath);
    if (await pathExists(copyPath)) {
      throw new RequestFailure("A project of that name is already in that folder", 409);
    }
    // Copied beside it under a hidden name and put in place in one step, as an upload is: a list read while a large
    // design is being copied does not show half of it. The name is held by the lock; a file of that name made from
    // outside meanwhile is still not overwritten (link fails on it, where rename would replace it).
    const copyTemporary = path.join(folder, temporaryName(copyFileName));
    try {
      await fs.copyFile(filePath, copyTemporary, fsConstants.COPYFILE_EXCL);
      await fs.link(copyTemporary, copyPath).catch(async (error: unknown) => {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") {
          throw new RequestFailure("A project of that name is already in that folder", 409);
        }
        // A file system without hard links: the lock keeps the name, and a file made from outside meanwhile stays.
        if (await pathExists(copyPath)) throw new RequestFailure("A project of that name is already in that folder", 409);
        await fs.rename(copyTemporary, copyPath);
      });
    } catch (error) {
      diskFailure(new RequestFailure("The project could not be duplicated", 500))(error);
    } finally {
      await fs.unlink(copyTemporary).catch(() => undefined);
    }

    const copyStat = await fs.stat(copyPath).catch(diskFailure(new RequestFailure("The copy vanished right after it was written", 500)));
    const copyRevision = revisionForStat(copyStat);
    // What a design of this name left here, deleted outside the app, is not the copy's (as moving does).
    await removeSharedThumbnails(folder, copyFileName);
    const { hasThumbnail, description } = await carryPictures({ folder, fileName, stat: currentStat }, { folder, fileName: copyFileName, revision: copyRevision }, { copy: true });
    const record = withDescription(projectRecord(copyFileName, copyStat, hasThumbnail, folderKey(root, folder)), description);
    return NextResponse.json(
      { project: record, copiedFrom: fileName },
      { status: 201, headers: { "Cache-Control": "no-store", ETag: `"${record.revision}"` } },
    );
  } finally {
    await releaseLocks(sourceLock, copyLock);
  }
}

/**
 * Removing a folder. An empty one goes without further ado; one that still
 * holds something needs `recursive=1`, so a request that lost its way cannot
 * take a tree of projects with it.
 */
async function deleteFolder(root: string, folder: string, recursive: boolean) {
  if (folder === root) throw new RequestFailure("The store folder itself cannot be removed", 400);
  if (isCustomShapesFolder(root, folder)) throw new RequestFailure("The custom shapes folder cannot be removed", 400);
  return holdFolder(root, folder, null, async () => {
    const counts = await folderContentsCount(folder);
    if (!recursive && (counts.projects > 0 || counts.folders > 0 || counts.files > 0)) {
      throw new RequestFailure("That folder is not empty", 409, counts);
    }
    await removeFolderTree(folder, !recursive).catch(diskFailure(new RequestFailure("The folder could not be removed", 500)));
    return NextResponse.json({ deleted: true, path: folderKey(root, folder), ...counts }, { headers: { "Cache-Control": "no-store" } });
  });
}

/** The name an export is written under: a clean stem and one of the known extensions, or null. */
function exportFileName(requestedName: string) {
  const extension = /\.([a-z0-9]+)$/i.exec(requestedName)?.[1].toLowerCase() ?? "";
  if (!EXPORT_FILE_EXTENSIONS.includes(extension)) return null;
  const stem = path.basename(requestedName.slice(0, -(extension.length + 1)))
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "")
    .trim();
  // As in sharedProjectStem: the cut can fall right behind a blank.
  return `${withoutPageEnding(firstCharacters(stem, 115).trimEnd()) || "Untitled export"}.${extension}`;
}

/**
 * Whether an export file is what its name says and nothing a browser could run, the same check store.php makes
 * (GHSA-wj5x-5r5v-89r3). Here the store lies outside the web root, so this keeps the two servers alike rather
 * than closing a hole: an SVG may hold only plain drawing elements and no event handler, link, script URL or
 * DOCTYPE; the binary formats start with their signature, STEP with its header; STL, OBJ and DXF may not start
 * with a tag.
 */
function exportBytesAcceptable(extension: string, bytes: Uint8Array): boolean {
  const startsWith = (signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  // The bytes as they are (latin1), as PHP reads them; a BOM, blanks and NULs in front are skipped,
  // and a form feed, which a browser that guesses the kind of a file skips as well.
  const head = Buffer.from(bytes.subarray(0, 4096)).toString("latin1").replace(/^[\xEF\xBB\xBF \t\r\n\f\v\0]+/, "");
  switch (extension) {
    case "png":
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "pdf":
      return startsWith([0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "3mf":
      return startsWith([0x50, 0x4b, 0x03, 0x04]);
    case "step":
    case "stp":
      return head.startsWith("ISO-10303-21");
    case "svg":
      return svgIsPlainDrawing(bytes);
    default:
      return head !== "" && head[0] !== "<";
  }
}

/** An SVG made only of shapes, text and their descriptions, with nothing in it that runs or loads. */
function svgIsPlainDrawing(bytes: Uint8Array) {
  let svg: string;
  try {
    svg = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return false;
  }
  // XML knows no control characters but tab and line ends. An escape character among them can change the letters after
  // it, by the encoding the file names, so that a browser reads something else than what is checked here.
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(svg)) return false;
  if (/<!DOCTYPE|<!ENTITY|<\?(?!xml[\s?])|javascript\s*:|(?:^|[\s/"'>])(?:on[a-z]+|style)\s*=|href\s*=|url\s*\(/i.test(svg)) return false;
  // A name may hold any letter in XML ("<é:script>", "<gé:script>"), and the list below only reads those from A to Z.
  if (/<(?:[^A-Za-z_/!? \t\r\n]|[A-Za-z_][\w:.\-]*[^\w:.\-/> \t\r\n])/.test(svg)) return false;
  const allowed = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan", "title", "desc", "metadata"]);
  const tags = Array.from(svg.matchAll(/<\s*([A-Za-z_][\w:.\-]*)/g), (match) => match[1].toLowerCase());
  return tags.every((tag) => allowed.has(tag)) && tags.includes("svg");
}

/** Writes a file that must not be there yet, and waits until it is on the disk. */
async function writeNewFile(filePath: string, bytes: Uint8Array) {
  const handle = await fs.open(filePath, "wx");
  try {
    await handle.writeFile(bytes);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/**
 * An export file - STL, 3MF, OBJ, STEP, SVG, DXF, PNG or PDF - written into a folder of the store (#779), so a
 * slicer that shares the folder can open it. It is no project: the list does not show it. A file of that
 * name is replaced only when the request says so (`overwrite=1`); otherwise the answer is 409 with `exists`.
 */
async function saveExportFile(root: string, folder: string, requestedName: string, request: Request) {
  const fileName = exportFileName(requestedName);
  if (!fileName) throw new RequestFailure("That file type cannot be saved on the server", 400);
  const extension = path.extname(fileName).slice(1).toLowerCase();
  // An SVG is checked as one string, tag by tag: at the size a mesh may have it would not fit a string at all.
  const limit = extension === "svg" ? MAX_SVG_EXPORT_BYTES : LYL_LIMITS.archiveBytes;
  const tooLarge = extension === "svg" ? "The SVG exceeds the 32 MB size limit for drawings" : "The file exceeds the shared storage size limit";
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > limit) throw new RequestFailure(tooLarge, 413);
  const bytes = await limitedBody(request, limit, tooLarge);
  if (bytes.byteLength === 0) throw new RequestFailure("The file was empty", 400);
  if (!exportBytesAcceptable(extension, bytes)) {
    throw new RequestFailure(`That is not a ${extension.toUpperCase()} file layerling would write`, 400);
  }

  const filePath = path.join(folder, fileName);
  if (await isHiddenWindowsAlias(filePath)) {
    throw new RequestFailure(`${fileName} is already in that folder`, 409);
  }
  const temporaryPath = path.join(folder, temporaryName(fileName));
  const lock = await acquireLock(root, filePath);
  try {
    const currentStat = await regularFileStat(filePath);
    if (!currentStat && await pathExists(filePath)) {
      throw new RequestFailure(`${fileName} is already in that folder`, 409);
    }
    if (currentStat && new URL(request.url).searchParams.get("overwrite") !== "1") {
      throw new RequestFailure(`${fileName} is already in that folder`, 409, { exists: true, fileName });
    }
    await writeNewFile(temporaryPath, bytes).catch(diskFailure(new RequestFailure("The store folder is not writable by the web server", 500)));
    await fs.rename(temporaryPath, filePath).catch(diskFailure(new RequestFailure("The finished file could not be moved into place", 500)));
    const savedStat = await fs.stat(filePath).catch(() => null);
    return NextResponse.json(
      { file: { fileName, path: folderKey(root, folder), size: savedStat ? savedStat.size : bytes.byteLength } },
      { status: currentStat ? 200 : 201, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    await fs.unlink(temporaryPath).catch(() => undefined);
    await releaseLocks(lock);
  }
}

/**
 * The settings kept for every browser that uses this store: what "Make default" saved, so a new design starts with it even after the browser forgot it. One JSON file in
 * a hidden folder - a listing skips names that begin with a dot - under a name the request picks from a
 * fixed list, never from what it sent. The server only checks that it is a JSON object; the app makes
 * sense of the values when it reads them, as it does with its own browser copy.
 */
const SETTINGS_DIR = ".settings";
const SETTINGS_NAMES = ["default"];
const MAX_SETTINGS_BYTES = 256 * 1024;

function settingsPath(root: string, requested: string) {
  if (!SETTINGS_NAMES.includes(requested)) throw new RequestFailure("Unknown settings", 400);
  return path.join(root, SETTINGS_DIR, `${requested}.json`);
}

async function readSettings(root: string, requested: string) {
  const filePath = settingsPath(root, requested);
  const stat = await regularFileStat(filePath);
  let settings: unknown = null;
  if (stat) {
    try {
      settings = JSON.parse(await fs.readFile(filePath, "utf8"));
    } catch {
      settings = null;
    }
  }
  return NextResponse.json(
    { enabled: true, settings: settings && typeof settings === "object" && !Array.isArray(settings) ? settings : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function saveSettings(root: string, requested: string, request: Request) {
  const filePath = settingsPath(root, requested);
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_SETTINGS_BYTES) throw new RequestFailure("The settings are too large", 413);
  const text = new TextDecoder().decode(await limitedBody(request, MAX_SETTINGS_BYTES, "The settings are too large"));
  if (text.length > MAX_SETTINGS_BYTES) throw new RequestFailure("The settings are too large", 413);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new RequestFailure("The settings are not JSON", 400);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new RequestFailure("The settings are not JSON", 400);
  const folder = path.dirname(filePath);
  await fs.mkdir(folder, { recursive: true }).catch(diskFailure(new RequestFailure("The store folder is not writable by the web server", 500)));
  const temporaryPath = path.join(folder, `.${requested}.${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temporaryPath, JSON.stringify(parsed), { flag: "wx" }).catch(diskFailure(new RequestFailure("The store folder is not writable by the web server", 500)));
    await fs.rename(temporaryPath, filePath).catch(diskFailure(new RequestFailure("The settings could not be moved into place", 500)));
  } finally {
    await fs.unlink(temporaryPath).catch(() => undefined);
  }
  return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  const location = sharedProjectsLocation(request);
  if (!location) return NextResponse.json({ error: "Shared project storage is disabled" }, { status: 404 });
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Shared projects only accept same-origin deletes" }, { status: 403 });
  const { root } = location;

  let lock: HeldLock | null = null;
  try {
    await ensureSharedRoot(location);
    const requestUrl = new URL(request.url);
    refuseWritesToStudents(request, requestUrl);
    const folder = await resolveFolder(root, requestUrl.searchParams.get("path"));
    if (requestUrl.searchParams.get("deleteFolder") === "1") {
      return await deleteFolder(root, folder, requestUrl.searchParams.get("recursive") === "1");
    }

    const requestedFile = requestUrl.searchParams.get("fileName");
    if (!requestedFile) return NextResponse.json({ error: "Shared project name is required" }, { status: 400 });
    const fileName = existingProjectFileName(requestedFile);
    const filePath = path.join(folder, fileName);
    if (fileName !== requestedFile || await isHiddenWindowsAlias(filePath)) return NextResponse.json({ error: "Invalid shared project name" }, { status: 400 });

    lock = await acquireLock(root, filePath);

    const currentStat = await regularFileStat(filePath);
    if (!currentStat) return NextResponse.json({ error: "Shared project was not found" }, { status: 404 });

    const currentRevision = revisionForStat(currentStat);
    const expectedRevision = unquoteEtag(request.headers.get("if-match"));
    if (!expectedRevision) {
      return NextResponse.json(
        { error: "Reload shared projects before deleting so the current revision can be verified", currentRevision },
        { status: 428 },
      );
    }
    if (expectedRevision !== currentRevision) {
      return NextResponse.json(
        { error: "The shared project changed after you loaded it. Refresh the shared projects list and try again.", currentRevision },
        { status: 409 },
      );
    }

    await fs.unlink(filePath).catch(diskFailure(new RequestFailure("The project could not be removed", 500)));
    // Its pictures and description go too, also one written on another computer under that computer's time
    // (#1874). One that cannot be removed does not make the delete fail: the design is gone, as in store.php.
    await removeSharedThumbnails(folder, fileName);
    await removeDeadUploads(folder, fileName);
    return NextResponse.json(
      { deleted: true, fileName },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failureResponse(error, "Could not delete shared project");
  } finally {
    await releaseLocks(lock);
  }
}

export async function POST(request: Request) {
  const location = sharedProjectsLocation(request);
  if (!location) return NextResponse.json({ error: "Shared project storage is disabled" }, { status: 404 });
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Shared projects only accept same-origin saves" }, { status: 403 });
  const { root } = location;

  let lock: HeldLock | null = null;
  let legacyLock: HeldLock | null = null;
  let temporaryPath = "";
  let temporaryThumbnailPath = "";
  try {
    await ensureSharedRoot(location);
    const requestUrl = new URL(request.url);
    refuseWritesToStudents(request, requestUrl);
    const adding = !["renameTo", "moveFolderTo", "moveTo", "copyTo", "renameFileTo", "exportFile", "settings"].some((key) => requestUrl.searchParams.has(key));
    const folder = await resolveFolder(root, requestUrl.searchParams.get("path"), true, adding);
    const folderPath = folderKey(root, folder);

    // The four writes that are not a project upload, in the order store.php
    // answers them. An empty moveTo is the store's own root, so that one is
    // asked for by presence rather than by value.
    const newFolder = requestUrl.searchParams.get("folder");
    if (newFolder) return await createFolder(root, folder, newFolder);
    const renameTo = requestUrl.searchParams.get("renameTo");
    if (renameTo) return await renameFolder(root, folder, renameTo);
    const moveFolderTo = requestUrl.searchParams.get("moveFolderTo");
    if (moveFolderTo !== null) return await moveFolder(root, folder, moveFolderTo);
    const moveTo = requestUrl.searchParams.get("moveTo");
    if (moveTo !== null) return await moveProject(root, folder, moveTo, request);
    const copyTo = requestUrl.searchParams.get("copyTo");
    if (copyTo) return await copyProject(root, folder, copyTo, request);
    const renameFileTo = requestUrl.searchParams.get("renameFileTo");
    if (renameFileTo) return await renameProjectFile(root, folder, renameFileTo, request);
    const exportFile = requestUrl.searchParams.get("exportFile");
    if (exportFile) return await saveExportFile(root, folder, exportFile, request);
    const settings = requestUrl.searchParams.get("settings");
    if (settings) return await saveSettings(root, settings, request);

    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    const multipartRequest = request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data") ?? false;
    const requestLimit = LYL_LIMITS.archiveBytes + (multipartRequest ? MAX_THUMBNAIL_BYTES + MAX_MULTIPART_OVERHEAD_BYTES : 0);
    if (Number.isFinite(declaredLength) && declaredLength > requestLimit) {
      return NextResponse.json({ error: ".lyl file exceeds the shared storage size limit" }, { status: 413 });
    }

    const { projectBytes: bytes, thumbnailBytes, description } = await sharedProjectRequestBytes(request, requestLimit);
    if (bytes.byteLength > LYL_LIMITS.archiveBytes) return NextResponse.json({ error: ".lyl file exceeds the shared storage size limit" }, { status: 413 });
    const summary = await inspectLylProjectPackage(bytes, { bounded: true });
    const requestedFileName = requestUrl.searchParams.get("fileName") ?? summary.projectName;
    const fileName = safeProjectFileName(requestedFileName);
    const filePath = path.join(folder, fileName);
    if (await isHiddenWindowsAlias(filePath)) {
      return NextResponse.json({ error: "Invalid shared project name" }, { status: 400 });
    }
    temporaryPath = path.join(folder, temporaryName(fileName));

    lock = await acquireLock(root, filePath);

    const currentStat = await regularFileStat(filePath);
    const currentOccupied = !currentStat && await pathExists(filePath);
    const currentRevision = currentStat ? revisionForStat(currentStat) : null;
    const expectedRevision = unquoteEtag(request.headers.get("if-match"));
    const createOnly = request.headers.get("if-none-match") === "*";
    // A project saved before the rename is an .skf, and saving writes .lyl: saving it back replaces the .skf by an
    // .lyl of the same name. Its revision is the .skf's, so that is the file the If-Match is checked against; before,
    // the .lyl was looked for, not found, and every save of such a project was refused as gone (Antigravity round 32).
    // The same for a design whose name holds a wide space from before those counted as spaces (as in store.php).
    const nameOnDisk = existingProjectFileName(requestedFileName);
    const savedBefore = /\.skf$/i.test(requestedFileName.trim())
      || (nameOnDisk === requestedFileName && nameOnDisk !== fileName);
    // "Box.LYL" is saved back as "Box.lyl". A file system that ignores case finds the same file under both names: then
    // it is written over like any other, with one lock, and nothing is removed afterwards - that would be the design
    // just saved.
    const otherSpelling = nameOnDisk === requestedFileName && nameOnDisk !== fileName && await isTheLockedFile(lock, path.join(folder, nameOnDisk));
    const legacyFileName = expectedRevision && savedBefore && !otherSpelling ? nameOnDisk : "";
    const legacyPath = legacyFileName ? path.join(folder, legacyFileName) : "";
    if (legacyPath && await isHiddenWindowsAlias(legacyPath)) {
      return NextResponse.json({ error: "Invalid shared project name" }, { status: 400 });
    }
    if (legacyPath) legacyLock = await takeLock(legacyPath);
    const legacyStat = legacyPath ? await regularFileStat(legacyPath) : null;
    if (legacyStat) {
      const legacyRevision = revisionForStat(legacyStat);
      if (expectedRevision !== legacyRevision) {
        return NextResponse.json(
          { error: "The shared project changed after you opened it. Reload it or save under a different name.", currentRevision: legacyRevision },
          { status: 409 },
        );
      }
      // An .lyl of that name beside it (or a directory or symbolic link occupying that path) must not be written over.
      if (currentStat || currentOccupied) {
        return NextResponse.json({ error: "A project of that name is already in this folder. Save it under a different name." }, { status: 409 });
      }
    } else {
      if (currentOccupied) {
        return NextResponse.json({ error: "A project of that name is already in this folder. Save it under a different name." }, { status: 409 });
      }
      if (currentStat && (createOnly || !expectedRevision || expectedRevision !== currentRevision)) {
        return NextResponse.json(
          { error: "The shared project changed after you opened it. Reload it or save under a different name.", currentRevision },
          { status: 409 },
        );
      }
      if (!currentStat && expectedRevision) {
        return NextResponse.json({ error: "The shared project no longer exists. Save it under a different name." }, { status: 409 });
      }
    }

    await writeNewFile(temporaryPath, bytes).catch(diskFailure(new RequestFailure("The store folder is not writable by the web server", 500)));
    const pendingStat = await fs.stat(temporaryPath).catch(diskFailure(new RequestFailure("The store folder is not writable by the web server", 500)));
    const savedRevision = revisionForStat(pendingStat);
    // A picture that could not be written (the picture folder belongs to someone else) is not announced below:
    // the design is saved without one, as store.php does, instead of not being saved at all.
    let thumbnailPending = false;
    if (thumbnailBytes) {
      const thumbnailsRoot = path.join(folder, SHARED_THUMBNAILS_DIR);
      temporaryThumbnailPath = path.join(thumbnailsRoot, temporaryName(fileName));
      thumbnailPending = await makePictureFolder(folder)
        .then(() => writeNewFile(temporaryThumbnailPath, thumbnailBytes))
        .then(() => true, () => false);
    }
    await putInPlace(temporaryPath, filePath, currentRevision);
    temporaryPath = "";
    if (otherSpelling) {
      // Replacing a file can leave it the spelling it had; the list and the pictures go by the name answered below.
      if (!(await fs.readdir(folder).catch(() => [fileName])).includes(fileName)) {
        await fs.rename(path.join(folder, nameOnDisk), filePath).catch(() => undefined);
      }
      // Before the new picture is put in place, which may be found under the old spelling as well.
      await removeSharedThumbnails(folder, nameOnDisk);
    }
    // The picture goes to its place once the project is there: moved first, a failed move left it behind under a name
    // no project had, or over the picture the project already had (Antigravity round 33).
    if (thumbnailPending) {
      // The project is saved by now: a picture that cannot follow is left out (and removed below), not a failed save.
      try {
        await fs.rename(temporaryThumbnailPath, sharedThumbnailPath(folder, fileName, savedRevision));
        temporaryThumbnailPath = "";
      } catch {
        // see above
      }
    }
    if (legacyStat) {
      // The .lyl holds it now: the .skf goes, with its pictures and description.
      // An .skf that cannot be removed stays beside the .lyl; the save itself is done, as in store.php. So does one that
      // a sync program has changed since it was looked at: what it holds now is in no .lyl.
      const nowLegacy = await regularFileStat(legacyPath);
      if (nowLegacy && revisionForStat(nowLegacy) === revisionForStat(legacyStat)) {
        if (await fs.unlink(legacyPath).then(() => true, () => false)) await removeSharedThumbnails(folder, legacyFileName);
      }
    }
    let savedStat = await fs.stat(filePath).catch(diskFailure(new RequestFailure("The project vanished right after it was written", 500)));
    // Two saves of the same byte size within the same filesystem mtime tick keep the identical revision; advance mtime
    // monotonically so another client's stale If-Match cannot silently overwrite the save that just landed.
    if (currentStat && savedStat.size === currentStat.size && Math.round(savedStat.mtimeMs * 1000) <= Math.round(currentStat.mtimeMs * 1000)) {
      for (const bumpMs of [1, 1000]) {
        const nextMtime = new Date(currentStat.mtimeMs + bumpMs);
        await fs.utimes(filePath, savedStat.atime, nextMtime).catch(() => undefined);
        const bumped = await fs.stat(filePath).catch(() => null);
        if (bumped) savedStat = bumped;
        if (Math.round(savedStat.mtimeMs * 1000) > Math.round(currentStat.mtimeMs * 1000)) break;
      }
    }
    // Only a picture that reached its place is announced, as store.php does.
    const thumbnailWritten = thumbnailPending && !temporaryThumbnailPath;
    const project = projectRecord(fileName, savedStat, thumbnailWritten, folderPath);
    // Moving the file can change its modification time, so the thumbnail is
    // named after the revision the project ended up with.
    if (thumbnailWritten && savedRevision !== project.revision) {
      await fs.rename(sharedThumbnailPath(folder, fileName, savedRevision), sharedThumbnailPath(folder, fileName, project.revision)).catch(() => undefined);
    }
    // Every picture of the contents that were just replaced goes, also one that another computer wrote under
    // its own time (#1874). The name the new picture was first written under is kept as well: if the rename
    // above failed, that is where it still is, and it is found there by its size.
    await removeSharedThumbnails(folder, fileName, thumbnailWritten ? [project.revision, savedRevision] : []);
    // Also one written under this very name before: the save says what the description is now.
    await fs.unlink(sharedDescriptionPath(folder, fileName, project.revision)).catch(() => undefined);
    if (savedRevision !== project.revision) await fs.unlink(sharedDescriptionPath(folder, fileName, savedRevision)).catch(() => undefined);
    // A description that could not be written is not in the answer either, as in store.php: the list would not
    // show it, and the page would believe it is kept.
    const descriptionWritten = description !== "" && await makePictureFolder(folder)
      .then(() => fs.writeFile(sharedDescriptionPath(folder, fileName, project.revision), description, "utf8"))
      .then(() => true, () => false);
    await removeDeadUploads(folder, fileName);
    return NextResponse.json(
      // Named by its file, as in the listing and as store.php answers (Antigravity round 35); the name inside the
      // package can differ from the file's.
      { project: withDescription(project, descriptionWritten ? description : "") },
      { status: currentStat || legacyStat ? 200 : 201, headers: { "Cache-Control": "no-store", ETag: `"${project.revision}"` } },
    );
  } catch (error) {
    // What the request got wrong is a 400 with its own sentence; a disk error nobody named above is the server's.
    const diskError = error instanceof Error && typeof (error as NodeJS.ErrnoException).code === "string";
    return failureResponse(error, "Could not save shared project", diskError ? 500 : 400);
  } finally {
    if (temporaryPath) await fs.unlink(temporaryPath).catch(() => undefined);
    if (temporaryThumbnailPath) await fs.unlink(temporaryThumbnailPath).catch(() => undefined);
    await releaseLocks(lock, legacyLock);
  }
}
