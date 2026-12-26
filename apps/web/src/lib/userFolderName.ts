import { createHash } from "crypto";

/**
 * Maps a signed-in identity from `LAYERLING_USER_HEADER` to a folder name under `.users/`, and normalises identities
 * for `LAYERLING_TEACHERS`. `apps/web/public/store.php` implements the exact same rules (`decode_header_identity`,
 * `canonical_user_identity`, `user_folder_name`, `legacy_user_folder_name`) without optional PHP extensions so both
 * servers always pick identical folders.
 */

/** Matches `STORE_FOLDER_NAME_LIMIT` (`storeFolderName.ts`) and `folder_name_ok` (`store.php`), so teachers can open every student folder. */
export const USER_FOLDER_MAX_LENGTH = 80;
export const USER_FOLDER_HASH_LENGTH = 16;
export const USER_FOLDER_HASH_SEPARATOR = "~";
const USER_FOLDER_READABLE_MAX = USER_FOLDER_MAX_LENGTH - USER_FOLDER_HASH_SEPARATOR.length - USER_FOLDER_HASH_LENGTH;

/** Windows device names, bare or before a dot (`CON`, `CON.txt`, `COM1`, `LPT9`, ...). */
const WINDOWS_DEVICE_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const WINDOWS_DEVICE_PREFIX_DOT = /^((?:con|prn|aux|nul|com[1-9]|lpt[1-9]))\./i;

const PLAIN_USER_FOLDER = /^[a-z0-9](?:[a-z0-9_.-]*[a-z0-9])?$/;
const EMAIL_LOCAL_PLAIN = /^[a-z0-9][a-z0-9_.-]*$/;
const EMAIL_DOMAIN_PLAIN = /^[a-z0-9_.-]*[a-z0-9]$/;

const strictUtf8Decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/**
 * Decodes an HTTP header value into a Unicode string.
 *
 * Node's HTTP parser and the Fetch `Headers` API expose each wire byte (`0x00..0xFF`) as a Latin-1 code unit.
 * Proxies send non-ASCII usernames either as UTF-8 bytes or as ISO-8859-1 (Latin-1) bytes: valid UTF-8 byte
 * sequences decode as UTF-8, and anything else stays ISO-8859-1. Values that already contain code points above
 * `U+00FF` (e.g. environment variables or direct Unicode calls) are returned unchanged.
 */
export function decodeHeaderIdentity(raw: string): string {
  for (let index = 0; index < raw.length; index += 1) {
    if (raw.charCodeAt(index) > 0xff) return raw;
  }
  const bytes = Buffer.from(raw, "latin1");
  try {
    return strictUtf8Decoder.decode(bytes);
  } catch {
    return raw;
  }
}

/**
 * Folds ASCII `A-Z` and Latin-1 uppercase (`À-Ö`, `Ø-Þ`) to lowercase.
 *
 * Explicit instead of `.toLowerCase()` so Node and PHP (even without `mbstring`) produce identical canonical
 * identities and hashes. Unicode normal forms (NFC vs NFD) are kept as sent for the same reason: PHP does not
 * guarantee `intl`/`Normalizer`, and today's servers already kept NFC and NFD separate.
 */
function foldIdentityCase(value: string): string {
  return value.replace(/[A-Z\u00c0-\u00d6\u00d8-\u00de]/g, (letter) => String.fromCharCode(letter.charCodeAt(0) + 0x20));
}

/**
 * The canonical full identity used for comparing `LAYERLING_TEACHERS` and computing the folder checksum.
 * Returns `null` when the value is empty or whitespace only.
 */
export function canonicalUserIdentity(identity: string): string | null {
  const trimmed = identity.trim();
  if (trimmed === "") return null;
  return foldIdentityCase(trimmed);
}

/**
 * The folder name under `.users/` for a decoded Unicode identity, or `null` when empty/whitespace only.
 *
 * - Plain names (`a-z`, `0-9`, `_.-`, no leading/trailing `._-`, no `_at_`, at most 80 chars, not a Windows device
 *   name) keep their exact folder name.
 * - Plain single-`@` emails whose `_at_` form has `_at_` once, fits within 80 chars, and is not a Windows device name
 *   keep their existing `<local>_at_<domain>` folder name.
 * - Every other non-empty identity gets `<readable>~<16-hex-sha256>` (or `user~<hash>` when no ASCII part remains),
 *   capped at 80 chars, never empty, safe on Windows, and disjoint from every unhashed name because `~` never appears
 *   in an unhashed folder name.
 */
export function userFolderName(identity: string): string | null {
  const canonical = canonicalUserIdentity(identity);
  if (canonical === null) return null;

  if (
    canonical.length <= USER_FOLDER_MAX_LENGTH
    && PLAIN_USER_FOLDER.test(canonical)
    && !canonical.includes("_at_")
    && !WINDOWS_DEVICE_NAME.test(canonical)
  ) {
    return canonical;
  }

  const atIndex = canonical.indexOf("@");
  if (atIndex > 0 && atIndex < canonical.length - 1 && canonical.indexOf("@", atIndex + 1) === -1) {
    const local = canonical.slice(0, atIndex);
    const domain = canonical.slice(atIndex + 1);
    if (EMAIL_LOCAL_PLAIN.test(local) && EMAIL_DOMAIN_PLAIN.test(domain)) {
      const expanded = `${local}_at_${domain}`;
      if (
        expanded.length <= USER_FOLDER_MAX_LENGTH
        && expanded.indexOf("_at_") === expanded.lastIndexOf("_at_")
        && !WINDOWS_DEVICE_NAME.test(expanded)
      ) {
        return expanded;
      }
    }
  }

  const hash = createHash("sha256").update(canonical, "utf8").digest("hex").slice(0, USER_FOLDER_HASH_LENGTH);
  let readable = canonical.replace(/@/g, "_at_").replace(/[^a-z0-9_.-]/gu, "_").replace(/^[._-]+|[._-]+$/g, "");
  if (readable.length > USER_FOLDER_READABLE_MAX) {
    readable = readable.slice(0, USER_FOLDER_READABLE_MAX).replace(/[._-]+$/g, "");
  }
  readable = readable.replace(WINDOWS_DEVICE_PREFIX_DOT, "$1_");
  if (readable === "") readable = "user";
  return `${readable}${USER_FOLDER_HASH_SEPARATOR}${hash}`;
}

/**
 * The folder name the earlier short-name rule produced for the raw HTTP header value, or `null` when it gave none.
 * Used only to log an admin hint when an earlier folder exists beside a newly created user folder.
 */
export function legacyUserFolderName(rawIdentity: string): string | null {
  const trimmed = rawIdentity.trim();
  if (trimmed === "") return null;
  let safe = trimmed.toLowerCase().replace(/@/g, "_at_");
  safe = safe.replace(/[^a-z0-9_.-]/g, "_");
  safe = safe.replace(/^[._-]+|[._-]+$/g, "");
  return safe !== "" ? safe : null;
}
