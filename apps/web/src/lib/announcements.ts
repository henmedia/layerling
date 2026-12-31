import { SOURCE_CODE_URL } from "@/lib/appUpdate";
import { LANGUAGES, type Language } from "@/lib/languages";
import { loadRepairing } from "@/lib/programFileRepair";

/**
 * Announcements on the start page: a notice from the author with a start and an
 * end, such as a break with slower answers. Each one carries its whole text in
 * the languages it was written in; a language it lacks reads English. One that names
 * `languages` shows only in those, as a card of its own beside the others.
 *
 * The list lives in announcements.json. A released copy has that file built in,
 * and also reads it live from the main branch on GitHub, so a new announcement or
 * a corrected text reaches everyone without a release. Outside its window an
 * announcement is not shown, so it goes away by itself.
 */

/** Where the list lives in the repository. */
const ANNOUNCEMENTS_FILE_PATH = "apps/web/src/lib/announcements.json";

/** The branch the live list is read from. */
const ANNOUNCEMENTS_BRANCH = "main";

/** The link target that stands for the support page (supportLink.ts decides where that is). */
export const SUPPORT_LINK_TARGET = "support";

export type LocalizedAnnouncementText = { en: string } & Partial<Record<Language, string>>;

export type Announcement = {
  /** Stays the same for one announcement: the browser remembers closed ones by it. */
  id: string;
  /** From when it shows, an ISO date with time and zone. */
  from: string;
  /** Until when it shows; this moment itself no longer belongs to it. */
  until: string;
  title: LocalizedAnnouncementText;
  /** Paragraphs split by a blank line, list points starting with "- ", links as [label](https://...) or [label](support). */
  text: LocalizedAnnouncementText;
  /** A picture above or beside the text, such as a video's preview image or a 3D scene. */
  image?: AnnouncementImage;
  /** False keeps the announcement visible, without close or hide controls: for its whole window, or until `dismissibleFrom`. */
  dismissible?: boolean;
  /**
   * With `dismissible: false`: from when it can be hidden after all, an ISO date with time and zone.
   * Copies older than this field keep it visible for its whole window.
   */
  dismissibleFrom?: string;
  /**
   * Shown only while the program speaks one of these, beside the others rather than instead of them. Its texts
   * are written without English: copies older than this field then leave the entry out altogether.
   */
  languages?: Language[];
};

/**
 * A picture of an announcement. It lives on the site itself under
 * /assets/announcements/, so the start page loads nothing from other sites;
 * a click on it opens `href` when one is given.
 */
export type AnnouncementImage = {
  src: string;
  /** Where a click on the picture leads, a web address or a file in /assets/announcements/. */
  href?: string;
  /** What the picture shows, for screen readers; without it the title. */
  alt?: LocalizedAnnouncementText;
  /** Caption (with optional links) shown directly under the picture. */
  caption?: LocalizedAnnouncementText;
  /** Place the picture beside the text on wide screens instead of above it. */
  layout?: "side";
  /** Render without a box shadow or rounded frame (e.g. for transparent cutouts). */
  frameless?: boolean;
  width: number;
  height: number;
};

/** Only pictures of the site's own announcement folder are shown. */
const ANNOUNCEMENT_IMAGE_PATH = /^\/assets\/announcements\/[\w.-]+\.(?:webp|png|jpe?g|svg)$/i;
/** Downloadable files placed in the site's own announcement folder (e.g. .lyl models). */
const ANNOUNCEMENT_ASSET_PATH = /^\/assets\/announcements\/[\w.-]+$/i;

function isAllowedAnnouncementLink(href: string): boolean {
  return !href.includes("..") && (/^https:\/\/[^\s]+$/i.test(href) || ANNOUNCEMENT_ASSET_PATH.test(href));
}

function imageOf(value: unknown, required: Language = "en"): AnnouncementImage | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const src = typeof record.src === "string" ? record.src.trim() : "";
  if (!ANNOUNCEMENT_IMAGE_PATH.test(src) || src.includes("..")) return undefined;
  const width = typeof record.width === "number" && record.width > 0 ? record.width : 16;
  const height = typeof record.height === "number" && record.height > 0 ? record.height : 9;
  const image: AnnouncementImage = { src, width, height };
  if (typeof record.href === "string" && isAllowedAnnouncementLink(record.href.trim())) image.href = record.href.trim();
  const alt = localizedTextOf(record.alt, required);
  if (alt) image.alt = alt;
  const caption = localizedTextOf(record.caption, required);
  if (caption) image.caption = caption;
  if (record.layout === "side") image.layout = "side";
  if (record.frameless === true) image.frameless = true;
  return image;
}

export type AnnouncementInline =
  | { kind: "text"; text: string }
  | { kind: "link"; label: string; href: string };

/** `required` is English, or the first language of an entry bound to some; it then also stands in as the fallback. */
function localizedTextOf(value: unknown, required: Language = "en"): LocalizedAnnouncementText | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const fallback = record[required];
  if (typeof fallback !== "string" || !fallback.trim()) return null;
  const text: LocalizedAnnouncementText = { en: fallback };
  for (const language of LANGUAGES) {
    const translated = record[language];
    if (typeof translated === "string" && translated.trim()) text[language] = translated;
  }
  return text;
}

/** The announcements in a file, leaving out any that are not complete: an id, a valid window, a title and a text in English (or in the language it is bound to). */
export function parseAnnouncements(data: unknown): Announcement[] {
  const list = data && typeof data === "object" && Array.isArray((data as { announcements?: unknown }).announcements)
    ? (data as { announcements: unknown[] }).announcements
    : [];
  const announcements: Announcement[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const from = typeof record.from === "string" ? record.from : "";
    const until = typeof record.until === "string" ? record.until : "";
    const languages = Array.isArray(record.languages) ? LANGUAGES.filter((language) => (record.languages as unknown[]).includes(language)) : [];
    // Bound to languages this copy does not have: not for anyone here.
    if (record.languages !== undefined && languages.length === 0) continue;
    const required = languages[0] ?? "en";
    const title = localizedTextOf(record.title, required);
    const text = localizedTextOf(record.text, required);
    if (!id || !title || !text) continue;
    const start = Date.parse(from);
    const end = Date.parse(until);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const image = imageOf(record.image, required);
    const announcement: Announcement = image ? { id, from, until, title, text, image } : { id, from, until, title, text };
    if (record.dismissible === false) {
      announcement.dismissible = false;
      if (typeof record.dismissibleFrom === "string" && Number.isFinite(Date.parse(record.dismissibleFrom))) {
        announcement.dismissibleFrom = record.dismissibleFrom;
      }
    }
    if (languages.length > 0) announcement.languages = languages;
    announcements.push(announcement);
  }
  return announcements;
}

/** The announcements whose window holds `now`, the one that started last first. */
export function activeAnnouncements(announcements: readonly Announcement[], now: number): Announcement[] {
  return announcements
    .filter((announcement) => Date.parse(announcement.from) <= now && now < Date.parse(announcement.until))
    .sort((a, b) => Date.parse(b.from) - Date.parse(a.from));
}

/** Whether the reader can hide the announcement at `now`: always, unless it says otherwise, or from its own date on. */
export function isDismissibleAt(announcement: Announcement, now: number): boolean {
  if (announcement.dismissible !== false) return true;
  return announcement.dismissibleFrom !== undefined && Date.parse(announcement.dismissibleFrom) <= now;
}

/**
 * The list built into this copy. A file of its own, asked for when it is needed: with every text in every language it was
 * a good part of what the start page loads first (gp33-23). It is there offline too, like every part of the program.
 */
export async function bundledAnnouncementList(): Promise<Announcement[]> {
  return parseAnnouncements((await loadRepairing(() => import("@/lib/announcements.json"), { dataOnly: true })).default);
}

/**
 * The address of the live list on GitHub, on the main branch. Null for a copy
 * whose source address is not on GitHub: a fork elsewhere has only its own built-in list.
 */
export function announcementsFileUrl(sourceCodeUrl: string = SOURCE_CODE_URL): string | null {
  try {
    const parsed = new URL(sourceCodeUrl);
    if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") return null;
    const parts = parsed.pathname.replace(/^\/+/, "").replace(/\/+$/, "").split("/");
    if (parts.length < 2 || !/^[\w.-]+$/.test(parts[0]) || !/^[\w.-]+$/.test(parts[1])) return null;
    return `https://raw.githubusercontent.com/${parts[0]}/${parts[1].replace(/\.git$/, "")}/${ANNOUNCEMENTS_BRANCH}/${ANNOUNCEMENTS_FILE_PATH}`;
  } catch {
    return null;
  }
}

/**
 * The live list from GitHub, or null when it cannot be had: no network, a copy
 * not on GitHub, a file that does not read. The caller then keeps the built-in list.
 */
export async function fetchAnnouncements(
  options: { fetchFn?: typeof fetch; sourceCodeUrl?: string; timeoutMs?: number } = {},
): Promise<Announcement[] | null> {
  const url = announcementsFileUrl(options.sourceCodeUrl);
  if (!url) return null;
  const fetcher = options.fetchFn ?? fetch;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), options.timeoutMs ?? 6000) : null;
  try {
    const response = await fetcher(url, { signal: controller?.signal, cache: "no-cache" });
    if (!response.ok) return null;
    return parseAnnouncements(await response.json());
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * A paragraph or list point split into plain text and links. Only web addresses
 * and the support page become links; anything else in brackets stays as written.
 */
export function announcementInlines(text: string): AnnouncementInline[] {
  const parts: AnnouncementInline[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const [whole, label, href] = match;
    if (href !== SUPPORT_LINK_TARGET && !isAllowedAnnouncementLink(href)) continue;
    if (match.index > last) parts.push({ kind: "text", text: text.slice(last, match.index) });
    parts.push({ kind: "link", label, href });
    last = match.index + whole.length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

/**
 * The moment to measure the windows against: now, or the one named in the
 * address as ?announcementAt=2026-11-13 (with an optional time), to look at an
 * announcement before it starts.
 */
export function announcementClock(search: string, now: number): number {
  try {
    const value = new URLSearchParams(search).get("announcementAt");
    if (!value) return now;
    const parsed = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
    return Number.isFinite(parsed) ? parsed : now;
  } catch {
    return now;
  }
}
