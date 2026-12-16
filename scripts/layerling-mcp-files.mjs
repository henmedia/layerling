// The files the MCP server writes on this computer, for layerling_export_mesh and layerling_save_project: which name a
// path stands for, whether it may take the place of a file that is there, and the write itself.

import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, copyFile, link, lstat, mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, resolve as resolvePath } from "node:path";

const MESH_FORMATS = ["stl", "3mf", "obj", "step", "svg", "dxf"];
const FORMAT_OF_ENDING = new Map([...MESH_FORMATS.map((format) => [`.${format}`, format]), [".stp", "step"]]);

/**
 * Where an exported mesh goes and in which format. The ending always fits the format: a missing one is added, one of
 * another format is an error, and with no format given the ending chooses it ("part.3mf" is a 3MF). So an export never
 * writes a file of another kind.
 */
export function meshExportTarget(outputPath, format) {
  const path = resolvePath(outputPath.trim());
  const ofEnding = FORMAT_OF_ENDING.get(extname(path).toLowerCase());
  const wanted = format === undefined || format === null ? ofEnding ?? "stl" : String(format).trim().toLowerCase();
  if (!MESH_FORMATS.includes(wanted)) throw new Error(`format must be ${MESH_FORMATS.slice(0, -1).join(", ")} or ${MESH_FORMATS.at(-1)}`);
  if (ofEnding && ofEnding !== wanted) throw new Error(`path ends in ${extname(path)} but format is ${wanted}; make the two agree`);
  return { target: ofEnding ? path : `${path}.${wanted}`, format: wanted };
}

const alreadyThere = (target) => new Error(`${target} already exists; pass overwrite: true to replace it`);

const couldNotWrite = (target, error) => new Error(`Could not write ${target}: ${error instanceof Error ? error.message : String(error)}`);

/**
 * Whether a file is at the target. Throws when there is one and it may not be replaced, when a folder is there, and for
 * a name Windows would take as a stream inside another file ("a.txt:b.stl").
 */
export async function checkTarget(target, overwrite) {
  if (process.platform === "win32" && target.slice(2).includes(":")) throw new Error(`${target} is no file name: a colon only follows the drive letter`);
  const missing = (error) => {
    if (error?.code === "ENOENT") return null;
    throw couldNotWrite(target, error);
  };
  // The entry itself, so a link that leads nowhere counts as there; then what it leads to.
  const entry = await lstat(target).catch(missing);
  if (!entry) return false;
  const info = entry.isSymbolicLink() ? await stat(target).catch(missing) : entry;
  if (info?.isDirectory()) throw new Error(`${target} is a folder; path must name a file`);
  if (overwrite !== true) throw alreadyThere(target);
  // A write-protected file is not replaced, and says so before the editor starts.
  if (info) await access(target, constants.W_OK).catch((error) => { throw couldNotWrite(target, error); });
  return true;
}

/**
 * Writes the file beside its place first and then puts it there, so a file cut short never takes the place of the one
 * there was. Without overwrite a file that appeared since checkTarget stays too. Returns whether one was replaced.
 */
export async function writeTarget(target, bytes, overwrite) {
  const exists = await checkTarget(target, overwrite);
  await mkdir(dirname(target), { recursive: true }).catch((error) => { throw couldNotWrite(target, error); });
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, bytes);
    if (overwrite === true) await rename(temporary, target);
    else await placeNew(temporary, target);
  } catch (error) {
    throw error?.code === "EEXIST" ? alreadyThere(target) : couldNotWrite(target, error);
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined);
  }
  return exists;
}

/** A rename replaces what is there; a link does not, nor does the copy for drives without links (FAT, some shares). */
async function placeNew(temporary, target) {
  try {
    await link(temporary, target);
  } catch (error) {
    if (error?.code === "EEXIST") throw error;
    await copyFile(temporary, target, constants.COPYFILE_EXCL);
  }
}
