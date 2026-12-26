import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { originMatchesRequest } from "@/lib/sameOrigin";

export const revalidate = false;

const THUMBNAIL_DIR = path.join(process.cwd(), ".codex", "project-thumbnails");
const PNG_DATA_URL_PREFIX = "data:image/png;base64,";
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
const MAX_THUMBNAIL_REQUEST_BYTES = Math.ceil((MAX_THUMBNAIL_BYTES * 4) / 3) + PNG_DATA_URL_PREFIX.length + 2048;
// The route has no login, so anyone who can reach it can upload pictures under
// new ids. Past this total the oldest thumbnails are dropped; the dashboard
// already falls back to the plain card when one is missing.
const MAX_THUMBNAIL_DIR_BYTES = 256 * 1024 * 1024;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * The request's text, read no further than MAX_THUMBNAIL_REQUEST_BYTES; null past it. Content-Length alone is no limit:
 * a request sent in chunks declares none, and request.json() would hold all of it in memory first.
 */
async function limitedText(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_THUMBNAIL_REQUEST_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const MAX_PROJECT_ID_LENGTH = 200;

function safeProjectId(projectId: string) {
  const clean = projectId.replace(/[^a-zA-Z0-9_-]/g, "");
  return clean && clean.length <= MAX_PROJECT_ID_LENGTH ? clean : null;
}

function thumbnailPath(projectId: string) {
  const safeId = safeProjectId(projectId);
  if (!safeId) {
    return null;
  }
  return path.join(THUMBNAIL_DIR, `${safeId}.png`);
}

/** Deletes the least recently written thumbnails until the folder fits again. */
async function pruneThumbnails(keep: string) {
  const entries = await fs.readdir(THUMBNAIL_DIR);
  const files = await Promise.all(
    entries
      .filter((name) => name.endsWith(".png"))
      .map(async (name) => {
        const filePath = path.join(THUMBNAIL_DIR, name);
        const stat = await fs.lstat(filePath).catch(() => null);
        return stat && !stat.isSymbolicLink() && stat.isFile() ? { filePath, size: stat.size, mtimeMs: stat.mtimeMs } : null;
      }),
  );
  const existing = files.filter((file): file is NonNullable<typeof file> => file !== null);
  let total = existing.reduce((sum, file) => sum + file.size, 0);
  existing.sort((a, b) => a.mtimeMs - b.mtimeMs);
  for (const file of existing) {
    if (total <= MAX_THUMBNAIL_DIR_BYTES) break;
    if (file.filePath === keep) continue;
    await fs.rm(file.filePath, { force: true });
    total -= file.size;
  }
}

function isSameOriginRequest(request: Request) {
  if (!originMatchesRequest(request)) return false;

  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
}

function decodedBase64ByteLength(value: string) {
  if (value.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return Math.floor((value.length * 3) / 4) - padding;
}

export async function GET(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new NextResponse("Project thumbnails require a same-origin request", { status: 403 });
  }

  const projectId = new URL(request.url).searchParams.get("projectId") ?? "";
  const filePath = thumbnailPath(projectId);
  if (!filePath) {
    return new NextResponse("Invalid project id", { status: 400 });
  }

  try {
    const stat = await fs.lstat(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      return new NextResponse("Thumbnail not found", { status: 404 });
    }
    const image = await fs.readFile(filePath);
    return new NextResponse(image, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "image/png",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Thumbnail not found", { status: 404 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Project thumbnails require a same-origin request" }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_THUMBNAIL_REQUEST_BYTES) {
    return NextResponse.json({ error: "Thumbnail image is too large" }, { status: 413 });
  }

  let body: { dataUrl?: unknown; projectId?: unknown } | null;
  try {
    const text = await limitedText(request);
    if (text === null) return NextResponse.json({ error: "Thumbnail image is too large" }, { status: 413 });
    body = JSON.parse(text) as { dataUrl?: unknown; projectId?: unknown } | null;
  } catch {
    return NextResponse.json({ error: "Invalid thumbnail request" }, { status: 400 });
  }

  try {
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.projectId !== "string" || typeof body.dataUrl !== "string") {
      return NextResponse.json({ error: "Invalid thumbnail request" }, { status: 400 });
    }

    const filePath = thumbnailPath(body.projectId);
    if (!filePath || !body.dataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
      return NextResponse.json({ error: "Invalid thumbnail image" }, { status: 400 });
    }

    const encodedImage = body.dataUrl.slice(PNG_DATA_URL_PREFIX.length);
    const decodedBytes = decodedBase64ByteLength(encodedImage);
    if (decodedBytes === null) {
      return NextResponse.json({ error: "Invalid thumbnail image" }, { status: 400 });
    }
    if (decodedBytes > MAX_THUMBNAIL_BYTES) {
      return NextResponse.json({ error: "Thumbnail image is too large" }, { status: 413 });
    }

    const image = Buffer.from(encodedImage, "base64");
    if (image.byteLength < PNG_SIGNATURE.length || PNG_SIGNATURE.some((value, index) => image[index] !== value)) {
      return NextResponse.json({ error: "Invalid thumbnail image" }, { status: 400 });
    }

    await fs.mkdir(THUMBNAIL_DIR, { recursive: true });
    // Written beside it and put in its place in one step: a picture asked for meanwhile is the old one, never missing or
    // half written, and two pictures sent at once do not end up mixed.
    const temporary = `${filePath}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporary, image);
      await fs.rename(temporary, filePath);
    } finally {
      await fs.rm(temporary, { force: true }).catch(() => undefined);
    }
    await pruneThumbnails(filePath).catch(() => undefined);

    return NextResponse.json({ version: Date.now() });
  } catch (error) {
    // What the file system said carries the server's own paths: it goes to the log, the browser gets the plain sentence
    // (as shared-projects does).
    const fromDisk = error instanceof Error && (typeof (error as NodeJS.ErrnoException).code === "string" || typeof (error as NodeJS.ErrnoException).syscall === "string");
    if (fromDisk) console.error("project-thumbnail:", error);
    return NextResponse.json({ error: error instanceof Error && !fromDisk ? error.message : "Could not save thumbnail" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Project thumbnails require a same-origin request" }, { status: 403 });
  }

  const projectId = new URL(request.url).searchParams.get("projectId") ?? "";
  const filePath = thumbnailPath(projectId);
  if (!filePath) {
    return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
  }

  try {
    await fs.rm(filePath, { force: true });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("project-thumbnail:", error);
    return NextResponse.json({ error: "Could not delete thumbnail" }, { status: 500 });
  }
}
