import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { broughtBackShapes, historyStateClockLabel } from "@/lib/historyRestore";
import { historyPlayNext } from "@/lib/historyStepping";
import { normalizeLidOptions } from "@/lib/lidTool";
import { exportLylProject } from "@/lib/lylProject";
import {
  MCP_GRIDFINITY_SPLIT_ALONE,
  mcpGridfinityOutlinePatch,
  mcpGridfinityOverhangPatch,
  mcpGridfinityPaddingPatch,
  mcpGridfinitySplitCheck,
  mcpThreadSizeParams,
} from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id = "box-1"): WorkplaneShape => ({
  id,
  name: "Box",
  kind: "box",
  x: 0,
  y: 0,
  z: 0,
  size: 20,
  width: 20,
  depth: 10,
  height: 5,
  rotation: 0,
  color: "#d84a3a",
});

function hasPhpCli(): boolean {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function evalStorePhpFunctions<T>(phpCode: string, env: Record<string, string | undefined> = {}): T {
  const storePhpPath = path.join(process.cwd(), "apps/web/public/store.php");
  const src = readFileSync(storePhpPath, "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  const childEnv = { ...process.env };
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete childEnv[key];
    else childEnv[key] = value;
  }
  const out = execFileSync("php", [], {
    input: `${src.slice(0, cut)}\n${phpCode}`,
    encoding: "utf8",
    env: childEnv,
  });
  return JSON.parse(out) as T;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close();
        reject(new Error("no port"));
        return;
      }
      const { port } = addr;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

async function waitForPort(port: number, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/store.php?embedHost=1`);
      if (res.ok) return;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`php -S did not become ready on port ${port}`);
}

async function packageBytes(projectName = "Box") {
  return exportLylProject({
    projectId: "p1",
    projectName,
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box()],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

describe("audit gp9-05 r2: mcpShapeSettings blind spots", () => {
  it("refuses contradictory threadSize and threadDiameter in mcpThreadSizeParams", () => {
    expect(() => mcpThreadSizeParams({ threadSize: "M6", threadDiameter: 10 }, "metric")).toThrow(/threadSize "M6"/);
  });

  it("keeps explicit width in mcpGridfinityPaddingPatch instead of overwriting it", () => {
    const baseplate: WorkplaneShape = {
      ...box("gf-plate"),
      kind: "gridfinity",
      gridfinityType: "baseplate",
      width: 84,
      depth: 84,
      size: 84,
      height: 4.65,
    };
    const patch = mcpGridfinityPaddingPatch(baseplate, {}, { gridfinityPaddingLeft: 10, width: 120 });
    expect(patch.width).toBeUndefined();
    expect(patch.gridfinityPaddingLeft).toBe(10);
  });

  it("keeps explicit x in mcpGridfinityOverhangPatch instead of shifting it", () => {
    const bin: WorkplaneShape = {
      ...box("gf-bin"),
      kind: "gridfinity",
      gridfinityType: "bin",
      width: 41.5,
      depth: 41.5,
      size: 41.5,
      height: 21,
      x: 10,
      z: 0,
    };
    const patch = mcpGridfinityOverhangPatch(bin, {}, { gridfinityOverhangLeft: 10, x: 50 });
    expect(patch.x).toBeUndefined();
    expect(patch.width).toBeGreaterThan(41.5);
  });

  it("refuses turning off gridfinityLargePlate while stored outline requires it", () => {
    const largePlate: WorkplaneShape = {
      ...box("gf-outline"),
      kind: "gridfinity",
      gridfinityType: "baseplate",
      gridfinityLargePlate: true,
      width: 700,
      depth: 700,
      size: 700,
      height: 4.65,
      gridfinityOutline: [
        { x: -350, z: -350 },
        { x: 350, z: -350 },
        { x: 350, z: 350 },
        { x: -350, z: 350 },
      ],
    };
    expect(() => mcpGridfinityOutlinePatch(largePlate, { gridfinityLargePlate: false })).toThrow(/gridfinityLargePlate/);
  });

  it("refuses splitting a locked Gridfinity baseplate in mcpGridfinitySplitCheck", () => {
    const lockedPlate: WorkplaneShape = {
      ...box("gf-locked"),
      kind: "gridfinity",
      gridfinityType: "baseplate",
      width: 420,
      depth: 420,
      size: 420,
      height: 4.65,
      locked: true,
    };
    expect(() =>
      mcpGridfinitySplitCheck(lockedPlate, { gridfinitySplit: true }, { width: 180, depth: 180 }),
    ).toThrow(MCP_GRIDFINITY_SPLIT_ALONE);
  });
});

describe("audit gp9-05 r2: historyStepping, historyRestore, and lidTool blind spots", () => {
  it("steps all the way to max in historyPlayNext before stopping", () => {
    expect(historyPlayNext(4, 5, 1)).toBe(5);
    expect(historyPlayNext(5, 5, 1)).toBeNull();
  });

  it("deduplicates repeated IDs in broughtBackShapes", () => {
    const restored = broughtBackShapes([box("a")], ["a", "a"]);
    expect(restored).toHaveLength(1);
  });

  it("includes the date in historyStateClockLabel for the same day of a different month or year", () => {
    const now = Date.UTC(2026, 5, 15, 12, 0);
    const sameDay = historyStateClockLabel(Date.UTC(2026, 5, 15, 10, 0), "en-US", now);
    const prevMonthSameDate = historyStateClockLabel(Date.UTC(2026, 4, 15, 10, 0), "en-US", now);
    const prevYearSameDate = historyStateClockLabel(Date.UTC(2025, 5, 15, 10, 0), "en-US", now);
    expect(sameDay).not.toBeNull();
    expect(prevMonthSameDate).not.toBe(sameDay);
    expect(prevYearSameDate).not.toBe(sameDay);
  });

  it("rounds even hingeKnuckles up to an odd count of at least 3 in normalizeLidOptions", () => {
    expect(normalizeLidOptions({ hingeKnuckles: 0 }).hingeKnuckles).toBe(0);
    expect(normalizeLidOptions({ hingeKnuckles: 2 }).hingeKnuckles).toBe(3);
    expect(normalizeLidOptions({ hingeKnuckles: 4 }).hingeKnuckles).toBe(5);
  });
});

describe("audit gp9-05 r2: shared-projects/route.ts blind spots", () => {
  const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
  let root = "";
  let outside = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp9-05-r2-route-"));
    outside = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp9-05-r2-outside-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(outside, { recursive: true, force: true });
  });

  it("rejects a symlinked folder pointing outside the store root", async () => {
    const linkPath = path.join(root, "escape");
    await fs.symlink(outside, linkPath, process.platform === "win32" ? "junction" : "dir");
    const res = await POST(new Request("http://localhost/api/shared-projects?path=escape&folder=sub", {
      method: "POST",
      headers: { Origin: "http://localhost" },
    }));
    expect(res.status).toBe(400);
  });

  it("refuses moving a project onto an existing file of the same name in the target folder", async () => {
    const bytes = await packageBytes("Box");
    await fs.mkdir(path.join(root, "target"));
    await fs.writeFile(path.join(root, "Box.lyl"), bytes);
    await fs.writeFile(path.join(root, "target", "Box.lyl"), bytes);
    const stat = await fs.stat(path.join(root, "Box.lyl"));
    const revision = `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
    const res = await POST(new Request("http://localhost/api/shared-projects?moveTo=target&fileName=Box.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": `"${revision}"` },
    }));
    expect(res.status).toBe(409);
  });

  it("returns 409 instead of recreating a deleted project when If-Match is sent", async () => {
    const bytes = await packageBytes("Deleted");
    const res = await POST(new Request("http://localhost/api/shared-projects?fileName=Deleted.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": '"123-456"' },
      body: bytes.slice().buffer as ArrayBuffer,
    }));
    expect(res.status).toBe(409);
    await expect(fs.stat(path.join(root, "Deleted.lyl"))).rejects.toThrow();
  });
});

describe.runIf(hasPhpCli())("audit gp9-05 r2: store.php behavioral security and overwrite guards", () => {
  let root = "";
  let outside = "";
  let phpServer: ChildProcess | null = null;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp9-05-r2-php-"));
    outside = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp9-05-r2-php-out-"));
  });

  afterEach(async () => {
    if (phpServer && phpServer.exitCode === null) {
      phpServer.kill();
      await new Promise((r) => setTimeout(r, 100));
    }
    phpServer = null;
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(outside, { recursive: true, force: true });
  });

  it("enforces teacher role, user isolation, folder name rules, realpath containment, thumbnail size match, and http(s) origin", async () => {
    const escapeLink = path.join(root, "escape");
    await fs.symlink(outside, escapeLink, process.platform === "win32" ? "junction" : "dir");
    const thumbsDir = path.join(root, ".thumbnails");
    await fs.mkdir(thumbsDir, { recursive: true });
    // File has size 100 (0x64), thumbnail has size 200 (0xc8): must not match!
    await fs.writeFile(path.join(thumbsDir, "Box.lyl.c8-1000.png"), Buffer.from([137, 80, 78, 71]));

    const result = evalStorePhpFunctions<{
      studentIsTeacher: boolean;
      teacherIsTeacher: boolean;
      isolatedEndsWithUser: boolean;
      dotRejected: boolean;
      dotdotRejected: boolean;
      hiddenRejected: boolean;
      escapeStatus: number;
      wrongSizeThumb: string | null;
      nonHttpOrigin: boolean;
    }>(
      `
      $_SERVER['HTTP_X_USER'] = 'alice';
      $studentIsTeacher = is_teacher();
      $_SERVER['HTTP_X_USER'] = 'prof';
      $teacherIsTeacher = is_teacher();
      $isolatedRoot = store_root();
      $isolatedEndsWithUser = $isolatedRoot !== null && str_ends_with(str_replace('\\\\', '/', $isolatedRoot), '/.users/prof');
      $dotRejected = !folder_name_ok('.');
      $dotdotRejected = !folder_name_ok('..');
      $hiddenRejected = !folder_name_ok('.secret');

      $realRoot = realpath(${JSON.stringify(root)});
      $wrongSizeThumb = find_thumbnail($realRoot, 'Box.lyl', ['size' => 100, 'mtime' => 1]);

      $_SERVER['HTTP_ORIGIN'] = 'javascript://localhost';
      $_SERVER['HTTP_HOST'] = 'localhost';
      $nonHttpOrigin = same_origin();

      // Test resolve_folder escape via register_shutdown_function capture? Instead test directly via subprocess below.
      echo json_encode([
        'studentIsTeacher' => $studentIsTeacher,
        'teacherIsTeacher' => $teacherIsTeacher,
        'isolatedEndsWithUser' => $isolatedEndsWithUser,
        'dotRejected' => $dotRejected,
        'dotdotRejected' => $dotdotRejected,
        'hiddenRejected' => $hiddenRejected,
        'escapeStatus' => 0,
        'wrongSizeThumb' => $wrongSizeThumb,
        'nonHttpOrigin' => $nonHttpOrigin,
      ]);
      `,
      {
        LAYERLING_SHARED_PROJECTS_DIR: root,
        LAYERLING_USER_HEADER: "X-User",
        LAYERLING_TEACHERS: "prof",
        LAYERLING_ALLOWED_ORIGINS: "javascript://localhost",
      },
    );

    expect(result.studentIsTeacher).toBe(false);
    expect(result.teacherIsTeacher).toBe(true);
    expect(result.isolatedEndsWithUser).toBe(true);
    expect(result.dotRejected).toBe(true);
    expect(result.dotdotRejected).toBe(true);
    expect(result.hiddenRejected).toBe(true);
    expect(result.wrongSizeThumb).toBeNull();
    expect(result.nonHttpOrigin).toBe(false);
  });

  it("refuses symlink escape, stale-ETag rename, rename/copy overwrites, and teacher writes to student folders over local HTTP", async () => {
    const port = await freePort();
    const escapeLink = path.join(root, "escape");
    await fs.symlink(outside, escapeLink, process.platform === "win32" ? "junction" : "dir");

    const bytes = await packageBytes("Box");
    const aliceDir = path.join(root, ".users", "alice");
    const profDir = path.join(root, ".users", "prof");
    await fs.mkdir(aliceDir, { recursive: true });
    await fs.mkdir(profDir, { recursive: true });
    await fs.writeFile(path.join(aliceDir, "Homework.lyl"), bytes);
    await fs.writeFile(path.join(profDir, "One.lyl"), bytes);
    await fs.writeFile(path.join(profDir, "Two.lyl"), bytes);

    const profEscape = path.join(profDir, "escape");
    await fs.symlink(outside, profEscape, process.platform === "win32" ? "junction" : "dir");

    phpServer = spawn("php", ["-S", `127.0.0.1:${port}`, "-t", path.resolve(process.cwd(), "apps/web/public")], {
      env: {
        ...process.env,
        LAYERLING_SHARED_PROJECTS_DIR: root,
        LAYERLING_USER_HEADER: "X-User",
        LAYERLING_TEACHERS: "prof",
      },
      stdio: "ignore",
    });
    await waitForPort(port);

    const base = `http://127.0.0.1:${port}/store.php`;
    const profHeaders = { Origin: `http://127.0.0.1:${port}`, "X-User": "prof" };

    // 1. Symlink escape in resolve_folder -> 400
    const escapeRes = await fetch(`${base}?path=escape`, { headers: profHeaders });
    expect(escapeRes.status).toBe(400);

    // 2. Get current revision of prof/One.lyl
    const listRes = await fetch(base, { headers: profHeaders });
    expect(listRes.status).toBe(200);
    const listData = await listRes.json() as { projects: Array<{ fileName: string; revision: string }> };
    const one = listData.projects.find((p) => p.fileName === "One.lyl")!;
    expect(one).toBeTruthy();

    // 3. Stale ETag rename -> 409
    const staleRename = await fetch(`${base}?renameFileTo=Three&fileName=One.lyl`, {
      method: "POST",
      headers: { ...profHeaders, "If-Match": '"dead-beef"' },
    });
    expect(staleRename.status).toBe(409);

    // 4. Rename onto existing file Two.lyl -> 409
    const overwriteRename = await fetch(`${base}?renameFileTo=Two&fileName=One.lyl`, {
      method: "POST",
      headers: { ...profHeaders, "If-Match": `"${one.revision}"` },
    });
    expect(overwriteRename.status).toBe(409);

    // 5. Copy onto existing file Two.lyl -> 409
    const overwriteCopy = await fetch(`${base}?copyTo=Two&fileName=One.lyl`, {
      method: "POST",
      headers: { ...profHeaders, "If-Match": `"${one.revision}"` },
    });
    expect(overwriteCopy.status).toBe(409);

    // 6. Teacher write into student folder .users/alice -> 403
    const teacherWrite = await fetch(`${base}?path=.users/alice&folder=hack`, {
      method: "POST",
      headers: profHeaders,
    });
    expect(teacherWrite.status).toBe(403);
  });
});
