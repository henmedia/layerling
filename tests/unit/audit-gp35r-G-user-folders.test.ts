import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { storeFolderNameProblem } from "@/lib/storeFolderName";
import {
  canonicalUserIdentity,
  decodeHeaderIdentity,
  legacyUserFolderName,
  USER_FOLDER_MAX_LENGTH,
  userFolderName,
} from "@/lib/userFolderName";

/*
 * Collision-free user folders under LAYERLING_USER_HEADER, full-name matching for LAYERLING_TEACHERS, raw HTTP
 * header byte decoding (UTF-8 and Latin-1), Windows device names, trailing dots, long names, legacy-folder log hints
 * without automatic moves, and Node / store.php parity (including PHP without mbstring or intl).
 */

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const ENV_KEYS = ["LAYERLING_SHARED_PROJECTS_DIR", "LAYERLING_USER_HEADER", "LAYERLING_TEACHERS"] as const;

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const WINDOWS_DEVICE_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

type RawHttpAnswer = {
  status: number;
  body: Record<string, unknown>;
};

function sendRawHttp(
  port: number,
  method: "GET" | "POST" | "DELETE",
  requestPath: string,
  extraHeaders: Array<[string, Buffer | string]>,
  body?: Uint8Array,
): Promise<RawHttpAnswer> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1", () => {
      const parts: Buffer[] = [
        Buffer.from(`${method} ${requestPath} HTTP/1.0\r\nHost: 127.0.0.1:${port}\r\nOrigin: http://127.0.0.1:${port}\r\n`, "ascii"),
      ];
      for (const [name, value] of extraHeaders) {
        parts.push(Buffer.from(`${name}: `, "ascii"));
        parts.push(typeof value === "string" ? Buffer.from(value, "latin1") : value);
        parts.push(Buffer.from("\r\n", "ascii"));
      }
      if (body && body.byteLength > 0) {
        parts.push(Buffer.from(`Content-Type: application/octet-stream\r\nContent-Length: ${body.byteLength}\r\n`, "ascii"));
      }
      parts.push(Buffer.from("\r\n", "ascii"));
      if (body && body.byteLength > 0) {
        parts.push(Buffer.from(body));
      }
      socket.write(Buffer.concat(parts));
    });
    const chunks: Buffer[] = [];
    socket.on("data", (chunk) => chunks.push(chunk));
    socket.on("end", () => {
      const full = Buffer.concat(chunks).toString("utf8");
      const split = full.indexOf("\r\n\r\n");
      const head = split === -1 ? full : full.slice(0, split);
      const rawBody = split === -1 ? "" : full.slice(split + 4);
      const statusMatch = /^HTTP\/\d\.\d (\d{3})/.exec(head);
      const status = statusMatch ? Number(statusMatch[1]) : 0;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = rawBody ? JSON.parse(rawBody) as Record<string, unknown> : {};
      } catch {
        parsed = { rawBody };
      }
      resolve({ status, body: parsed });
    });
    socket.on("error", reject);
  });
}

function findFreePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

describe("userFolderName parity table (Node and PHP without optional extensions)", () => {
  const long80 = "a".repeat(80);
  const long81 = "a".repeat(81);
  const longA = `${"a".repeat(85)}1`;
  const longB = `${"a".repeat(85)}2`;
  const longEmail = `${"u".repeat(75)}@example.com`;
  const longCutDot = `${"a".repeat(62)}.${"b".repeat(30)}`;
  const joergFolder = userFolderName("jörg")!;

  const table: Array<{ label: string; bytesHex: string; expectedExact?: string | null }> = [
    // Empty / whitespace only -> null
    { label: "empty", bytesHex: "", expectedExact: null },
    { label: "ascii-spaces", bytesHex: Buffer.from("  \t\r\n ", "utf8").toString("hex"), expectedExact: null },
    { label: "nbsp-only-utf8", bytesHex: Buffer.from("\u00a0", "utf8").toString("hex"), expectedExact: null },
    // Lossless plain names keep exact folder
    { label: "plain-anna", bytesHex: Buffer.from("anna", "utf8").toString("hex"), expectedExact: "anna" },
    { label: "plain-case", bytesHex: Buffer.from("  Max.Muster-1_2  ", "utf8").toString("hex"), expectedExact: "max.muster-1_2" },
    { label: "plain-single", bytesHex: Buffer.from("a", "utf8").toString("hex"), expectedExact: "a" },
    { label: "plain-com0", bytesHex: Buffer.from("com0", "utf8").toString("hex"), expectedExact: "com0" },
    { label: "plain-com10", bytesHex: Buffer.from("com10", "utf8").toString("hex"), expectedExact: "com10" },
    { label: "plain-console", bytesHex: Buffer.from("console", "utf8").toString("hex"), expectedExact: "console" },
    { label: "plain-len-80", bytesHex: Buffer.from(long80, "utf8").toString("hex"), expectedExact: long80 },
    // Lossless single-@ emails keep exact <local>_at_<domain> folder
    { label: "email-alice", bytesHex: Buffer.from("Alice@Example.COM", "utf8").toString("hex"), expectedExact: "alice_at_example.com" },
    { label: "email-a_b", bytesHex: Buffer.from("a_b@x.de", "utf8").toString("hex"), expectedExact: "a_b_at_x.de" },
    { label: "email-con", bytesHex: Buffer.from("con@x.de", "utf8").toString("hex"), expectedExact: "con_at_x.de" },
    { label: "email-short", bytesHex: Buffer.from("a@b", "utf8").toString("hex"), expectedExact: "a_at_b" },
    // Colliding / rewritten names get <readable>~<16-hex>
    { label: "joerg-utf8", bytesHex: Buffer.from("jörg", "utf8").toString("hex") },
    { label: "joerg-latin1", bytesHex: Buffer.from("jörg", "latin1").toString("hex") },
    { label: "JOERG-utf8", bytesHex: Buffer.from("JÖRG", "utf8").toString("hex") },
    { label: "JOERG-latin1", bytesHex: Buffer.from("JÖRG", "latin1").toString("hex") },
    { label: "juerg-utf8", bytesHex: Buffer.from("jürg", "utf8").toString("hex") },
    { label: "joerg-nfd-utf8", bytesHex: Buffer.from("jo\u0308rg", "utf8").toString("hex") },
    { label: "j_rg-plain", bytesHex: Buffer.from("j_rg", "utf8").toString("hex"), expectedExact: "j_rg" },
    { label: "j__rg-plain", bytesHex: Buffer.from("j__rg", "utf8").toString("hex"), expectedExact: "j__rg" },
    { label: "spoof-joerg-folder", bytesHex: Buffer.from(joergFolder, "utf8").toString("hex") },
    { label: "oemer-upper", bytesHex: Buffer.from("Ömer", "utf8").toString("hex") },
    { label: "oemer-lower", bytesHex: Buffer.from("ömer", "utf8").toString("hex") },
    { label: "eric-latin1-upper", bytesHex: Buffer.from("Éric", "latin1").toString("hex") },
    { label: "eric-utf8-lower", bytesHex: Buffer.from("éric", "utf8").toString("hex") },
    { label: "a+b-email", bytesHex: Buffer.from("a+b@x.de", "utf8").toString("hex") },
    { label: "alice-literal-at", bytesHex: Buffer.from("alice_at_example.com", "utf8").toString("hex") },
    { label: "at-overlap-1", bytesHex: Buffer.from("a@at_b", "utf8").toString("hex") },
    { label: "at-overlap-2", bytesHex: Buffer.from("a_at@b", "utf8").toString("hex") },
    { label: "two-at", bytesHex: Buffer.from("a@b@c", "utf8").toString("hex") },
    { label: "zhang-wei", bytesHex: Buffer.from("张伟", "utf8").toString("hex") },
    { label: "zhang-ends-a0", bytesHex: Buffer.from("张", "utf8").toString("hex") },
    { label: "li-na", bytesHex: Buffer.from("李娜", "utf8").toString("hex") },
    { label: "emoji-only", bytesHex: Buffer.from("🎉", "utf8").toString("hex") },
    { label: "dot-only", bytesHex: Buffer.from(".", "utf8").toString("hex") },
    { label: "dotdot-only", bytesHex: Buffer.from("..", "utf8").toString("hex") },
    { label: "underscores-only", bytesHex: Buffer.from("___", "utf8").toString("hex") },
    { label: "leading-dot", bytesHex: Buffer.from(".anna", "utf8").toString("hex") },
    { label: "trailing-dot", bytesHex: Buffer.from("anna.", "utf8").toString("hex") },
    { label: "trailing-two-dots", bytesHex: Buffer.from("anna..", "utf8").toString("hex") },
    { label: "leading-underscore", bytesHex: Buffer.from("_anna", "utf8").toString("hex") },
    { label: "email-leading-dot", bytesHex: Buffer.from(".alice@example.com", "utf8").toString("hex") },
    { label: "email-trailing-dot", bytesHex: Buffer.from("alice@example.com.", "utf8").toString("hex") },
    // Windows device names
    { label: "win-con", bytesHex: Buffer.from("CON", "utf8").toString("hex") },
    { label: "win-con-lower", bytesHex: Buffer.from("con", "utf8").toString("hex") },
    { label: "win-prn", bytesHex: Buffer.from("PRN", "utf8").toString("hex") },
    { label: "win-aux", bytesHex: Buffer.from("AUX", "utf8").toString("hex") },
    { label: "win-nul", bytesHex: Buffer.from("NUL", "utf8").toString("hex") },
    { label: "win-com1", bytesHex: Buffer.from("COM1", "utf8").toString("hex") },
    { label: "win-lpt9", bytesHex: Buffer.from("LPT9", "utf8").toString("hex") },
    { label: "win-con-dot", bytesHex: Buffer.from("con.", "utf8").toString("hex") },
    { label: "win-con-txt", bytesHex: Buffer.from("con.txt", "utf8").toString("hex") },
    { label: "win-con-plus", bytesHex: Buffer.from(".con.foo+bar", "utf8").toString("hex") },
    // Very long names
    { label: "long-81", bytesHex: Buffer.from(long81, "utf8").toString("hex") },
    { label: "long-86-a", bytesHex: Buffer.from(longA, "utf8").toString("hex") },
    { label: "long-86-b", bytesHex: Buffer.from(longB, "utf8").toString("hex") },
    { label: "long-email", bytesHex: Buffer.from(longEmail, "utf8").toString("hex") },
    { label: "long-cut-dot", bytesHex: Buffer.from(longCutDot, "utf8").toString("hex") },
    // Literal mojibake sent as valid UTF-8
    { label: "literal-mojibake-utf8", bytesHex: Buffer.from("jÃ¶rg", "utf8").toString("hex") },
  ];

  it("produces valid, collision-free folder names in Node and identical results in PHP (-n)", async () => {
    const nodeResults: Record<string, { canonical: string | null; folder: string | null; legacy: string | null }> = {};
    for (const row of table) {
      const rawLatin1 = Buffer.from(row.bytesHex, "hex").toString("latin1");
      const decoded = decodeHeaderIdentity(rawLatin1);
      const canonical = canonicalUserIdentity(decoded);
      const folder = userFolderName(decoded);
      const legacy = legacyUserFolderName(rawLatin1);
      nodeResults[row.label] = { canonical, folder, legacy };

      if (row.expectedExact !== undefined) {
        expect([row.label, folder]).toEqual([row.label, row.expectedExact]);
      }
      if (folder !== null) {
        expect([row.label, folder.length <= USER_FOLDER_MAX_LENGTH]).toEqual([row.label, true]);
        expect([row.label, storeFolderNameProblem(folder, [])]).toEqual([row.label, null]);
        expect([row.label, WINDOWS_DEVICE_RE.test(folder)]).toEqual([row.label, false]);
        expect([row.label, /^[a-z0-9_.-]+(?:~[0-9a-f]{16})?$/.test(folder)]).toEqual([row.label, true]);
        expect([row.label, folder.startsWith(".") || folder.endsWith(".")]).toEqual([row.label, false]);
      }
    }

    // Same-person pairs
    expect(nodeResults["joerg-utf8"].folder).toBe(nodeResults["joerg-latin1"].folder);
    expect(nodeResults["joerg-utf8"].folder).toBe(nodeResults["JOERG-utf8"].folder);
    expect(nodeResults["joerg-utf8"].folder).toBe(nodeResults["JOERG-latin1"].folder);
    expect(nodeResults["oemer-upper"].folder).toBe(nodeResults["oemer-lower"].folder);
    expect(nodeResults["eric-latin1-upper"].folder).toBe(nodeResults["eric-utf8-lower"].folder);
    expect(nodeResults["win-con"].folder).toBe(nodeResults["win-con-lower"].folder);

    // Distinctness across all distinct identities
    const expectedSameGroups = new Set([
      "empty", "ascii-spaces", "nbsp-only-utf8",
      "joerg-latin1", "JOERG-utf8", "JOERG-latin1",
      "oemer-lower", "eric-utf8-lower", "win-con-lower",
    ]);
    const seen = new Map<string, string>();
    for (const row of table) {
      if (expectedSameGroups.has(row.label)) continue;
      const folder = nodeResults[row.label].folder;
      expect([row.label, folder !== null]).toEqual([row.label, true]);
      const prev = seen.get(folder!);
      expect([row.label, prev]).toEqual([row.label, undefined]);
      seen.set(folder!, row.label);
    }

    // Specific readable prefixes and non-empty fallback
    expect(nodeResults["joerg-utf8"].folder).toMatch(/^j_rg~[0-9a-f]{16}$/);
    expect(nodeResults["juerg-utf8"].folder).toMatch(/^j_rg~[0-9a-f]{16}$/);
    expect(nodeResults["a+b-email"].folder).toMatch(/^a_b_at_x\.de~[0-9a-f]{16}$/);
    expect(nodeResults["alice-literal-at"].folder).toMatch(/^alice_at_example\.com~[0-9a-f]{16}$/);
    expect(nodeResults["zhang-wei"].folder).toMatch(/^user~[0-9a-f]{16}$/);
    expect(nodeResults["zhang-ends-a0"].folder).toMatch(/^user~[0-9a-f]{16}$/);
    expect(nodeResults["win-con"].folder).toMatch(/^con~[0-9a-f]{16}$/);
    expect(nodeResults["win-con-txt"].folder).toMatch(/^con_txt~[0-9a-f]{16}$/);
    expect(nodeResults["win-con-plus"].folder).toMatch(/^con_foo_bar~[0-9a-f]{16}$/);
    expect(nodeResults["long-cut-dot"].folder).toMatch(/^a{62}~[0-9a-f]{16}$/);

    // Compare every single row against store.php under php -n (no mbstring, no intl)
    if (!hasPhp) return;
    const storePhp = await fs.readFile(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
    const cut = storePhp.indexOf("$method = $_SERVER['REQUEST_METHOD']");
    expect(cut).toBeGreaterThan(0);
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35rG-php-table-"));
    try {
      const probeScript = path.join(tmpDir, "probe.php");
      await fs.writeFile(
        probeScript,
        `${storePhp.slice(0, cut)}
$rows = json_decode($argv[1], true);
$out = [];
foreach ($rows as $row) {
  $raw = hex2bin($row['bytesHex']);
  $folder = user_folder_name($raw);
  $out[$row['label']] = [
    'canonical' => canonical_user_identity($raw),
    'folder' => $folder,
    'folderOk' => $folder === null ? null : folder_name_ok($folder, false),
    'legacy' => legacy_user_folder_name($raw),
  ];
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
`,
        "utf8",
      );
      const phpRaw = execFileSync("php", ["-n", probeScript, JSON.stringify(table)], { encoding: "utf8" });
      const phpResults = JSON.parse(phpRaw) as Record<string, { canonical: string | null; folder: string | null; folderOk: boolean | null; legacy: string | null }>;
      for (const row of table) {
        expect([row.label, phpResults[row.label].folder]).toEqual([row.label, nodeResults[row.label].folder]);
        expect([row.label, phpResults[row.label].canonical]).toEqual([row.label, nodeResults[row.label].canonical]);
        expect([row.label, phpResults[row.label].legacy]).toEqual([row.label, nodeResults[row.label].legacy]);
        if (phpResults[row.label].folder !== null) {
          expect([row.label, phpResults[row.label].folderOk]).toEqual([row.label, true]);
        }
      }
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    }
  });
});

describe("raw HTTP end-to-end isolation, teacher matching, and legacy-folder log hints (Node + PHP)", () => {
  const longPrefix = "s".repeat(90);
  const longTeacher = `${longPrefix}1`;
  const longImposter = `${longPrefix}2`;
  const teachersEnv = `jörg, a_b@x.de, alice@example.com, 张伟, ${longTeacher}`;

  let base = "";
  const previousEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
  let design: Uint8Array<ArrayBuffer>;

  // Real Node HTTP server wrapping GET/POST just like Next.js converts IncomingMessage headers into Web Headers.
  let nodeServer: http.Server | null = null;
  let nodePort = 0;

  // Real PHP built-in server running without extensions (-n) and capturing error_log to a file.
  let phpProc: ChildProcess | null = null;
  let phpPort = 0;
  let phpErrorLog = "";

  beforeAll(async () => {
    ENV_KEYS.forEach((key) => { previousEnv[key] = process.env[key]; });
    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35rG-http-")));
    design = new Uint8Array(await exportLylProject({
      projectId: "p1",
      projectName: "Mine",
      createdAt: 1,
      modifiedAt: 1,
      shapes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      compressionLevel: 1,
    }));

    // Start real Node HTTP server delegating to route.ts GET/POST
    nodePort = await findFreePort();
    nodeServer = http.createServer(async (req, res) => {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === "string") headers.append(key, value);
        else if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
      const webReq = new Request(`http://127.0.0.1:${nodePort}${req.url ?? "/api/shared-projects"}`, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
      });
      const response = req.method === "POST" ? await POST(webReq) : req.method === "DELETE" ? await DELETE(webReq) : await GET(webReq);
      const responseBytes = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Content-Length": String(responseBytes.byteLength),
      });
      res.end(responseBytes);
    });
    await new Promise<void>((resolve) => nodeServer!.listen(nodePort, "127.0.0.1", () => resolve()));

    if (!hasPhp) return;
    const phpDir = path.join(base, "php");
    await fs.mkdir(phpDir, { recursive: true });
    copyFileSync(path.join(process.cwd(), "apps/web/public/store.php"), path.join(phpDir, "store.php"));
    phpErrorLog = path.join(base, "php-errors.log");
    await fs.writeFile(phpErrorLog, "", "utf8");
    phpPort = await findFreePort();
    const phpEnv = {
      ...process.env,
      LAYERLING_USER_HEADER: "X-User",
      LAYERLING_TEACHERS: teachersEnv,
    };
    delete phpEnv.LAYERLING_SHARED_PROJECTS_DIR;
    const program = execFileSync("php", ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
    phpProc = spawn(
      program,
      ["-n", "-d", "log_errors=On", "-d", `error_log=${phpErrorLog}`, "-S", `127.0.0.1:${phpPort}`, "-t", phpDir],
      { env: phpEnv, stdio: "ignore" },
    );
    for (let attempt = 0; attempt < 100 && !(await fetch(`http://127.0.0.1:${phpPort}/store.php`).catch(() => null)); attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  });

  afterAll(async () => {
    nodeServer?.close();
    phpProc?.kill();
    ENV_KEYS.forEach((key) => {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    });
    await fs.rm(base, { recursive: true, force: true }).catch(() => undefined);
  });

  for (const server of ["the Node route", "store.php"] as const) {
    describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
      let store = "";
      const port = () => (server === "store.php" ? phpPort : nodePort);
      const endpoint = () => (server === "store.php" ? "/store.php" : "/api/shared-projects");

      const askRaw = (method: "GET" | "POST" | "DELETE", query: string, userBytes?: Buffer, body?: Uint8Array) =>
        sendRawHttp(
          port(),
          method,
          query ? `${endpoint()}?${query}` : endpoint(),
          userBytes ? [["X-User", userBytes]] : [],
          body,
        );

      beforeEach(async () => {
        if (server === "store.php") {
          store = path.join(base, "php", "store");
          await fs.writeFile(phpErrorLog, "", "utf8");
        } else {
          store = path.join(base, "node");
          process.env.LAYERLING_SHARED_PROJECTS_DIR = store;
          process.env.LAYERLING_USER_HEADER = "X-User";
          process.env.LAYERLING_TEACHERS = teachersEnv;
        }
        await fs.rm(store, { recursive: true, force: true });
        await fs.mkdir(store, { recursive: true });
        await fs.writeFile(path.join(store, "Public.lyl"), design);
      });

      it("isolates jörg/jürg, unifies UTF-8 and Latin-1 header bytes, and keeps non-ASCII-only users out of the shared root", async () => {
        const joergUtf8 = Buffer.from("jörg", "utf8");
        const joergLatin1 = Buffer.from("jörg", "latin1");
        const joergUpperUtf8 = Buffer.from("JÖRG", "utf8");
        const joergUpperLatin1 = Buffer.from("JÖRG", "latin1");
        const juergUtf8 = Buffer.from("jürg", "utf8");
        const zhangWei = Buffer.from("张伟", "utf8");
        const zhangEndsA0 = Buffer.from("张", "utf8"); // 0xE5 0xBC 0xA0 (ends with NBSP byte)

        // jörg saves Mine.lyl over raw UTF-8 HTTP
        const saved = await askRaw("POST", "fileName=Mine", joergUtf8, design);
        expect(saved.status).toBe(201);

        // UTF-8 and Latin-1 case variants of jörg all see the exact same folder and design
        for (const variant of [joergUtf8, joergLatin1, joergUpperUtf8, joergUpperLatin1]) {
          const list = await askRaw("GET", "", variant);
          expect(list.status).toBe(200);
          expect((list.body.projects as Array<{ name: string }>).map((p) => p.name)).toEqual(["Mine"]);
        }

        // jürg does not see jörg's design
        const juergList = await askRaw("GET", "", juergUtf8);
        expect(juergList.status).toBe(200);
        expect(juergList.body.projects).toEqual([]);

        // Non-ASCII-only identities ("张伟", "张") never fall back to the shared root (Public.lyl)
        for (const nonAscii of [zhangWei, zhangEndsA0]) {
          const list = await askRaw("GET", "", nonAscii);
          expect(list.status).toBe(200);
          expect(list.body.projects).toEqual([]);
        }
        expect((await askRaw("POST", "fileName=ZhangPart", zhangWei, design)).status).toBe(201);
        expect(((await askRaw("GET", "", zhangWei)).body.projects as Array<{ name: string }>).map((p) => p.name)).toEqual(["ZhangPart"]);
        expect(((await askRaw("GET", "", zhangEndsA0)).body.projects as Array<{ name: string }>).map((p) => p.name)).toEqual([]);

        // Truly unauthenticated request still sees shared root
        const unauth = await askRaw("GET", "");
        expect(unauth.status).toBe(200);
        expect((unauth.body.projects as Array<{ name: string }>).map((p) => p.name)).toEqual(["Public"]);
      });

      it("handles a+b/a_b, @/_at_, Windows device names, trailing dots, and 120-char names, and lets teachers read every student folder", async () => {
        const longStudent = `${"x".repeat(115)}9`;
        const users: Array<[string, string]> = [
          ["a+b@x.de", "Plus"],
          ["a_b@x.de", "Under"],
          ["alice@example.com", "AliceEmail"],
          ["alice_at_example.com", "AliceLiteral"],
          ["CON", "ConDesign"],
          ["NUL", "NulDesign"],
          ["con.txt", "ConTxtDesign"],
          ["anna", "AnnaPlain"],
          ["anna.", "AnnaDot"],
          [longStudent, "LongDesign"],
          ["张伟", "ZhangDesign"],
        ];

        for (const [identity, title] of users) {
          const res = await askRaw("POST", `fileName=${title}`, Buffer.from(identity, "utf8"), design);
          expect([identity, res.status]).toEqual([identity, 201]);
        }

        // Every user sees only their own single design
        for (const [identity, title] of users) {
          const list = await askRaw("GET", "", Buffer.from(identity, "utf8"));
          expect([identity, list.status, (list.body.projects as Array<{ name: string }>).map((p) => p.name)]).toEqual([identity, 200, [title]]);
        }

        // Teacher opens every student folder under .users/ without 400 or 404
        const top = await askRaw("GET", "path=.users", Buffer.from("张伟", "utf8"));
        expect(top.status).toBe(200);
        expect(top.body.readOnly).toBe(true);
        const listedFolders = (top.body.folders as Array<{ name: string }>).map((f) => f.name);
        for (const [identity, title] of users) {
          const expectedFolder = userFolderName(identity)!;
          expect(listedFolders).toContain(expectedFolder);
          const sub = await askRaw("GET", `path=${encodeURIComponent(`.users/${expectedFolder}`)}`, Buffer.from("张伟", "utf8"));
          expect([identity, sub.status, (sub.body.projects as Array<{ name: string }>).map((p) => p.name)]).toEqual([identity, 200, [title]]);
        }

        // Non-ASCII teacher still cannot delete or write into a student's folder (403)
        const conFolder = userFolderName("CON")!;
        const refusedDelete = await askRaw(
          "DELETE",
          `path=${encodeURIComponent(`.users/${conFolder}`)}&fileName=ConDesign.lyl`,
          Buffer.from("张伟", "utf8"),
        );
        expect(refusedDelete.status).toBe(403);
        expect((await fs.readdir(path.join(store, ".users", conFolder))).filter((n) => !n.startsWith("."))).toEqual(["ConDesign.lyl"]);
      });

      it("compares LAYERLING_TEACHERS by full canonical identity rather than shortened folder names", async () => {
        // Real teachers (UTF-8 and Latin-1, ASCII and non-ASCII, and >80 char)
        for (const teacherBytes of [
          Buffer.from("jörg", "utf8"),
          Buffer.from("JÖRG", "utf8"),
          Buffer.from("JÖRG", "latin1"),
          Buffer.from("a_b@x.de", "utf8"),
          Buffer.from("alice@example.com", "utf8"),
          Buffer.from("张伟", "utf8"),
          Buffer.from(longTeacher, "utf8"),
        ]) {
          const res = await askRaw("GET", "", teacherBytes);
          expect([teacherBytes.toString("hex"), res.status, res.body.teacher]).toEqual([teacherBytes.toString("hex"), 200, true]);
          expect((await askRaw("GET", "path=.users", teacherBytes)).status).toBe(200);
        }

        // Colliding non-teachers must NOT get teacher access
        for (const imposterBytes of [
          Buffer.from("jürg", "utf8"),
          Buffer.from("a+b@x.de", "utf8"),
          Buffer.from("alice_at_example.com", "utf8"),
          Buffer.from("李娜", "utf8"),
          Buffer.from(longImposter, "utf8"),
        ]) {
          const res = await askRaw("GET", "", imposterBytes);
          expect([imposterBytes.toString("hex"), res.status, res.body.teacher]).toEqual([imposterBytes.toString("hex"), 200, undefined]);
          expect((await askRaw("GET", "path=.users", imposterBytes)).status).toBe(400);
        }

        if (server === "store.php") {
          // REMOTE_USER set by the web server still wins over forged HTTP_REMOTE_USER for both isolation and teacher check.
          const storePhp = await fs.readFile(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
          const cut = storePhp.indexOf("$method = $_SERVER['REQUEST_METHOD']");
          const probe = path.join(base, "probe-remote-user.php");
          await fs.writeFile(
            probe,
            `${storePhp.slice(0, cut)}
putenv('LAYERLING_USER_HEADER=Remote-User');
putenv('LAYERLING_TEACHERS=jörg,张伟');
$_SERVER['REMOTE_USER'] = 'jürg';
$_SERVER['HTTP_REMOTE_USER'] = 'jörg';
$juergWins = ['folder' => authenticated_user_folder(), 'teacher' => is_teacher()];
$_SERVER['REMOTE_USER'] = '张伟';
$_SERVER['HTTP_REMOTE_USER'] = 'anna';
$zhangWins = ['folder' => authenticated_user_folder(), 'teacher' => is_teacher()];
echo json_encode(['juergWins' => $juergWins, 'zhangWins' => $zhangWins]);
`,
            "utf8",
          );
          const remoteCheck = JSON.parse(execFileSync("php", ["-n", probe], { encoding: "utf8" })) as {
            juergWins: { folder: string; teacher: boolean };
            zhangWins: { folder: string; teacher: boolean };
          };
          expect(remoteCheck.juergWins).toEqual({ folder: userFolderName("jürg"), teacher: false });
          expect(remoteCheck.zhangWins).toEqual({ folder: userFolderName("张伟"), teacher: true });
        }
      });

      it("keeps existing old short folders untouched and logs one hint line only when creating a new folder", async () => {
        const oldJoergDir = path.join(store, ".users", "j__rg");
        const oldAbDir = path.join(store, ".users", "a_b_at_x.de");
        await fs.mkdir(oldJoergDir, { recursive: true });
        await fs.mkdir(oldAbDir, { recursive: true });
        await fs.writeFile(path.join(oldJoergDir, "LegacyJoerg.lyl"), design);
        await fs.writeFile(path.join(oldAbDir, "LegacyAb.lyl"), design);

        const warnSpy = server === "the Node route" ? vi.spyOn(console, "warn").mockImplementation(() => undefined) : null;
        try {
          const newJoergFolder = userFolderName("jörg")!;
          const newAPlusBFolder = userFolderName("a+b@x.de")!;

          // 1. Lossless a_b@x.de opens its existing folder directly and logs nothing
          const abRes = await askRaw("GET", "", Buffer.from("a_b@x.de", "utf8"));
          expect(abRes.status).toBe(200);
          expect((abRes.body.projects as Array<{ name: string }>).map((p) => p.name)).toEqual(["LegacyAb"]);

          // 2. jörg (UTF-8) gets new folder j_rg~<hash>; old j__rg stays untouched; one line logged
          const joergFirst = await askRaw("GET", "", Buffer.from("jörg", "utf8"));
          expect(joergFirst.status).toBe(200);
          expect(joergFirst.body.projects).toEqual([]);
          // Second request must not log again
          const joergSecond = await askRaw("GET", "", Buffer.from("jörg", "utf8"));
          expect(joergSecond.status).toBe(200);

          // 3. a+b@x.de gets new folder a_b_at_x.de~<hash>; old a_b_at_x.de stays untouched; one line logged
          const plusFirst = await askRaw("GET", "", Buffer.from("a+b@x.de", "utf8"));
          expect(plusFirst.status).toBe(200);
          expect(plusFirst.body.projects).toEqual([]);

          // Old folders and files are completely untouched (ignore store.php's .htaccess guard file)
          expect((await fs.readdir(oldJoergDir)).filter((name) => !name.startsWith("."))).toEqual(["LegacyJoerg.lyl"]);
          expect((await fs.readdir(oldAbDir)).filter((name) => !name.startsWith("."))).toEqual(["LegacyAb.lyl"]);
          expect((await fs.stat(path.join(store, ".users", newJoergFolder))).isDirectory()).toBe(true);
          expect((await fs.stat(path.join(store, ".users", newAPlusBFolder))).isDirectory()).toBe(true);

          const logLines = server === "the Node route"
            ? warnSpy!.mock.calls.map((args) => args.join(" "))
            : (await fs.readFile(phpErrorLog, "utf8")).split(/\r?\n/).filter((line) => line.includes("shared-projects:"));

          const joergLogs = logLines.filter((line) => line.includes(`.users/${newJoergFolder}`) && line.includes(".users/j__rg"));
          const plusLogs = logLines.filter((line) => line.includes(`.users/${newAPlusBFolder}`) && line.includes(".users/a_b_at_x.de"));
          expect(joergLogs).toHaveLength(1);
          expect(plusLogs).toHaveLength(1);
        } finally {
          warnSpy?.mockRestore();
        }
      });
    });
  }
});
