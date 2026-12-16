// The files the MCP server writes on this computer, for layerling_export_mesh and layerling_save_project: which name a
// path stands for, whether it may take the place of a file that is there, and the write itself.

import { randomUUID } from "node:crypto";
import { link, mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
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

/** Whether a file is at the target. Throws when there is one and it may not be replaced, or when a folder is there. */
export async function checkTarget(target, overwrite) {
  const info = await stat(target).catch(() => null);
  if (!info) return false;
  if (info.isDirectory()) throw new Error(`${target} is a folder; path must name a file`);
  if (overwrite !== true) throw alreadyThere(target);
  return true;
}

/**
 * Writes the file beside its place first and then puts it there, so a file cut short never takes the place of the one
 * there was. Without overwrite a file that appeared since checkTarget stays too. Returns whether one was replaced.
 */
export async function writeTarget(target, bytes, overwrite) {
  const exists = await checkTarget(target, overwrite);
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await mkdir(dirname(target), { recursive: true });
    await writeFile(temporary, bytes);
    if (overwrite === true) await rename(temporary, target);
    else await placeNew(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined);
    if (error?.code === "EEXIST") throw alreadyThere(target);
    throw new Error(`Could not write ${target}: ${error instanceof Error ? error.message : String(error)}`);
  }
  return exists;
}

/** A rename replaces what is there; a link does not. Drives without links (FAT, some network shares) get the rename. */
async function placeNew(temporary, target) {
  try {
    await link(temporary, target);
  } catch (error) {
    if (error?.code === "EEXIST") throw error;
    await rename(temporary, target);
    return;
  }
  await rm(temporary, { force: true }).catch(() => undefined);
}
