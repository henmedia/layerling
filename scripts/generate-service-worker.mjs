import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainScript } from "./is-main-script.mjs";

// Writes sw.js into the static export: the service worker that keeps the whole
// program on the visitor's computer after the first visit, so layerling starts
// without internet. It runs after `next build`, when the export's file names
// (with their content hashes) are final.
//
// The rules, all in serviceWorkerSource below:
// - Program files are stored on install. Those whose name carries their
//   content (/_next/static/, /occt/<version>/) are served from the computer;
//   the rest (icons, manifold, the Graphite stylesheet) come fresh while
//   online and from the stored copy offline.
// - The page itself (a navigation) always comes fresh from the server while
//   there is a connection - "reload the page to get the new version" keeps
//   working. Only offline, or after NAVIGATION_TIMEOUT_MS without an answer,
//   the stored page is used; it belongs to the stored program files.
// - The Japanese typeface (/fonts/japanese/<hash>/) is not stored on install:
//   most visitors never write Japanese. The first fetch of a file puts it in a
//   cache of its own, layerling-fonts, which lives across versions; only the
//   folders of other cuts are removed from it.
// - The sentences of the languages (/_next/static/chunks/language-<code>...) are not all stored: 27 languages
//   were a third of the program's download, and hardly anyone uses more than one or two. Stored are those this
//   computer uses: the page writes them down (lib/offlineLanguages.ts), and one chosen later is stored when it is
//   fetched. English is part of the program. Where nothing is written down (the version before did not do it),
//   all of them are stored as before, so nobody loses theirs by the update; the page's note then clears up.
// - The guide's pages and search indexes (GUIDE_CACHE, layerling-guide) are
//   one copy across versions, each stored under its content hash: a deploy
//   fetches only the pages that changed (all 544 pages and 27 indexes, some
//   76 MB, were fetched again and stored once per kept version before).
// - Installing takes whatever a kept copy already holds with the same content
//   (files whose name carries their content, or whose hash matches) instead of
//   fetching it again; only what is new or changed comes from the server.
// - PHP (server storage, contact form) and the dev API never touch the cache.
// - The copies of the last KEEP_VERSIONS versions stay. A page that is still
//   open when a new version arrives keeps running on its own files: it loads
//   some of them only when needed (the CAD workers, for one), and by then the
//   deploy has removed them from the server. Deleting the old copy at once
//   made "finish sketch" fail with "worker failed to start" (discussion #88).

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const exportRoot = join(repositoryRoot, "apps", "web", ".next-export");

/**
 * Which exported files go into the offline copy, as site paths ("/x/y.js").
 * Left out: server scripts, files only crawlers read, source maps, and the
 * bundler's own copy of the CAD kernel under _next/static/media - the program
 * loads the kernel from /occt/<version>/, and a second 21 MB copy would only
 * double the download.
 */
export function precachePaths(relativeFiles) {
  const paths = [];
  for (const file of relativeFiles) {
    const path = "/" + file.split(sep).join("/");
    if (path.endsWith(".php")) continue;
    if (path.endsWith(".map")) continue;
    // version.json is what an open page asks for to learn that a new version arrived: never stored.
    if (path === "/sw.js" || path === "/version.json" || path === "/index.txt" || path === "/robots.txt" || path === "/sitemap.xml") continue;
    if (path === "/404.html" || path.startsWith("/404/")) continue;
    if (path.startsWith("/_next/static/media/") && path.endsWith(".wasm")) continue;
    // Fetched when a text needs Japanese; the service worker stores it then (FONT_CACHE).
    if (path.startsWith("/fonts/japanese/")) continue;
    // "What's new" in one language each (scripts/split-whats-new.mjs), about 15 MB for all 27: fetched from the network
    // when the list opens; offline the program falls back on all languages in one, which is in its own files.
    if (path.startsWith("/whats-new/")) continue;
    // The pictures on its cards add up over the versions; offline a card stands without its picture.
    if (path.startsWith("/assets/whats-new/")) continue;
    // The brand kit's large pictures and its ZIP are for downloading; the logo page shows the badges from their SVGs.
    if (/^\/assets\/layerling\/layerling-(?:banner-.*\.png|badge-.*\.png|brand-kit\.zip)$/.test(path)) continue;
    // The guide's pages are small text and worth having offline; its pictures
    // are not, and would triple the download for a page few people open. English
    // keeps its own in guide/img, every other language in guide/<code>/img.
    if (/^\/guide\/(?:[^/]+\/)?img\//.test(path)) continue;
    // The page with every chapter in a row is for printing: about 400 KB per language, opened by few.
    if (/^\/guide\/(?:[^/]+\/)?print-all\.html$/.test(path)) continue;
    // The shape catalogue (PDF, about 6 MB) is made at a release and read online.
    if (path.startsWith("/downloads/")) continue;
    paths.push(path === "/index.html" ? "/" : path);
  }
  return paths.sort();
}

/**
 * Whether an offline path is a page or the search index of the guide: a file in guide/ or in a language's folder
 * under it (guideDir in languages.ts), as opposed to the program's files and the site's top-level pages.
 */
export function isGuidePath(path) {
  return /^\/guide\/(?:[^/]+\/)?(?:[^/]+\.html|(?:search-index|tool-cards)\.json)$/.test(path);
}

const LANGUAGE_FILE = /^\/_next\/static\/chunks\/language-([a-z]{2}(?:-(?:br|pt|cn|tw))?)(?:-[a-z]+)?\.[0-9a-f]+\.js$/;

/**
 * The files with a language's sentences, by language: chunks lib/i18n.ts names "language-<code>". Every language of
 * `codes` must have one, or the export stops: a file not recognized would again be stored on every computer.
 */
export function languageFiles(paths, codes = []) {
  const files = {};
  for (const path of paths) {
    const code = LANGUAGE_FILE.exec(path)?.[1];
    if (code && code !== "en") (files[code] ??= []).push(path);
  }
  const missing = codes.filter((code) => code !== "en" && !files[code]);
  if (missing.length > 0) throw new Error(`No language file found for: ${missing.join(", ")}`);
  return files;
}

/** A file's content hash as the service worker checks it: SHA-256, the first 16 hex digits. */
export function contentHash(bytes) {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 16);
}

/**
 * version.json: what a page that is already open asks for now and then. A different build means a
 * deploy happened since it loaded, and it offers a reload. The titles of the newest highlights go
 * along so the offer can say what is new.
 */
export function versionFileSource(packageVersion, build, whatsNewEntries) {
  const highlights = whatsNewEntries.slice(0, 12).flatMap((entry) => entry.items.map((item) => ({ version: entry.version, title: item.title })));
  return JSON.stringify({ version: packageVersion, build, highlights });
}

export function serviceWorkerSource(version, paths, hashes = {}, languages = {}) {
  const ofLanguages = new Set(Object.values(languages).flat());
  const guide = paths.filter(isGuidePath);
  const program = paths.filter((path) => !isGuidePath(path) && !ofLanguages.has(path));
  const hashOf = Object.fromEntries(paths.filter((path) => hashes[path]).map((path) => [path, hashes[path]]));
  return `// Generated by scripts/generate-service-worker.mjs - do not edit.
// Keeps layerling on this computer so it also starts without internet.
const VERSION = ${JSON.stringify(version)};
const CACHE = "layerling-" + VERSION;
const PRECACHE = ${JSON.stringify(program)};
const PRECACHED = new Set(PRECACHE);
// The guide's pages and search indexes: one copy for all versions, each under its content hash.
const GUIDE = ${JSON.stringify(guide)};
const GUIDE_FILES = new Set(GUIDE);
// The sentences of each language but English: only those of the languages used here are stored.
const LANGUAGES = ${JSON.stringify(languages)};
const LANGUAGE_FILES = new Set(Object.values(LANGUAGES).flat());
// Each file's content hash (SHA-256, 16 hex digits), to take a copy already stored instead of fetching it.
const HASHES = ${JSON.stringify(hashOf)};
const NAVIGATION_TIMEOUT_MS = 4000;
const ENGINE_TIMEOUT_MS = 12000;
const KEEP_VERSIONS = 3;
const META_CACHE = "layerling-meta";
const FONT_CACHE = "layerling-fonts";
const GUIDE_CACHE = "layerling-guide";
const VERSIONS_KEY = "/__layerling-versions";
// The languages used on this computer, written by the page (lib/offlineLanguages.ts): a worker cannot read its settings.
const LANGUAGES_KEY = "/__layerling-languages";
const GUIDE_RELEASED_KEY = "/__layerling-guide-released";
const GUIDE_RELEASE_PAUSE_MS = 30 * 24 * 60 * 60 * 1000;
// How many files are fetched at the same time on install.
const INSTALL_PARALLEL = 6;

// If the app freed the offline guide copy to make room for a save (#2565), skip re-caching the guide for 30 days.
async function guidePaused(existingNames) {
  if (!existingNames.includes(META_CACHE)) return false;
  try {
    const meta = await caches.open(META_CACHE);
    const stored = await meta.match(GUIDE_RELEASED_KEY);
    if (!stored) return false;
    const data = await stored.json();
    const at = data && typeof data.at === "number" ? data.at : NaN;
    const age = Date.now() - at;
    return Number.isFinite(age) && age >= 0 && age < GUIDE_RELEASE_PAUSE_MS;
  } catch {
    return false;
  }
}

// Where a guide file is kept: its path with its content hash, so a changed page is a new entry.
function guideKey(path) {
  return path + "?h=" + (HASHES[path] || VERSION);
}

async function hashOf(response) {
  const digest = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest).slice(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Whether a file is what this version was built with. A transfer cut short can arrive as a complete answer, and a
// file under /_next/static/ is never asked for again once it is stored (Issue #3036).
async function isIntact(path, response) {
  return !HASHES[path] || (await hashOf(response)) === HASHES[path];
}

// A copy of this very file in a version kept from before, only if its content hash is the one this version has.
async function storedCopy(path, olderCaches) {
  for (const older of olderCaches) {
    const stored = await older.match(path);
    if (!stored || !stored.ok) continue;
    if (HASHES[path] ? await isIntact(path, stored) : isImmutable(path)) return stored;
  }
  return null;
}

// Puts a file into a cache unless it is there: taken from a kept copy, else from the server. True when it was added.
async function storeFile(path, target, key, olderCaches) {
  const present = await target.match(key);
  if (present && (await isIntact(path, present))) return false;
  const stored = await storedCopy(path, olderCaches);
  if (stored) {
    await target.put(key, stored);
    return true;
  }
  // "no-cache" asks the server, so the offline copy never mixes in an older
  // file the browser still had in its normal cache.
  let response = await fetch(new Request(path, { cache: "no-cache" }));
  // Not the file this version was built with: asked for once more, past the browser's own cache.
  let intact = response.ok && (await isIntact(path, response));
  if (response.ok && !intact) {
    response = await fetch(new Request(path, { cache: "reload" }));
    intact = response.ok && (await isIntact(path, response));
  }
  // As cache.addAll did: one file missing and the new version does not take over.
  if (!response.ok) throw new Error("Could not store " + path + " for offline use: " + response.status);
  // Nor with a damaged file that would be served from here for good. The others come fresh from the server while
  // online, and a server in between may add to a page: those are kept as they come.
  if (isImmutable(path) && !intact) throw new Error("Could not store " + path + " for offline use: damaged");
  await target.put(key, response);
  return true;
}

// The kept copies of other versions, the newest first: that is the one most likely to hold a file as it is now.
async function openOlderCaches(existingNames) {
  const olderNames = existingNames.filter((name) => name.startsWith("layerling-") && name !== META_CACHE && name !== FONT_CACHE && name !== GUIDE_CACHE && name !== CACHE);
  return Promise.all(olderNames.reverse().map((name) => caches.open(name)));
}

// The languages the page wrote down, null where it never did.
async function languagesInUse() {
  try {
    const noted = await caches.match(LANGUAGES_KEY, { cacheName: META_CACHE });
    const list = noted ? await noted.json() : null;
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

function filesOfLanguages(codes) {
  return codes.flatMap((code) => (Object.prototype.hasOwnProperty.call(LANGUAGES, code) ? LANGUAGES[code] : []));
}

// After the page wrote down a language: what is missing of those in use is stored, and only then the others go.
let languageWork = Promise.resolve();
function keepLanguagesInUse() {
  languageWork = languageWork.then(async () => {
    const codes = await languagesInUse();
    if (!codes) return;
    const existing = await caches.keys();
    if (!existing.includes(CACHE)) return;
    const cache = await caches.open(CACHE);
    const wanted = filesOfLanguages(codes);
    const olderCaches = await openOlderCaches(existing);
    for (const path of wanted) await storeFile(path, cache, path, olderCaches);
    for (const path of LANGUAGE_FILES) if (!wanted.includes(path)) await cache.delete(path);
  }).catch(() => {
    // No connection or no room: the next start of the page asks again.
  });
  return languageWork;
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "layerling-languages") event.waitUntil(keepLanguagesInUse());
});

// After a failure nothing more is begun, and what is still under way is waited for: whoever tidies up then
// does not have files written behind its back.
async function inTurns(items, count, work) {
  let next = 0;
  let failure = null;
  await Promise.all(Array.from({ length: Math.min(count, items.length) }, async () => {
    while (!failure && next < items.length) {
      try {
        await work(items[next++]);
      } catch (error) {
        failure = failure || { error };
      }
    }
  }));
  if (failure) throw failure.error;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const existingNames = await caches.keys();
    const skipGuide = await guidePaused(existingNames);
    const cache = await caches.open(CACHE);
    const guide = skipGuide ? null : await caches.open(GUIDE_CACHE);
    // Opened once for all files.
    const olderCaches = await openOlderCaches(existingNames);
    const addedGuideKeys = [];
    const store = async (path, target, key, trackGuide = false) => {
      if ((await storeFile(path, target, key, olderCaches)) && trackGuide) addedGuideKeys.push(key);
    };
    try {
      await inTurns(PRECACHE, INSTALL_PARALLEL, (path) => store(path, cache, path));
      // Read only now: a page that has just come from the server has written its language down by this time.
      const codes = await languagesInUse();
      await inTurns(codes ? filesOfLanguages(codes) : [...LANGUAGE_FILES], INSTALL_PARALLEL, (path) => store(path, cache, path));
      if (guide && !(await guidePaused(await caches.keys()))) {
        let guideStopped = false;
        let guideChecked = 0;
        try {
          await inTurns(GUIDE, INSTALL_PARALLEL, async (path) => {
            if (guideStopped) return;
            if (++guideChecked % 16 === 0 && (await guidePaused([META_CACHE]))) {
              guideStopped = true;
              return;
            }
            await store(path, guide, guideKey(path), true);
          });
          // If an autosave freed the guide while this install was writing it, remove what we added so it stays free.
          if (guideStopped || (await guidePaused([META_CACHE]))) {
            await Promise.all(addedGuideKeys.map((key) => guide.delete(key).catch(() => {})));
          }
        } catch (guideError) {
          if (guideError && guideError.name === "QuotaExceededError") {
            // Guide caching hit storage quota (e.g. Chromium's ~300 MB session-only cap): keep PRECACHE intact,
            // clean up guide entries added by this install, and pause guide caching for 30 days.
            await Promise.all(addedGuideKeys.map((key) => guide.delete(key).catch(() => {})));
            try {
              const meta = await caches.open(META_CACHE);
              await meta.put(GUIDE_RELEASED_KEY, new Response(JSON.stringify({ at: Date.now() }), { headers: { "content-type": "application/json" } }));
            } catch {
              // Even the tiny meta marker was refused; still keep the installed program cache.
            }
          } else {
            throw guideError;
          }
        }
      }
      await self.skipWaiting();
    } catch (error) {
      // A half-written new version cache after QuotaExceededError leaves origin storage full and breaks IndexedDB autosaves.
      if (error && error.name === "QuotaExceededError") {
        // One by one: while this worker holds the cache open, deleting it as a whole gives no room back (Issue #2565).
        const written = await cache.keys().catch(() => []);
        await Promise.all(written.map((key) => cache.delete(key).catch(() => {})));
        await caches.delete(CACHE).catch(() => {});
        if (guide) await Promise.all(addedGuideKeys.map((key) => guide.delete(key).catch(() => {})));
      }
      throw error;
    }
  })());
});

// The versions in the order they arrived, newest last; copies older than the
// last KEEP_VERSIONS are removed.
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const meta = await caches.open(META_CACHE);
    const stored = await meta.match(VERSIONS_KEY);
    let versions = null;
    try {
      versions = stored ? await stored.json() : null;
    } catch {
      versions = null;
    }
    // No list yet: the copies already here belong to the version before this
    // one, written by a service worker that did not keep a list.
    if (!Array.isArray(versions)) {
      versions = (await caches.keys()).filter((name) => name.startsWith("layerling-") && name !== META_CACHE && name !== FONT_CACHE && name !== GUIDE_CACHE && name !== CACHE);
    }
    // The guide's cache is no version: it must never take one of the slots kept.
    versions = [...versions.filter((name) => name !== CACHE && name !== GUIDE_CACHE), CACHE].slice(-KEEP_VERSIONS);
    await meta.put(VERSIONS_KEY, new Response(JSON.stringify(versions), { headers: { "content-type": "application/json" } }));
    const keep = new Set([...versions, META_CACHE, FONT_CACHE, GUIDE_CACHE]);
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("layerling-") && !keep.has(name)).map((name) => caches.delete(name)));
    // Guide pages this version no longer has, or has with other content, go: the guide is kept once, as it is now.
    if (names.includes(GUIDE_CACHE)) {
      const guide = await caches.open(GUIDE_CACHE);
      const current = new Set(GUIDE.map(guideKey));
      for (const request of await guide.keys()) {
        const url = new URL(request.url);
        if (!current.has(url.pathname + url.search)) await guide.delete(request);
      }
    }
    if (versions.length === 1) await noteFirstPages(meta);
    await self.clients.claim();
  })());
});

function isNeverCached(url) {
  // downloads/ is the shape catalogue: with no connection the browser says so, instead of the editor opening in its tab.
  return url.pathname.endsWith(".php") || url.pathname.startsWith("/api/") || url.pathname.startsWith("/downloads/");
}

// The guide page a navigation asks for: "/guide" and "/guide/" are its index.html, "/guide/shapes" its shapes.html.
function guidePageOf(path) {
  if (GUIDE_FILES.has(path)) return path;
  if (path.endsWith("/")) {
    const index = path + "index.html";
    return GUIDE_FILES.has(index) ? index : null;
  }
  const page = path + ".html";
  if (GUIDE_FILES.has(page)) return page;
  const index = path + "/index.html";
  return GUIDE_FILES.has(index) ? index : null;
}

async function storedPage(path) {
  const page = guidePageOf(path);
  if (page) return caches.match(guideKey(page), { cacheName: GUIDE_CACHE });
  // Never fall back to the start page for guide URLs when the guide is not stored offline.
  if (path === "/guide" || path.startsWith("/guide/")) return undefined;
  // Nor for a file that is not stored offline, such as a banner, the brand kit or the shape catalogue opened in its own tab.
  if ((path.startsWith("/assets/") || path.startsWith("/downloads/")) && !PRECACHED.has(path)) return undefined;
  const html = (path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path) + ".html";
  const target = PRECACHED.has(path) ? path : PRECACHED.has(html) ? html : "/";
  return caches.match(target, { cacheName: CACHE });
}

async function fromNetworkOrStoredPage(request) {
  const url = new URL(request.url);
  const fresh = fetch(request).catch(() => null);
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NAVIGATION_TIMEOUT_MS);
  });
  try {
    const response = await Promise.race([fresh, timeout]);
    if (response && response.status < 500) return response;
  } finally {
    clearTimeout(timer);
  }
  const stored = await storedPage(url.pathname);
  return stored || (await fresh) || fetch(request);
}

// Files whose name changes with their content never go stale.
function isImmutable(path) {
  return path.startsWith("/_next/static/") || /^\\/occt\\/[^/]+\\//.test(path);
}

// Looked up in every kept copy, so a page of an older version finds its files.
async function storedFirst(request, path) {
  const stored = await caches.match(path, { cacheName: CACHE }) || await caches.match(path);
  return stored || fetch(request);
}

// A language chosen for the first time: fetched, and from then on on this computer.
async function languageFile(event, path) {
  const stored = await caches.match(path, { cacheName: CACHE }) || await caches.match(path);
  if (stored) return stored;
  const response = await fetch(event.request);
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil((async () => {
      if ((await caches.keys()).includes(CACHE) && (await isIntact(path, copy))) {
        await (await caches.open(CACHE)).put(path, copy);
      }
    })().catch(() => {}));
  }
  return response;
}

// Everything else keeps its name across versions; while online it comes fresh
// from the server, offline or after NAVIGATION_TIMEOUT_MS from the stored copy.
// liblouis/ belongs together, as manifold.js/manifold.wasm do (engineFile): it always waits for
// the server while online (timeoutMs 0), so a slow file is never paired with a stored one of
// another version. A request that timed out is not sent a second time.
async function networkFirst(request, path, timeoutMs = path.startsWith("/liblouis/") ? 0 : NAVIGATION_TIMEOUT_MS) {
  const fresh = fetch(request).catch(() => null);
  let timer;
  const timeout = !timeoutMs
    ? fresh
    : new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      });
  try {
    const response = await Promise.race([fresh, timeout]);
    if (response && response.ok) return response;
  } finally {
    clearTimeout(timer);
  }
  const stored = GUIDE_FILES.has(path) ? await caches.match(guideKey(path), { cacheName: GUIDE_CACHE }) : await caches.match(path, { cacheName: CACHE });
  return stored || (await fresh) || fetch(request);
}

// Which manifold.js a page or worker runs, by its client id: the script's content hash. Written down as well: the browser
// stops this service worker whenever it is idle, and one of a newer version starts with nothing known.
const engineScripts = new Map();
const ENGINE_SCRIPT = "/__layerling-engine/";

async function isOwnFile(path, response) {
  return Boolean(HASHES[path]) && (await hashOf(response)) === HASHES[path];
}

async function rememberEngineScript(clientId, response) {
  const hash = response.ok ? hashOf(response).catch(() => null) : Promise.resolve(null);
  engineScripts.delete(clientId);
  engineScripts.set(clientId, hash);
  if (engineScripts.size > 50) engineScripts.delete(engineScripts.keys().next().value);
  try {
    const meta = await caches.open(META_CACHE);
    // An older note about this page goes first: with the storage full, none is better than a wrong one.
    await meta.delete(ENGINE_SCRIPT + clientId);
    const known = await hash;
    if (known) await meta.put(ENGINE_SCRIPT + clientId, new Response(known));
    // Those of pages and workers that are gone are not needed any more.
    for (const request of await meta.keys()) {
      const path = new URL(request.url).pathname;
      if (!path.startsWith(ENGINE_SCRIPT)) continue;
      const client = path.slice(ENGINE_SCRIPT.length);
      if (!engineScripts.has(client) && !(await self.clients.get(client))) await meta.delete(request);
    }
  } catch {
    // Storage full or unavailable: known for as long as this service worker runs.
  }
}

// The first version on this computer: the pages it takes over have just come from the same server, with the same script,
// before there was a service worker to see it.
async function noteFirstPages(meta) {
  if (!HASHES["/manifold.js"]) return;
  try {
    for (const { id } of await self.clients.matchAll({ includeUncontrolled: true, type: "all" })) {
      if (!(await meta.match(ENGINE_SCRIPT + id))) await meta.put(ENGINE_SCRIPT + id, new Response(HASHES["/manifold.js"]));
    }
  } catch {
    // Not known, then: the .wasm comes from the server.
  }
}

async function engineScriptOf(clientId) {
  if (!clientId) return null;
  if (engineScripts.has(clientId)) return engineScripts.get(clientId);
  try {
    const written = await (await caches.open(META_CACHE)).match(ENGINE_SCRIPT + clientId);
    return written ? await written.text() : null;
  } catch {
    return null;
  }
}

// The boolean engine: manifold.js and manifold.wasm only work with each other. The script comes fresh, or from the store
// where the connection hangs. The .wasm is the one a kept version has stored beside the very script the page runs, else
// the server's or none: with a stored one of another version the engine would not start, or go wrong.
async function engineFile(event, path) {
  const { request, clientId } = event;
  if (path === "/manifold.js" && clientId) {
    const stored = await caches.match(path, { cacheName: CACHE });
    const response = await networkFirst(request, path, stored && (await isOwnFile(path, stored)) ? ENGINE_TIMEOUT_MS : 0);
    event.waitUntil(rememberEngineScript(clientId, response.clone()));
    return response;
  }
  const script = path === "/manifold.wasm" ? await engineScriptOf(clientId) : null;
  if (!script) return networkFirst(request, path, 0);
  let unverified = null;
  const others = (await caches.keys()).filter((name) => name.startsWith("layerling-") && name !== META_CACHE && name !== FONT_CACHE && name !== GUIDE_CACHE && name !== CACHE);
  for (const name of [CACHE, ...others]) {
    const beside = await caches.match("/manifold.js", { cacheName: name });
    const ofThisVersion = name === CACHE && script === HASHES["/manifold.js"];
    if (!ofThisVersion && !(beside && (await hashOf(beside)) === script)) continue;
    const stored = await caches.match(path, { cacheName: name });
    if (!stored) continue;
    // Stored as a server in between had changed it, or while a new version was being put on the server, when the two need
    // not belong together: keep looking in older versions, then ask the server, and fall back to this copy only offline.
    if (name === CACHE && !(ofThisVersion && (await isOwnFile(path, stored)))) {
      unverified = stored;
      continue;
    }
    return stored;
  }
  // No kept version has it: the server's, as long as that is still the one beside this script.
  const ask = () => fetch("/manifold.js", { cache: "no-cache" }).catch(() => null);
  const now = await ask();
  if (!now || !now.ok) return unverified ? networkFirst(request, path, 0) : fetch(request);
  const hash = await hashOf(now);
  if (hash === script) return unverified ? networkFirst(request, path, 0) : fetch(request);
  // A proxy or a virus scanner that writes something new into the script every time: then its hash says nothing.
  const again = await ask();
  return again && again.ok && (await hashOf(again)) !== hash ? fetch(request) : Response.error();
}

// The Japanese typeface: stored by the first fetch, and from then on served from here. The files
// of an older cut (another <hash> folder) are removed once a new one is stored.
function isJapaneseFont(path) {
  return /^\\/fonts\\/japanese\\/[^/]+\\/[^/]+$/.test(path);
}

async function fontFirst(request, path) {
  let cache = null;
  try {
    cache = await caches.open(FONT_CACHE);
    const stored = await cache.match(path);
    if (stored) return stored;
  } catch {
    cache = null;
  }
  const response = await fetch(request);
  if (response.ok && cache) {
    try {
      const folder = path.slice(0, path.lastIndexOf("/") + 1);
      for (const key of await cache.keys()) {
        const other = new URL(key.url).pathname;
        if (!other.startsWith(folder)) await cache.delete(key);
      }
      await cache.put(path, response.clone());
    } catch {
      // Storage full or unavailable: still deliver the fetched font without caching it.
    }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isNeverCached(url)) return;
  if (request.mode === "navigate") {
    event.respondWith(fromNetworkOrStoredPage(request));
    return;
  }
  // Stored files are looked up without their query: the Graphite stylesheet
  // carries ?v=<version> only to get past the browser's normal cache.
  if (isJapaneseFont(url.pathname)) {
    event.respondWith(fontFirst(request, url.pathname));
  } else if (LANGUAGE_FILES.has(url.pathname)) {
    event.respondWith(languageFile(event, url.pathname));
  } else if (isImmutable(url.pathname)) {
    event.respondWith(storedFirst(request, url.pathname));
  } else if (PRECACHED.has(url.pathname) && url.pathname.startsWith("/manifold.")) {
    event.respondWith(engineFile(event, url.pathname));
  } else if (PRECACHED.has(url.pathname) || GUIDE_FILES.has(url.pathname)) {
    event.respondWith(networkFirst(request, url.pathname));
  }
});
`;
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  }));
  return nested.flat();
}

async function main() {
  const files = (await listFiles(exportRoot)).map((path) => relative(exportRoot, path));
  const paths = precachePaths(files);
  // The version follows the content, so every deploy that changes a file
  // installs a fresh offline copy - and one that changes nothing keeps it.
  const hash = createHash("sha256");
  const hashes = {};
  for (const path of paths) {
    const file = path === "/" ? "index.html" : path.slice(1);
    const bytes = await readFile(join(exportRoot, file));
    hash.update(path);
    hash.update(bytes);
    hashes[path] = contentHash(bytes);
  }
  const version = hash.digest("hex").slice(0, 16);
  const catalogues = await readdir(join(repositoryRoot, "apps", "web", "src", "lib"));
  const codes = catalogues.flatMap((name) => /^messages\.([a-z-]+)\.ts$/.exec(name)?.[1] ?? []);
  await writeFile(join(exportRoot, "sw.js"), serviceWorkerSource(version, paths, hashes, languageFiles(paths, codes)));
  const packageJson = JSON.parse(await readFile(join(repositoryRoot, "package.json"), "utf8"));
  const whatsNew = JSON.parse(await readFile(join(repositoryRoot, "apps", "web", "src", "lib", "whatsNew.json"), "utf8"));
  await writeFile(join(exportRoot, "version.json"), versionFileSource(packageJson.version, version, whatsNew));
  console.log(`Service worker: ${paths.length} files for offline use, version ${version}`);
}

if (isMainScript(import.meta.url)) {
  await main();
}
