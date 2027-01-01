<?php
/**
 * Shared project storage for installations that are served as plain files.
 *
 * The static export cannot write anything by itself - a web server handing out
 * files has nowhere to put them. This script is the small server-side piece
 * that gives those installations the same shared folder the Node build offers
 * through /api/shared-projects, and it answers with exactly the same JSON, so
 * the interface does not need to know which of the two it is talking to.
 *
 * It stays switched off until somebody creates a directory named "store" next
 * to this file, or the one LAYERLING_SHARED_PROJECTS_DIR names. That is deliberate: the folder has no login, so whoever can
 * reach the page can read, write and delete what is in it. Creating the folder
 * by hand is the decision to allow that.
 */

declare(strict_types=1);

const STORE_DIRECTORY     = 'store';
const THUMBNAILS_DIRECTORY = '.thumbnails';
/** A description is 2000 characters at most; a file beyond this is not one the app wrote. */
const MAX_DESCRIPTION_BYTES = 16 * 1024;

/** Grenzen der Suche: so viele Treffer, so tief, so viele Ordner. */
const SEARCH_RESULT_LIMIT = 200;
const SEARCH_DEPTH_LIMIT = 12;
const SEARCH_FOLDER_LIMIT = 2000;
const MAX_PROJECT_BYTES   = 512 * 1024 * 1024;  // mirrors LYL_LIMITS.archiveBytes
/** The files an export may be called on the server (#779), as in route.ts. */
const EXPORT_FILE_EXTENSIONS = ['stl', '3mf', 'obj', 'step', 'stp', 'svg', 'dxf', 'png', 'pdf'];
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
/** A project.json up to this size is decoded to read the design's name from it, see packaged_project_name. */
const MAX_NAMED_MANIFEST_BYTES = 4 * 1024 * 1024;
const MAX_SVG_EXPORT_BYTES = 32 * 1024 * 1024; // an SVG is checked in memory, see handle_save_export
const LYL_MEDIA_TYPE      = 'application/vnd.layerling.project+zip';
/** A folder name may not look like a path, a hidden file, or carry control codes. */
const FOLDER_NAME_UNSAFE = "<>:\"|?*/\\";

/**
 * Apache serves nothing from the folder at all. The app never fetches a file there by its address -
 * projects, pictures and exports all go through this script - and a slicer that shares the folder
 * reads it on disk. An export is written as it comes (#779), so an SVG with a script in it, opened
 * from the folder, would run on the app's own address and reach every visitor's designs in their
 * browser (GHSA-wj5x-5r5v-89r3). Nothing in here may execute either. `php_flag` is deliberately
 * absent - it throws a 500 on servers running PHP as FPM rather than as a module, which would break
 * the whole directory. An existing store gets this guard on its next request (ensure_store_guard).
 */
const STORE_HTACCESS = <<<'HTACCESS'
# Written by store.php. Projects live here; nothing in here is served or may execute.
Options -ExecCGI -Indexes
RemoveHandler .php .phtml .php3 .php4 .php5 .php7 .php8 .phar
RemoveType .php .phtml .phar
<IfModule mod_authz_core.c>
  Require all denied
</IfModule>
<IfModule !mod_authz_core.c>
  Order allow,deny
  Deny from all
</IfModule>
HTACCESS;

// ---------------------------------------------------------------- utilities

/**
 * Paths to remove when the request ends - lock files and half-written uploads.
 *
 * `finally` is no help here: send_json() and fail() end the script with exit,
 * and PHP skips finally blocks on exit. A left-over lock would make the next
 * save of the same project fail with "somebody else is writing" until it went
 * stale. A shutdown function runs in both cases, so the cleanup lives here.
 */
$GLOBALS['store_cleanup'] = [];

function cleanup_later(string $path): void
{
    $GLOBALS['store_cleanup'][] = $path;
}

function cleanup_now(string $path): void
{
    $GLOBALS['store_cleanup'] = array_values(array_filter(
        $GLOBALS['store_cleanup'],
        static fn(string $entry): bool => $entry !== $path,
    ));
}

/** The locks this request holds: lock path => the token written into the file, which says whose it is. */
$GLOBALS['store_locks'] = [];

register_shutdown_function(static function (): void {
    foreach ($GLOBALS['store_cleanup'] ?? [] as $path) {
        @unlink($path);
    }
    foreach (array_keys($GLOBALS['store_locks'] ?? []) as $lockPath) {
        release_lock($lockPath);
    }
});

/**
 * Lets a lock go. One that was taken over as stale meanwhile is somebody else's and stays: that is known only once
 * another token has been read. Windows can refuse to read or to remove a file for a moment, and a lock left behind for
 * that kept its design from being saved for a minute, so it is tried again.
 */
function release_lock(string $lockPath): void
{
    $token = $GLOBALS['store_locks'][$lockPath];
    unset($GLOBALS['store_locks'][$lockPath]);
    for ($attempt = 1; $attempt <= 25; $attempt++) {
        clearstatcache(true, $lockPath);
        $owner = @file_get_contents($lockPath);
        if ($owner === false ? !path_exists($lockPath) : ($owner !== $token || @unlink($lockPath))) {
            return;
        }
        usleep(20000);
    }
}

function send_json(array $payload, int $status = 200, array $headers = []): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    foreach ($headers as $name => $value) {
        header($name . ': ' . $value);
    }
    // A file name that is not UTF-8 (put there by another program) would make json_encode answer nothing at
    // all, and every list would come back empty: its broken bytes are shown as replacement characters instead.
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fail(string $message, int $status, array $extra = []): void
{
    send_json(array_merge(['error' => $message], $extra), $status);
}

/**
 * Normalises a single bare http(s) origin ("https://class.example.org") as a browser writes it: lower case,
 * canonical IPv6, and without a default port. Returns null for credentials, paths, queries, fragments, invalid
 * hostnames, or out-of-range ports.
 */
function normalize_origin(string $value, bool $allowTrailingSlash = false): ?string
{
    $written = trim($value);
    if ($allowTrailingSlash) {
        $written = (string) preg_replace('~/$~', '', $written);
    }
    if (!preg_match('~^(https?)://(\[[0-9a-f:.]+\]|[^/?#@\s:\\\\[\]]+)(?::(\d+))?$~iD', $written, $parts)) {
        return null;
    }
    $scheme = strtolower($parts[1]);
    $host = strtolower($parts[2]);
    if ($host[0] === '[') {
        $ipv6 = substr($host, 1, -1);
        if (filter_var($ipv6, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) === false) {
            return null;
        }
        $packed = @inet_pton($ipv6);
        if (!is_string($packed) || strlen($packed) !== 16) {
            return null;
        }
        $hi = (ord($packed[12]) << 8) | ord($packed[13]);
        $lo = (ord($packed[14]) << 8) | ord($packed[15]);
        if (substr($packed, 0, 12) === "\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xff\xff") {
            // WHATWG URL serialises IPv4-mapped IPv6 in hex, matching browsers and Node's new URL().origin.
            $canonical = sprintf('::ffff:%x:%x', $hi, $lo);
        } elseif (substr($packed, 0, 12) === "\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00" && ($hi !== 0 || $lo > 1)) {
            $canonical = $hi === 0 ? sprintf('::%x', $lo) : sprintf('::%x:%x', $hi, $lo);
        } else {
            $canonical = @inet_ntop($packed);
            if (!is_string($canonical)) {
                return null;
            }
        }
        $host = '[' . strtolower($canonical) . ']';
    } else {
        if (preg_match('/[\x00-\x20#%\/:<>?@\[\\\\\]^|\x7f]/', $host) === 1) {
            return null;
        }
        $trimmedDot = substr($host, -1) === '.' ? substr($host, 0, -1) : $host;
        if ($trimmedDot !== '' && preg_match('/^[0-9.]+$/', $trimmedDot) === 1) {
            if (filter_var($trimmedDot, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
                return null;
            }
            $host = $trimmedDot;
        }
    }
    $port = '';
    if (isset($parts[3]) && $parts[3] !== '') {
        $trimmedPort = ltrim($parts[3], '0');
        if (strlen($trimmedPort) > 5) {
            return null;
        }
        $portNumber = $trimmedPort === '' ? 0 : (int) $trimmedPort;
        if ($portNumber > 65535) {
            return null;
        }
        // As a browser writes the origin: lower case, without the default port.
        if (!(($scheme === 'https' && $portNumber === 443) || ($scheme === 'http' && $portNumber === 80))) {
            $port = ':' . $portNumber;
        }
    }
    return $scheme . '://' . $host . $port;
}

/**
 * LAYERLING_EMBED_HOST_ORIGINS: the full origins ("https://class.example.org"), separated by commas, of pages that
 * may frame this copy and use the embedding messages `open` and `saved`. Anything that is not an http(s) origin is
 * left out, as in lib/embedHost.ts.
 */
function embed_host_origins(): array
{
    $listed = getenv('LAYERLING_EMBED_HOST_ORIGINS');
    if (!is_string($listed) || trim($listed) === '') {
        $listed = $_ENV['LAYERLING_EMBED_HOST_ORIGINS'] ?? $_SERVER['LAYERLING_EMBED_HOST_ORIGINS'] ?? '';
    }
    if (!is_string($listed)) {
        return [];
    }
    $origins = [];
    foreach (explode(',', $listed) as $entry) {
        $origin = normalize_origin($entry, true);
        if ($origin !== null) {
            $origins[$origin] = true;
        }
    }
    return array_keys($origins);
}

/** Maximum folder length matching folder_name_ok(), so teachers can open every student folder. */
const USER_FOLDER_MAX_LENGTH = 80;
const USER_FOLDER_HASH_LENGTH = 16;
const USER_FOLDER_HASH_SEPARATOR = '~';
const USER_FOLDER_READABLE_MAX = USER_FOLDER_MAX_LENGTH - 1 - USER_FOLDER_HASH_LENGTH;

/**
 * Decodes raw HTTP header or environment bytes into UTF-8. Valid UTF-8 stays as it is; invalid byte sequences
 * (such as ISO-8859-1 / Latin-1 headers from older proxies) are converted from ISO-8859-1 to UTF-8. Mirrors
 * decodeHeaderIdentity() in apps/web/src/lib/userFolderName.ts without optional PHP extensions.
 */
function decode_header_identity(string $raw): string
{
    if (preg_match('//u', $raw) === 1) {
        return $raw;
    }
    $utf8 = '';
    for ($index = 0, $length = strlen($raw); $index < $length; $index++) {
        $byte = ord($raw[$index]);
        if ($byte < 0x80) {
            $utf8 .= $raw[$index];
        } else {
            $utf8 .= chr(0xC0 | ($byte >> 6)) . chr(0x80 | ($byte & 0x3F));
        }
    }
    return $utf8;
}

/**
 * Folds ASCII A-Z and Latin-1 uppercase (U+00C0..U+00D6, U+00D8..U+00DE) to lowercase without mbstring so Node and
 * PHP always produce identical canonical identities and checksums. Unicode normal forms stay as sent.
 */
function fold_identity_case(string $value): string
{
    static $map = null;
    if ($map === null) {
        $map = [];
        for ($byte = 0x41; $byte <= 0x5A; $byte++) {
            $map[chr($byte)] = chr($byte + 0x20);
        }
        for ($byte = 0x80; $byte <= 0x9E; $byte++) {
            if ($byte === 0x97) {
                continue; // U+00D7 multiplication sign
            }
            $map["\xC3" . chr($byte)] = "\xC3" . chr($byte + 0x20);
        }
    }
    return strtr($value, $map);
}

/** Canonical full identity for LAYERLING_TEACHERS and user folder checksums, or null when empty/whitespace only. */
function canonical_user_identity(string $identity): ?string
{
    $decoded = decode_header_identity($identity);
    $trimmed = js_trim($decoded);
    if ($trimmed === '') {
        return null;
    }
    return fold_identity_case($trimmed);
}

/**
 * The folder name the earlier short-name rule produced for the raw HTTP header bytes, or null when it gave none.
 * Used only to log an admin hint when an earlier folder exists beside a newly created user folder.
 */
function legacy_user_folder_name(string $rawIdentity): ?string
{
    $trimmed = trim($rawIdentity);
    if ($trimmed === '') {
        return null;
    }
    $safe = str_replace('@', '_at_', strtolower($trimmed));
    $safe = (string) preg_replace('/[^a-z0-9_.-]/', '_', $safe);
    $safe = trim($safe, '._-');
    return $safe !== '' ? $safe : null;
}

/**
 * Detects the authenticated user when configured with LAYERLING_USER_HEADER.
 * If the setting is unset or empty, header-based user isolation is disabled.
 *
 * Returns ['canonical' => ..., 'folder' => ..., 'legacyFolder' => ...] if authenticated, or null otherwise.
 */
function authenticated_user_info(): ?array
{
    $userHeader = getenv('LAYERLING_USER_HEADER');
    if (!is_string($userHeader) || trim($userHeader) === '') {
        $userHeader = $_ENV['LAYERLING_USER_HEADER'] ?? $_SERVER['LAYERLING_USER_HEADER'] ?? null;
    }
    if (!is_string($userHeader) || trim($userHeader) === '') {
        return null;
    }

    $headerName = trim($userHeader);
    $identity = null;

    $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $headerName));
    if (strtoupper(str_replace('-', '_', $headerName)) === 'REMOTE_USER') {
        // REMOTE_USER is what the web server's own login (Basic Auth and the like)
        // set. A client can also send a "Remote-User" request header, which lands
        // in HTTP_REMOTE_USER: when the server set a user, that one wins, so a
        // signed-in user cannot pick someone else's folder. Only without a server
        // login (a proxy in front passes the header) is the header read below.
        foreach (['REMOTE_USER', 'REDIRECT_REMOTE_USER'] as $key) {
            if (isset($_SERVER[$key]) && is_string($_SERVER[$key]) && canonical_user_identity($_SERVER[$key]) !== null) {
                $identity = $_SERVER[$key];
                break;
            }
        }
    }
    if ($identity === null && isset($_SERVER[$serverKey]) && is_string($_SERVER[$serverKey])) {
        $identity = $_SERVER[$serverKey];
    } elseif ($identity === null && isset($_SERVER[$headerName]) && is_string($_SERVER[$headerName])) {
        $identity = $_SERVER[$headerName];
    } elseif ($identity === null) {
        $upper = strtoupper(str_replace('-', '_', $headerName));
        if (isset($_SERVER[$upper]) && is_string($_SERVER[$upper])) {
            $identity = $_SERVER[$upper];
        } elseif (function_exists('getallheaders')) {
            $all = getallheaders();
            if (is_array($all)) {
                foreach ($all as $k => $v) {
                    if (strcasecmp((string) $k, $headerName) === 0 && is_string($v)) {
                        $identity = $v;
                        break;
                    }
                }
            }
        }
    }

    if (!is_string($identity)) {
        return null;
    }
    $canonical = canonical_user_identity($identity);
    if ($canonical === null) {
        return null;
    }
    $folder = user_folder_name($identity);
    if ($folder === null) {
        return null;
    }

    return [
        'canonical'    => $canonical,
        'folder'       => $folder,
        'legacyFolder' => legacy_user_folder_name($identity),
    ];
}

/**
 * Returns the authenticated user's folder name if configured and signed in, or null if disabled / unauthenticated.
 */
function authenticated_user_folder(): ?string
{
    $user = authenticated_user_info();
    return $user === null ? null : $user['folder'];
}

/**
 * The folder a signed-in name gets, or null for an empty one. Identical to userFolderName() in the Node route:
 * lossless plain names and plain single-@ emails keep their existing folder; every other name gets its readable
 * prefix plus `~` and a 16-hex SHA-256 checksum of the full canonical name, never empty and at most 80 characters.
 */
function user_folder_name(string $identity): ?string
{
    $canonical = canonical_user_identity($identity);
    if ($canonical === null) {
        return null;
    }

    $devicePattern = '/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iD';
    if (
        strlen($canonical) <= USER_FOLDER_MAX_LENGTH
        && preg_match('/^[a-z0-9](?:[a-z0-9_.-]*[a-z0-9])?$/D', $canonical) === 1
        && strpos($canonical, '_at_') === false
        && preg_match($devicePattern, $canonical) !== 1
    ) {
        return $canonical;
    }

    $atPos = strpos($canonical, '@');
    if ($atPos !== false && $atPos > 0 && $atPos < strlen($canonical) - 1 && strpos($canonical, '@', $atPos + 1) === false) {
        $local = substr($canonical, 0, $atPos);
        $domain = substr($canonical, $atPos + 1);
        if (
            preg_match('/^[a-z0-9][a-z0-9_.-]*$/D', $local) === 1
            && preg_match('/^[a-z0-9_.-]*[a-z0-9]$/D', $domain) === 1
        ) {
            $expanded = $local . '_at_' . $domain;
            if (
                strlen($expanded) <= USER_FOLDER_MAX_LENGTH
                && strpos($expanded, '_at_') === strrpos($expanded, '_at_')
                && preg_match($devicePattern, $expanded) !== 1
            ) {
                return $expanded;
            }
        }
    }

    $hash = substr(hash('sha256', $canonical), 0, USER_FOLDER_HASH_LENGTH);
    $readable = str_replace('@', '_at_', $canonical);
    $readable = (string) preg_replace('/[^a-z0-9_.-]/u', '_', $readable);
    $readable = trim($readable, '._-');
    if (strlen($readable) > USER_FOLDER_READABLE_MAX) {
        $readable = rtrim(substr($readable, 0, USER_FOLDER_READABLE_MAX), '._-');
    }
    $readable = (string) preg_replace('/^((?:con|prn|aux|nul|com[1-9]|lpt[1-9]))\./i', '$1_', $readable);
    if ($readable === '') {
        $readable = 'user';
    }
    return $readable . USER_FOLDER_HASH_SEPARATOR . $hash;
}

/** Where each signed-in user's own folder lies; to a teacher it is the read-only folder of the students. */
const STUDENTS_FOLDER = '.users';

/**
 * Whether the signed-in user is named in LAYERLING_TEACHERS (Discussion #2536), separated by commas. Compared by
 * full canonical identity from authenticated_user_info() so REMOTE_USER still wins over HTTP_REMOTE_USER and
 * shortened folder names can never collide.
 */
function is_teacher(): bool
{
    $me = authenticated_user_info();
    if ($me === null) {
        return false;
    }
    $teachers = getenv('LAYERLING_TEACHERS');
    if (!is_string($teachers) || trim($teachers) === '') {
        $teachers = $_ENV['LAYERLING_TEACHERS'] ?? $_SERVER['LAYERLING_TEACHERS'] ?? '';
    }
    if (!is_string($teachers)) {
        return false;
    }
    foreach (explode(',', $teachers) as $name) {
        if (canonical_user_identity($name) === $me['canonical']) {
            return true;
        }
    }
    return false;
}

/** The rest of a path that goes into the students' folder (".users/anna" gives "anna"), or null when it does not. */
function students_path_rest(string $requested): ?string
{
    $segments = explode('/', trim(js_trim(str_replace(chr(92), '/', $requested)), '/'));
    if (js_trim($segments[0]) !== STUDENTS_FOLDER) {
        return null;
    }
    return implode('/', array_slice($segments, 1));
}

/** The folder LAYERLING_SHARED_PROJECTS_DIR names, the setting the Node route reads too, or null without one. */
function configured_store_path(): ?string
{
    $configured = getenv('LAYERLING_SHARED_PROJECTS_DIR');
    if (!is_string($configured) || trim($configured) === '') {
        $configured = $_ENV['LAYERLING_SHARED_PROJECTS_DIR'] ?? $_SERVER['LAYERLING_SHARED_PROJECTS_DIR'] ?? null;
    }
    if (!is_string($configured) || trim($configured) === '') {
        return null;
    }
    $trimmed = rtrim(trim($configured), '/\\');
    return $trimmed === '' ? DIRECTORY_SEPARATOR : $trimmed;
}

/**
 * Where the store lives (#1050): the configured folder, which may lie outside the web root so no
 * address reaches it at all, or else "store" next to this file. Either way it has to exist.
 */
function store_base_path(): string
{
    return configured_store_path() ?? __DIR__ . DIRECTORY_SEPARATOR . STORE_DIRECTORY;
}

/** The store, or null while nobody has created it. */
function store_root(): ?string
{
    $base = store_base_path();
    if (!is_dir($base)) {
        return null;
    }

    $user = authenticated_user_info();

    // 1. Authenticated: Scope to the user's isolated subfolder inside .users/
    if ($user !== null) {
        $usersBase = $base . DIRECTORY_SEPARATOR . '.users';
        $userRoot = $usersBase . DIRECTORY_SEPARATOR . $user['folder'];
        $created = false;
        if (!is_dir($userRoot)) {
            if (!is_dir($usersBase)) {
                @mkdir($usersBase, 0775, true);
            }
            $created = @mkdir($userRoot, 0775, false);
            if (!$created) {
                clearstatcache(true, $userRoot);
                if (!is_dir($userRoot)) {
                    return null;
                }
            }
        }
        if ($created && $user['legacyFolder'] !== null && $user['legacyFolder'] !== $user['folder']) {
            $legacyPath = $usersBase . DIRECTORY_SEPARATOR . $user['legacyFolder'];
            if (is_own_folder($legacyPath)) {
                error_log(
                    'shared-projects: created user folder .users/' . $user['folder']
                    . '; an earlier folder .users/' . $user['legacyFolder']
                    . ' exists. Nothing was moved automatically - if it belongs to this user, rename or merge it manually.'
                );
            }
        }
        clearstatcache(true, $userRoot);
        $resolved = realpath($userRoot);
        return $resolved === false ? null : $resolved;
    }

    // 2. Unauthenticated: Preserve default behavior (shared /store/ directory)
    $resolved = realpath($base);
    return $resolved === false ? null : $resolved;
}

/** Keeps the guard file current without ever touching the projects. */
function ensure_store_guard(string $root): void
{
    $base = store_base_path();
    $directories = array_unique([$base, $root]);
    foreach ($directories as $dir) {
        if (is_dir($dir)) {
            $guard = $dir . DIRECTORY_SEPARATOR . '.htaccess';
            if (!is_file($guard) || file_get_contents($guard) !== STORE_HTACCESS) {
                @file_put_contents($guard, STORE_HTACCESS);
            }
        }
    }
}

/** The longest name of a design, without its ending. */
const STEM_LENGTH = 115;

/** The same sanitising the Node route applies, so both write identical names. */
function project_stem(string $requested, bool $wideSpaces = true): string
{
    $stem = preg_replace('/\.(lyl|skf)$/iD', '', $requested);
    $stem = basename($stem);
    $stem = preg_replace('/[<>:"\/\\\\|?*\x00-\x1f]/', '_', $stem);
    // Without the wide spaces it is the rule names were written by before: see existing_project_file_name.
    $stem = $wideSpaces ? js_collapse_whitespace($stem) : preg_replace('/\s+/', ' ', $stem);
    // No dot in front, as in an export's name: a ".plan.lyl" is written but shown in no list.
    $stem = ltrim($wideSpaces ? js_trim($stem) : trim($stem), '. ');
    // No blank at the end of the cut: read back it would be trimmed, and the design could not be opened under its name.
    $stem = first_characters($stem, STEM_LENGTH);
    $stem = $wideSpaces ? js_trim($stem) : trim($stem);
    return $stem === '' ? 'Untitled project' : $stem;
}

/**
 * What JavaScript counts as white space in `\s` and in trim(): the blanks of ASCII and the Unicode ones, among them
 * the no-break space and the wide blanks a name pasted from a page can carry. PHP's own `\s` and trim() know the
 * ASCII ones only, so the same name came out differently here and in the Node route.
 */
const JS_WHITESPACE = '\x{09}-\x{0D}\x{20}\x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}';

/** trim() as JavaScript does it. Text that is not UTF-8 cannot be matched by character and is trimmed as before. */
function js_trim(string $text): string
{
    $trimmed = preg_replace('/^[' . JS_WHITESPACE . ']+|[' . JS_WHITESPACE . ']+$/u', '', $text);
    return is_string($trimmed) ? $trimmed : trim($text);
}

/** Every run of white space becomes one blank, as `.replace(/\s+/g, " ")` in the Node route. */
function js_collapse_whitespace(string $text): string
{
    $collapsed = preg_replace('/[' . JS_WHITESPACE . ']+/u', ' ', $text);
    return is_string($collapsed) ? $collapsed : (string) preg_replace('/\s+/', ' ', $text);
}

/**
 * The letters U+00C0 to U+00FF as a list sorts them: without their accent, in lower case ("*" is no letter and
 * stays). The same line is in the Node route (SORT_FOLD in route.ts); keep the two in step.
 */
const SORT_FOLD = 'a a a a a a ae c e e e e i i i i d n o o o o o * o u u u u y th ss a a a a a a ae c e e e e i i i i d n o o o o o * o u u u u y th y';

/**
 * The order of names in a list, the same in the Node route (sharedNameOrder): A-Z in lower case and the letters
 * of Latin-1 without their accent ("Äpfel" beside "apfel", not behind "Zebra"), then compared character by
 * character by their Unicode number; names that are equal that way go by their spelling as it is. A rule both
 * servers can follow to the letter: strcasecmp knows no umlauts, and the collation of a locale differs from one
 * machine to the next.
 */
function name_sort_key(string $name): string
{
    static $latin1 = null;
    if ($latin1 === null) {
        $latin1 = [];
        foreach (explode(' ', SORT_FOLD) as $index => $letters) {
            if ($letters !== '*') {
                // U+00C0 and the 63 after it are the bytes C3 80 to C3 BF in UTF-8.
                $latin1["\xC3" . chr(0x80 + $index)] = $letters;
            }
        }
    }
    return strtr(strtr($name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), $latin1);
}

function compare_names(string $a, string $b): int
{
    // UTF-8 compared byte by byte is the order of the Unicode numbers.
    return strcmp(name_sort_key($a), name_sort_key($b)) ?: strcmp($a, $b);
}

/**
 * The first characters of a name. Without mbstring the cut is still made between characters, never inside
 * one: half an umlaut at the end of a name is not UTF-8 any more, and such a name cannot be listed.
 */
function first_characters(string $text, int $count): string
{
    if (function_exists('mb_substr')) {
        return mb_substr($text, 0, $count);
    }
    if (preg_match('/^.{0,' . $count . '}/su', $text, $match) === 1) {
        return $match[0];
    }
    return substr($text, 0, $count);
}

/**
 * A name without the ending of a web page or a script in its middle: "Lid.html.lyl" is written as "Lid_html.lyl". Apache
 * goes by every ending of a file, and where it knows the last one not (.lyl), it hands the file out as what the one
 * before it says, or runs it. The guard of the folder stops that, but many servers never read it: see
 * export_bytes_acceptable. A file that is there under such a name keeps it, opens, and is saved back without.
 */
function without_page_ending(string $stem): string
{
    return (string) preg_replace('/\.(?=(?:s?html?|ph(?:p[0-9]*|ps|tml?|t|ar))(?:\.|$))/iD', '_', $stem);
}

/** Saving always writes .lyl. */
function safe_project_file_name(string $requested): string
{
    return without_page_ending(project_stem($requested)) . '.lyl';
}

/**
 * A project saved before the rename is an .skf and keeps that name. The ending stays as it is written: a "Box.LYL"
 * put into the folder by hand is listed, so it must open, move and be deleted under that name.
 */
function existing_project_file_name(string $requested): string
{
    $extension = preg_match('/\.(lyl|skf)$/iD', $requested, $match) === 1
        ? $match[0]
        : '.lyl';
    // A file written before wide spaces (a no-break space, say) counted as spaces keeps such a space in its name:
    // it is listed, so it must still open, move, be renamed and deleted under the name it has.
    $asWritten = project_stem($requested, false) . $extension;
    if ($asWritten === $requested) {
        return $asWritten;
    }
    // Up to 1.212.0 a name cut right behind a blank kept the blank: such a file is listed and must open as well.
    $stem = substr($requested, 0, -strlen($extension));
    if (substr($requested, -strlen($extension)) === $extension && substr($stem, -1) === ' ' && first_characters($stem, STEM_LENGTH) === $stem && first_characters($stem, STEM_LENGTH - 1) !== $stem
        && substr($stem, 0, -1) . $extension === $asWritten) {
        return $requested;
    }
    return project_stem($requested) . $extension;
}

/** Windows gives ".secret.lyl" a second, short name without the dot ("SECRET~1.LYL"): realpath says what it is really called. */
function is_hidden_windows_alias(string $filePath): bool
{
    if (DIRECTORY_SEPARATOR === '/') {
        return false;
    }
    clearstatcache(true, $filePath);
    $resolved = realpath($filePath);
    if ($resolved === false) {
        return false;
    }
    $slash = strrpos($resolved, DIRECTORY_SEPARATOR);
    $base = $slash === false ? $resolved : substr($resolved, $slash + 1);
    return $base !== '' && $base[0] === '.';
}

/**
 * An opaque token that changes whenever the file does. PHP only reports whole
 * seconds for the modification time, so this is coarser than the Node version.
 * For the token itself that does not matter, it is only ever compared against
 * itself. A picture is named after it, though, and a folder can reach another
 * computer or the Node version through a sync program, with another time: see
 * find_thumbnail.
 */
function revision_for(array $stat): string
{
    return dechex($stat['size']) . '-' . dechex((int) round($stat['mtime'] * 1000000));
}

/**
 * Classifies one directory entry with a single lstat() in the common case:
 * - ['kind' => 'dir'] for an own (non-link, non-junction) directory,
 * - ['kind' => 'file', 'stat' => ['size' => ..., 'mtime' => ...]] for a regular file (never a symlink),
 * - null for links, junctions, special files, or missing entries.
 */
function classify_store_entry(string $path): ?array
{
    clearstatcache(true, $path);
    $stat = @lstat($path);
    if ($stat !== false) {
        $type = $stat['mode'] & 0170000;
        if ($type === 0100000) {
            return ['kind' => 'file', 'stat' => ['size' => (int) $stat['size'], 'mtime' => (int) $stat['mtime']]];
        }
        if ($type === 0040000) {
            return ['kind' => 'dir', 'mtime' => (int) $stat['mtime']];
        }
        // On Windows, non-link reparse points (OneDrive placeholders, deduplicated files) report file type 0 in lstat().
        if ($type !== 0) {
            return null;
        }
    } elseif (DIRECTORY_SEPARATOR === '/') {
        return null;
    }
    $resolved = @stat($path);
    if ($resolved === false || ($resolved['mode'] & 0170000) !== 0100000) {
        return null;
    }
    clearstatcache(true, $path);
    if (is_link($path)) {
        return null;
    }
    return ['kind' => 'file', 'stat' => ['size' => (int) $resolved['size'], 'mtime' => (int) $resolved['mtime']]];
}

/** Stat of a plain file - symbolic links and directories are refused. */
function regular_file_stat(string $path): ?array
{
    $info = classify_store_entry($path);
    return $info !== null && $info['kind'] === 'file' ? $info['stat'] : null;
}

/** Whether anything already occupies `$path` on disk, including a directory or a broken symbolic link. */
function path_exists(string $path): bool
{
    return is_link($path) || file_exists($path);
}

/**
 * Written as a plain check rather than a pattern: a regular expression for this
 * needs escaped backslashes and a control-code range, and both are easy to get
 * silently wrong in a file that travels through several tools.
 */
/** The length of a UTF-8 string as JavaScript counts it: one per UTF-16 unit, two for a character beyond U+FFFF. */
function utf16_length(string $text): int
{
    if (preg_match_all('/./su', $text, $characters) === false) {
        return strlen($text);
    }
    $length = 0;
    foreach ($characters[0] as $character) {
        $length += strlen($character) === 4 ? 2 : 1;
    }
    return $length;
}

function folder_name_ok(string $segment, bool $allowReserved = false): bool
{
    if ($segment === '' || $segment === '.' || $segment === '..' || $segment[0] === '.') {
        return false;
    }
    // Bytes that are not UTF-8 would be listed with other letters than the folder has, and no page could open it.
    if (preg_match('//u', $segment) !== 1) {
        return false;
    }
    // 80 as the page counts it (storeFolderName.ts, `trimmed.length`): UTF-16 units, not bytes, so a name in
    // umlauts or Chinese that the page accepts is not refused here.
    if (utf16_length($segment) > 80) {
        return false;
    }
    if (strpbrk($segment, FOLDER_NAME_UNSAFE) !== false) {
        return false;
    }
    for ($index = 0, $length = strlen($segment); $index < $length; $index++) {
        if (ord($segment[$index]) < 32) {
            return false;
        }
    }
    // Bare Windows device names (also with trailing dots or spaces) are refused on every system when making or
    // renaming a folder, while folders that already exist under such a name stay reachable ($allowReserved = true).
    if (!$allowReserved && preg_match('/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])[. ]*$/iD', $segment) === 1) {
        return false;
    }
    return true;
}

/**
 * Turns the path from the query into a real directory inside the store, or
 * refuses it.
 *
 * This is the one place where something from the network chooses a location on
 * disk, so it is deliberately narrow: every segment is checked on its own, "."
 * and ".." never pass, names cannot start with a dot, and the resolved result
 * must still sit inside the store. Anything else is answered with 400 rather
 * than repaired, because a path that needs repairing is not one we wrote.
 */
function resolve_folder(string $root, string $requested, bool $mustExist = true, bool $adding = false): string
{
    // Only plain spaces go here: a wide space at either end may belong to a folder made before those counted as
    // spaces, and each segment is trimmed below.
    $requested = str_replace(chr(92), '/', trim($requested));
    $requested = trim($requested, '/');
    if ($requested === '') {
        return $root;
    }
    $segments = [];
    $asWritten = [];
    foreach (explode('/', $requested) as $segment) {
        // As a folder made before wide spaces counted as spaces is called: only the plain spaces at its ends go.
        $asWritten[] = trim($segment);
        $segment = js_trim($segment);
        if (!folder_name_ok($segment, true)) {
            fail('That folder name is not allowed', 400);
        }
        $segments[] = $segment;
    }
    $candidate = $root . DIRECTORY_SEPARATOR . implode(DIRECTORY_SEPARATOR, $segments);
    if (!$mustExist) {
        return $candidate;
    }
    // PHP remembers for two minutes how a path was spelled, across requests: the folder may have been renamed since.
    clearstatcache(true);
    $resolved = false;
    if (
        $asWritten !== $segments
        && count(array_filter($asWritten, static fn(string $segment): bool => folder_name_ok($segment, true))) === count($asWritten)
        && (DIRECTORY_SEPARATOR === '/' || $asWritten === array_map('folder_name_on_disk', $asWritten))
    ) {
        // Such a folder is listed, so it must still open; it is held to the same checks below. It is looked for first:
        // when "foo" sits beside an old "foo" with a wide space, the old one is the folder asked for, not "foo".
        $resolved = realpath($root . DIRECTORY_SEPARATOR . implode(DIRECTORY_SEPARATOR, $asWritten));
    }
    // Windows drops dots at the end of a name, and realpath finds "Parts" for "Parts..", though not for "Parts.".
    if ($resolved === false && (DIRECTORY_SEPARATOR === '/' || $segments === array_map('folder_name_on_disk', $segments))) {
        $resolved = realpath($candidate);
    }
    if ($resolved === false && $adding && DIRECTORY_SEPARATOR !== '/') {
        // handle_create_folder has made "Parts." as "Parts" here, and a restored backup goes on with the name it asked
        // for. Only what adds something finds it so: a delete or a rename must never reach a neighbour of another name.
        $resolved = realpath($root . DIRECTORY_SEPARATOR . implode(DIRECTORY_SEPARATOR, array_map('folder_name_on_disk', $segments)));
    }
    if ($resolved === false || !is_dir($resolved)) {
        fail('That folder is not on the server', 404);
    }
    // realpath has followed every link by now, so this catches the ways out.
    if ($resolved !== $root && strpos($resolved, $root . DIRECTORY_SEPARATOR) !== 0) {
        fail('That folder is not allowed', 400);
    }
    // Windows gives ".users" a second, short name without the dot ("USERS~1"): realpath says what it is really called.
    if (DIRECTORY_SEPARATOR !== '/' && strpos(substr($resolved, strlen($root)), DIRECTORY_SEPARATOR . '.') !== false) {
        fail('That folder name is not allowed', 400);
    }
    return $resolved;
}

/** The part of a path that goes back to the browser, always with forward slashes. */
function folder_key(string $root, string $folder): string
{
    if ($folder === $root) {
        return '';
    }
    return str_replace(DIRECTORY_SEPARATOR, '/', substr($folder, strlen($root) + 1));
}

function thumbnail_path(string $root, string $fileName, string $revision): string
{
    return $root . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY . DIRECTORY_SEPARATOR . $fileName . '.' . $revision . '.png';
}

/**
 * The design's description (Discussion #2278) lies beside its picture, named after the same revision, so a
 * listing has it without opening a single .lyl. As in the Node route.
 */
function description_path(string $root, string $fileName, string $revision): string
{
    return $root . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY . DIRECTORY_SEPARATOR . $fileName . '.' . $revision . '.txt';
}

/**
 * The description as designDescription.ts keeps it: its lines as typed, without control characters, trailing
 * blanks or empty lines at either end, 2000 characters at most. Text that is not UTF-8 is dropped.
 */
function normalize_description(string $value): string
{
    if ($value === '' || preg_match('//u', $value) !== 1) {
        return '';
    }
    $text = str_replace(["\r\n", "\r"], "\n", $value);
    $text = (string) preg_replace('/[\x00-\x08\x0B-\x1F\x7F]+/', ' ', $text);
    $text = implode("\n", array_map(
        static fn(string $line): string => (string) preg_replace('/[' . JS_WHITESPACE . ']+$/u', '', $line),
        explode("\n", $text)
    ));
    $text = trim($text, "\n");
    if (preg_match('/^.{0,2000}/su', $text, $match) === 1) {
        $text = $match[0];
    }
    return js_trim($text);
}

/** The description of a file as it is now, or ''. Found like its picture, also after a sync changed the time (#1874). */
function read_description(string $folder, string $fileName, array $stat, ?array &$listings = null): string
{
    $found = find_thumbnail($folder, $fileName, $stat, $listings, 'txt');
    if ($found === null || file_size_of($found) > MAX_DESCRIPTION_BYTES) {
        return '';
    }
    return normalize_description((string) @file_get_contents($found));
}

/**
 * The picture folder of a folder, made when it is missing. Never with the folder itself: that one is there, or it has
 * been renamed or removed, and must not come back empty.
 */
function make_picture_folder(string $folder): void
{
    @mkdir($folder . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY, 0775);
}

/**
 * Takes the picture and the description of a design along to its new place or name, or ($copy) gives a copy of it its
 * own. What is left under the old name goes only then: one that cannot follow (the picture folder there belongs to
 * somebody else) stays where it is, and the design is moved all the same. Answers whether the picture came along, and
 * the description. $sameFile: only the spelling of the name changes, and a disk may keep the old one for what has been
 * carried (a Mac's, for an umlaut in one sign or in two).
 */
function carry_pictures(string $folder, string $fileName, array $stat, string $toFolder, string $toName, string $toRevision, bool $copy = false, bool $sameFile = false): array
{
    $carried = ['png' => false, 'txt' => false];
    foreach (['png', 'txt'] as $extension) {
        $listings = null;
        $found = find_thumbnail($folder, $fileName, $stat, $listings, $extension);
        $wanted = $found !== null && ($extension === 'png' || file_size_of($found) <= MAX_DESCRIPTION_BYTES);
        if ($wanted) {
            make_picture_folder($toFolder);
            $target = $extension === 'png' ? thumbnail_path($toFolder, $toName, $toRevision) : description_path($toFolder, $toName, $toRevision);
            $carried[$extension] = $copy ? @copy($found, $target) : @rename($found, $target);
        }
        if (!$copy && ($carried[$extension] || !$wanted)) {
            remove_thumbnails($folder, $fileName, $sameFile && $carried[$extension] ? [$toRevision] : [], [$extension]);
        }
    }
    $description = $carried['txt'] ? (string) @file_get_contents(description_path($toFolder, $toName, $toRevision)) : '';
    return [$carried['png'], normalize_description($description)];
}

function with_description(array $record, string $description): array
{
    if ($description !== '') {
        $record['description'] = $description;
    }
    return $record;
}

/**
 * The names in a folder's picture directory by the file they belong to: $index['png' or 'txt'][file name], each with
 * the size and the time of the revision it was written under. Only names of exactly the shape
 * `<fileName>.<size hex>-<time hex>.png` count (.txt for a description), so a project whose own name merely starts
 * the same way never lends its picture. With $onlyFor only that file's names are looked at.
 */
function thumbnail_index(string $folder, ?string $onlyFor = null): array
{
    $dir = $folder . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY;
    $entries = @scandir($dir);
    if ($entries === false) {
        // An execute-only .thumbnails folder cannot be listed, yet exact names inside it can still be read.
        clearstatcache(true, $dir);
        $unreadable = is_dir($dir);
        return ['png' => [], 'txt' => [], 'exact' => [], 'exactLower' => [], 'empty' => !$unreadable, 'unreadable' => $unreadable];
    }
    $index = ['png' => [], 'txt' => [], 'exact' => [], 'exactLower' => [], 'empty' => true, 'unreadable' => false];
    $prefix = $onlyFor === null ? '' : $onlyFor . '.';
    foreach ($entries as $name) {
        if ($name === '.' || $name === '..') {
            continue;
        }
        $index['empty'] = false;
        if ($prefix !== '' && strncmp($name, $prefix, strlen($prefix)) !== 0) {
            continue;
        }
        $index['exact'][$name] = true;
        $index['exactLower'][strtolower($name)] = true;
        if (preg_match('/^(.*)[.]([0-9a-f]{1,13})-([0-9a-f]{1,13})[.](png|txt)$/s', $name, $match) === 1) {
            $index[$match[4]][$match[1]][] = ['name' => $name, 'sizeHex' => $match[2], 'timeMicros' => (int) hexdec($match[3])];
        }
    }
    return $index;
}

/**
 * The names in a folder's picture directory that are pictures of this one file. A listing asks for many files of one
 * folder; it passes $listings, so the directory is read and sorted by file once per request. Going through all its
 * names for every file took the time of a whole request in a folder with some thousand designs: most have no
 * description, and that was known only at the end of the names.
 */
function thumbnails_of(string $folder, string $fileName, ?array &$listings = null, string $extension = 'png'): array
{
    if ($listings === null) {
        return thumbnail_index($folder, $fileName)[$extension][$fileName] ?? [];
    }
    if (!isset($listings[$folder])) {
        $listings[$folder] = thumbnail_index($folder);
    }
    return $listings[$folder][$extension][$fileName] ?? [];
}

/**
 * The picture that belongs to a design, or null (Issue #1874). The same rule
 * as findSharedThumbnail in the Node route, so both decide alike.
 *
 * A picture is named after the revision of the file it shows, and the revision
 * holds the modification time. A store folder that a sync program carries to
 * another computer does not arrive with the same time, so the name written on
 * one computer is not the one the other works out. When no picture carries the
 * exact revision, a picture of the same file with the same size is taken, the
 * one whose time is nearest to the file's. The size must still match: a
 * picture of another size is certainly of older contents.
 *
 * Reading never renames or removes a picture: a rename would travel back
 * through the sync and take the picture away from the computer that wrote it.
 */
function find_thumbnail(string $folder, string $fileName, array $stat, ?array &$listings = null, string $extension = 'png'): ?string
{
    $revision = revision_for($stat);
    $exactName = $fileName . '.' . $revision . '.' . $extension;
    $exact = $extension === 'png'
        ? thumbnail_path($folder, $fileName, $revision)
        : description_path($folder, $fileName, $revision);
    if ($listings !== null) {
        if (!isset($listings[$folder])) {
            $listings[$folder] = thumbnail_index($folder);
        }
        $listing = $listings[$folder];
        if ($listing['empty']) {
            return null;
        }
        // Avoid per-design stat() calls for missing thumbnails/descriptions during folder listings and searches,
        // while keeping regular_file_stat() on hits (for link checks) and unreadable picture dirs. Whether two names with
        // an umlaut are one (its case, NFC or NFD) only the file system knows, on any system: such a name is asked for.
        $mayExistExact = $listing['unreadable']
            || isset($listing['exact'][$exactName])
            || isset($listing['exactLower'][strtolower($exactName)])
            || preg_match('/[^\x00-\x7F]/', $exactName) === 1;
        if ($mayExistExact && regular_file_stat($exact) !== null) {
            return $exact;
        }
    } elseif (regular_file_stat($exact) !== null) {
        return $exact;
    }
    $sizeHex = dechex($stat['size']);
    $fileMicros = (int) round($stat['mtime'] * 1000000);
    $candidates = [];
    foreach (thumbnails_of($folder, $fileName, $listings, $extension) as $picture) {
        if ($picture['sizeHex'] === $sizeHex) {
            $candidates[] = $picture;
        }
    }
    if ($candidates === []) {
        return null;
    }
    usort($candidates, static fn(array $a, array $b): int => abs($a['timeMicros'] - $fileMicros) <=> abs($b['timeMicros'] - $fileMicros));
    foreach ($candidates as $candidate) {
        $path = $folder . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY . DIRECTORY_SEPARATOR . $candidate['name'];
        if (regular_file_stat($path) !== null) {
            return $path;
        }
    }
    return null;
}

/**
 * Removes the pictures of a file that no longer show it: after a save every
 * picture but the new one, after a delete, a move or a rename all that are
 * left under the old name. The one written on another computer has another
 * time in its name (#1874) and would otherwise stay behind, to be shown again
 * for later contents that happen to have the same length.
 */
function remove_thumbnails(string $folder, string $fileName, array $keepRevisions = [], array $extensions = ['png', 'txt']): void
{
    // The descriptions beside the pictures go by the same rule.
    foreach ($extensions as $extension) {
        $keep = [];
        foreach ($keepRevisions as $revision) {
            $keep[$fileName . '.' . $revision . '.' . $extension] = true;
        }
        $listings = null;
        foreach (thumbnails_of($folder, $fileName, $listings, $extension) as $picture) {
            if (!isset($keep[$picture['name']])) {
                @unlink($folder . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY . DIRECTORY_SEPARATOR . $picture['name']);
            }
        }
    }
}

/** Relative on purpose: the app may be served from a sub-directory. */
function thumbnail_url(string $fileName, string $revision, string $path = ''): string
{
    $query = ['fileName' => $fileName, 'thumbnail' => '1', 'v' => $revision];
    if ($path !== '') {
        $query['path'] = $path;
    }
    return 'store.php?' . http_build_query($query);
}

function project_record(string $fileName, array $stat, bool $hasThumbnail, string $path = ''): array
{
    $revision = revision_for($stat);
    $record = [
        'fileName'  => $fileName,
        'path'      => $path,
        'name'      => preg_replace('/\.(lyl|skf)$/iD', '', $fileName),
        'updatedAt' => $stat['mtime'] * 1000,
        'size'      => $stat['size'],
        'revision'  => $revision,
    ];
    if ($hasThumbnail) {
        $record['thumbnailUrl'] = thumbnail_url($fileName, $revision, $path);
    }
    return $record;
}

function unquote_etag(?string $value): ?string
{
    if ($value === null) {
        return null;
    }
    $value = trim($value);
    $value = preg_replace('/^W\//', '', $value);
    $value = (string) preg_replace('/^"|"$/', '', $value);
    // An empty header says no revision, as a missing one does - and as the Node route reads it.
    return $value === '' ? null : $value;
}

/** Writes from other sites are refused; a missing Origin is a plain navigation. */
function same_origin(): bool
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($origin === null || $origin === '') {
        $fetchSite = strtolower(trim((string) ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '')));
        return $fetchSite === '' || $fetchSite === 'same-origin' || $fetchSite === 'none';
    }
    $given = normalize_origin((string) $origin, false);
    if ($given === null) {
        return false;
    }
    $forwardedHost = isset($_SERVER['HTTP_X_FORWARDED_HOST']) ? trim(explode(',', $_SERVER['HTTP_X_FORWARDED_HOST'])[0]) : '';
    $forwardedProto = isset($_SERVER['HTTP_X_FORWARDED_PROTO']) ? strtolower(trim(explode(',', $_SERVER['HTTP_X_FORWARDED_PROTO'])[0])) : '';
    $host = trim($forwardedHost !== '' ? $forwardedHost : ($_SERVER['HTTP_HOST'] ?? ''));
    if ($forwardedProto !== '') {
        $scheme = $forwardedProto;
    } elseif ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')) {
        $scheme = 'https';
    } else {
        $scheme = 'http';
    }
    if ($scheme !== 'http' && $scheme !== 'https') {
        return false;
    }
    if ($host !== '') {
        $expected = normalize_origin($scheme . '://' . $host, false);
        if ($expected !== null) {
            if ($given === $expected) {
                return true;
            }
            // A proxy that closes HTTPS but does not say so: an https Origin on the very same host is this site.
            if ($forwardedProto === '' && strpos($given, 'https://') === 0 && $given === normalize_origin('https://' . $host, false)) {
                return true;
            }
        }
    }
    // LAYERLING_ALLOWED_ORIGINS: full origins or bare hosts, for a proxy that rewrites the host.
    $listed = getenv('LAYERLING_ALLOWED_ORIGINS');
    if (!is_string($listed) || trim($listed) === '') {
        $listed = $_ENV['LAYERLING_ALLOWED_ORIGINS'] ?? $_SERVER['LAYERLING_ALLOWED_ORIGINS'] ?? null;
    }
    if (is_string($listed) && trim($listed) !== '') {
        $givenScheme = strpos($given, 'https://') === 0 ? 'https' : 'http';
        $bare = (string) preg_replace('#^https?://#i', '', $given);
        foreach (explode(',', $listed) as $entry) {
            $entry = rtrim(trim($entry), '/');
            if ($entry === '') {
                continue;
            }
            if (strcasecmp($entry, $given) === 0 || strcasecmp($entry, $bare) === 0) {
                return true;
            }
            $normalized = strpos($entry, '://') !== false
                ? normalize_origin($entry, true)
                : normalize_origin($givenScheme . '://' . $entry, false);
            if ($normalized !== null && $normalized === $given) {
                return true;
            }
        }
    }
    return false;
}

/**
 * The request body, streamed into a temporary file outside the store, or the file PHP already
 * received for a form upload. Never held in memory as a whole (#588): with a surface texture a
 * design runs to hundreds of MB, and reading that into a string was the slow part of a save on a
 * small server - or ran past memory_limit. Checked where it lies; only a file that passes reaches
 * the store folder. Of a body larger than the limit only one byte more than the limit is taken, so the
 * size check after it still says "too large" and the temporary folder never fills with what is thrown away.
 */
function received_file(?string $uploadedPath, int $maxBytes): string
{
    if ($uploadedPath !== null) {
        return $uploadedPath;
    }
    $path = tempnam(sys_get_temp_dir(), 'lyl');
    if ($path === false) {
        fail('The server has no temporary folder to receive the upload in', 500);
    }
    cleanup_later($path);
    $input = fopen('php://input', 'rb');
    $output = fopen($path, 'wb');
    if ($input === false || $output === false || stream_copy_to_stream($input, $output, $maxBytes + 1) === false) {
        fail('The upload could not be received', 500);
    }
    fclose($input);
    fclose($output);
    return $path;
}

function file_size_of(string $path): int
{
    clearstatcache(true, $path);
    return (int) @filesize($path);
}

/** The first bytes of a file, enough for every signature checked here. */
function file_head(string $path, int $length = 4096): string
{
    $handle = @fopen($path, 'rb');
    if ($handle === false) {
        return '';
    }
    $head = (string) fread($handle, $length);
    fclose($handle);
    return $head;
}

/**
 * Into the store folder: a form upload with move_uploaded_file, the streamed body with rename (both
 * copy across disks). tempnam made the latter readable by its owner alone; it gets the rights a file
 * written there would have, so a slicer sharing the folder can still read it.
 */
function move_received_file(string $from, string $to, bool $uploaded): bool
{
    if ($uploaded) {
        return @move_uploaded_file($from, $to);
    }
    if (!@rename($from, $to)) {
        return false;
    }
    @chmod($to, 0666 & ~umask());
    return true;
}

/** A .lyl is a ZIP. Anything else never reaches the disk. */
function looks_like_lyl(string $path): bool
{
    $signature = substr(file_head($path, 4), 0, 4);
    if ($signature !== "PK\x03\x04" && $signature !== "PK\x05\x06") {
        return false;
    }
    if (!class_exists('ZipArchive')) {
        return true;
    }
    $zip = new ZipArchive();
    if ($zip->open($path) !== true) {
        return false;
    }
    $hasManifest = $zip->locateName('project.json') !== false;
    $zip->close();
    return $hasManifest;
}

/**
 * The name a design carries inside its package (project.json, metadata.projectName), or '' when it cannot be
 * read: without the zip extension, or from a project.json too large to be decoded within memory_limit just for
 * its name.
 */
function packaged_project_name(string $path): string
{
    if (!class_exists('ZipArchive')) {
        return '';
    }
    $zip = new ZipArchive();
    if ($zip->open($path) !== true) {
        return '';
    }
    $entry = $zip->statName('project.json');
    $json = is_array($entry) && $entry['size'] <= MAX_NAMED_MANIFEST_BYTES ? $zip->getFromName('project.json') : false;
    $zip->close();
    $manifest = is_string($json) ? json_decode($json, true) : null;
    $name = is_array($manifest) && is_array($manifest['metadata'] ?? null) ? ($manifest['metadata']['projectName'] ?? null) : null;
    return is_string($name) ? $name : '';
}

function is_png(string $bytes): bool
{
    return strncmp($bytes, "\x89PNG\r\n\x1a\n", 8) === 0;
}

/** Creates the lock file with its owner's token in it, or says false when there already is one. */
function write_lock(string $lockPath, string $token): bool
{
    $handle = @fopen($lockPath, 'x');
    if ($handle === false) {
        return false;
    }
    // A lock without its token is nobody's: no request could let it go again, so it is not left behind.
    $written = fwrite($handle, $token);
    fclose($handle);
    if ($written !== strlen($token)) {
        @unlink($lockPath);
        return false;
    }
    return true;
}

/**
 * Takes a lock that looked stale. Two requests can both have seen the old lock: coordinating through a short-lived
 * hidden takeover file ensures only one inspects and replaces the stale lock, and a fresh lock placed in between is
 * never moved aside (which would briefly leave the path unlocked for a third request or re-create a released lock).
 * The route of the Node server (lib/storeLock.ts) does the same.
 */
function take_over_stale_lock(string $lockPath, string $token): bool
{
    $takeoverPath = dirname($lockPath) . DIRECTORY_SEPARATOR . '.' . basename($lockPath) . '.takeover';
    $tookGuard = write_lock($takeoverPath, $token);
    if (!$tookGuard) {
        clearstatcache(true, $takeoverPath);
        $guardAge = @filemtime($takeoverPath);
        if ($guardAge !== false && time() - $guardAge > 60) {
            @unlink($takeoverPath);
            $tookGuard = write_lock($takeoverPath, $token);
        }
    }
    if (!$tookGuard) {
        return false;
    }
    try {
        clearstatcache(true, $lockPath);
        $age = @filemtime($lockPath);
        if ($age === false || time() - $age <= 60) {
            return false;
        }
        @unlink($lockPath);
        return write_lock($lockPath, $token);
    } finally {
        $GLOBALS['store_locks'][$takeoverPath] = $token;
        release_lock($takeoverPath);
    }
}

/**
 * An exclusive lock file, so two browsers cannot write the same project at once. At once or not at all, and it says
 * nothing about the folder it lies in: see acquire_lock_in.
 */
function acquire_lock(string $filePath): string
{
    $lockPath = $filePath . '.lock';
    $token = bin2hex(random_bytes(16));
    $taken = write_lock($lockPath, $token);
    if (!$taken) {
        // No lock taken and none there: it was let go in that moment, or none can be created here at all.
        clearstatcache(true, $lockPath);
        $seen = path_exists($lockPath);
        for ($try = 0; !$seen && $try < 5 && is_dir(dirname($lockPath)); $try++) {
            usleep(20000);
            $taken = write_lock($lockPath, $token);
            clearstatcache(true);
            $seen = $taken || path_exists($lockPath);
        }
        if (!$seen) {
            if (!is_dir(dirname($lockPath))) {
                // The folder itself is gone: somebody else has just renamed, moved or removed it.
                fail('That folder is not on the server', 404);
            }
            fail('The store folder is not writable by the web server', 500);
        }
    }
    if (!$taken) {
        // A lock older than a minute is a leftover from a crashed request.
        clearstatcache(true, $lockPath);
        $age = @filemtime($lockPath);
        if ($age !== false && time() - $age > 60) {
            $taken = take_over_stale_lock($lockPath, $token);
        }
    }
    if (!$taken) {
        refuse_being_changed();
    }
    $GLOBALS['store_locks'][$lockPath] = $token;
    return $lockPath;
}

function refuse_being_changed(): void
{
    fail('This shared project is currently being changed by someone else', 409);
}

/*
 * Folders. One that is renamed, moved or removed is held by the lock of its place, a hidden file beside it. Whoever is
 * to change something in it, or below it, takes the lock for that first and only then asks for the folder's
 * (folder_is_held); whoever is to change the folder takes the folder's first and only then looks through it for locks
 * (fresh_locks_in). So the second of two that come at the same moment always sees the other, and gives way. The Node
 * route (lib/storeLock.ts) does the same with the same files.
 */

/** The place of a folder: `.Name.dir` beside it, for whose lock is asked when the folder is to be changed as a whole. */
function folder_place(string $folder): string
{
    return dirname($folder) . DIRECTORY_SEPARATOR . '.' . basename($folder) . '.dir';
}

/** The files a request makes to hold a design, a file for a slicer or a folder's place, or to take a dead lock over. */
function is_store_lock_name(string $name): bool
{
    return preg_match('/\.(?:lyl|skf|stl|3mf|obj|step|stp|svg|dxf|png|pdf|dir)\.lock(?:\.takeover)?$/i', $name) === 1;
}

/** Whether a lock is there and not a leftover. One that cannot be looked at counts: somebody may be at it right now. */
function is_fresh_lock(string $lockPath): bool
{
    clearstatcache(true, $lockPath);
    $stat = @lstat($lockPath);
    return $stat === false ? path_exists($lockPath) : time() - $stat['mtime'] <= 60;
}

/** Whether $folder, or one it lies in, is just being renamed, moved or removed. The store itself never is. */
function folder_is_held(string $root, string $folder): bool
{
    for ($at = $folder; $at !== $root && $at !== dirname($at); $at = dirname($at)) {
        if (is_fresh_lock(folder_place($at) . '.lock')) {
            return true;
        }
    }
    return false;
}

/**
 * A folder itself, not a link to one. is_dir() before is_link() takes a junction, the link to a folder Windows makes
 * without special rights, for a folder of its own, and what is removed "in it" is gone where it leads to.
 */
function is_own_folder(string $path): bool
{
    clearstatcache(true, $path);
    $stat = @lstat($path);
    return $stat !== false && ($stat['mode'] & 0170000) === 0040000;
}

/**
 * The locks somebody holds in a folder and everything under it. The picture folders have none. What is there and cannot
 * be read or looked at just now is named itself: somebody may be at work in it.
 */
function fresh_locks_in(string $folder): array
{
    $found = [];
    $entries = false;
    // Not read at once: Windows can refuse for a moment, and a save at work in there must not be missed.
    insist(static function () use ($folder, &$entries): bool {
        $entries = @scandir($folder, SCANDIR_SORT_NONE);
        return $entries !== false || !path_exists($folder);
    });
    // Closed to this server for good (another program's folder on a NAS): then it holds nothing in there either.
    if ($entries === false && path_exists($folder) && is_readable($folder)) {
        return [$folder];
    }
    foreach ($entries ?: [] as $entry) {
        renew_locks();
        if ($entry === '.' || $entry === '..' || $entry === THUMBNAILS_DIRECTORY) {
            continue;
        }
        $full = $folder . DIRECTORY_SEPARATOR . $entry;
        clearstatcache(true, $full);
        $stat = @lstat($full);
        $kind = $stat === false ? null : $stat['mode'] & 0170000;
        if ($kind === 0040000) {
            array_push($found, ...fresh_locks_in($full));
        } elseif ($kind === null ? path_exists($full) : $kind === 0100000 && is_store_lock_name($entry) && is_fresh_lock($full)) {
            $found[] = $full;
        }
    }
    return $found;
}

/** A large folder can take longer than a lock counts: a request that goes through one renews its locks on the way. */
function renew_locks(): void
{
    static $renewed = null;
    $renewed ??= time();
    if (time() - $renewed < 10) {
        return;
    }
    $renewed = time();
    foreach ($GLOBALS['store_locks'] as $lockPath => $token) {
        if (@file_get_contents($lockPath) === $token) {
            @touch($lockPath);
        }
    }
}

/**
 * The lock a request needs to change something in a folder: a design, a file for a slicer, or a folder in it. Until it
 * is let go the folder stays where it is (see hold_folder). The lock is taken first and the folder asked for only then,
 * and at the end the lock is looked at once more: if the folder was moved in between, it has gone along. While the
 * folder is being changed the request waits up to two seconds, holding nothing in there; one that holds a folder's
 * place already does not wait ($waits), or two could wait for each other. The same in the Node route (acquireLock).
 */
function acquire_lock_in(string $root, string $filePath, bool $waits = true): string
{
    $folder = dirname($filePath);
    for ($until = microtime(true) + 2; ; usleep(25000)) {
        // Asked beforehand too, only so as not to get in the way of somebody who is at the folder already.
        if (!folder_is_held($root, $folder)) {
            $lock = acquire_lock($filePath);
            if (!folder_is_held($root, $folder) && is_the_locked_file($lock, $filePath)) {
                return $lock;
            }
            release_lock($lock);
        }
        if (!$waits || microtime(true) > $until) {
            refuse_being_changed();
        }
    }
}

/**
 * Holds a folder that is to be renamed, moved or removed until the request ends: nobody else changes anything in it,
 * nor in the place it goes to ($target). The lock of its place is taken first and the folder looked through only then,
 * so a request at work in it is seen, and nothing is touched; one that comes later sees the lock (acquire_lock_in).
 * The folder never leaves its place but to be in the new one. The same in the Node route (holdFolder). Answers whether
 * only the spelling changes ("box" to "Box") on a disk that has one place, and one lock, for both names.
 */
function hold_folder(string $root, string $folder, ?string $target = null): bool
{
    $lock = acquire_lock_in($root, folder_place($folder));
    $sameFolder = $target !== null && is_the_locked_file($lock, folder_place($target));
    if ($target !== null && !$sameFolder) {
        if (dirname($target) === dirname($folder)) {
            // Beside the folder itself the first lock keeps everything where it is already.
            acquire_lock(folder_place($target));
        } else {
            acquire_lock_in($root, folder_place($target), false);
        }
    }
    clearstatcache(true);
    if (!is_dir($folder)) {
        fail('That folder is not on the server', 404);
    }
    if (fresh_locks_in($folder) !== []) {
        refuse_being_changed();
    }
    return $sameFolder;
}

/** Tries a step on the disk for up to a second: Windows refuses to rename or to remove what somebody is reading right now. */
function insist(callable $step): bool
{
    for ($until = microtime(true) + 1; !$step(); usleep(25000)) {
        if (microtime(true) > $until) {
            return false;
        }
        clearstatcache(true);
    }
    return true;
}

/** Puts a held folder in its new place, in one step. */
function relocate_folder(string $folder, string $target, string $failure): void
{
    if (!insist(static fn(): bool => @rename($folder, $target))) {
        clearstatcache(true);
        // Some network drives report a failure for what they have done: the disk itself says where the folder is.
        if (path_exists($folder) || !is_dir($target)) {
            fail($failure, 500);
        }
    }
    // The locks of requests that came after the folder was looked through have gone along. They start again, and cannot
    // find these any more: what stays here would block its design for a minute.
    foreach (fresh_locks_in($target) as $lock) {
        renew_locks();
        if (!is_store_lock_name(basename($lock))) {
            continue;
        }
        insist(static fn(): bool => @unlink($lock) || !path_exists($lock));
    }
}

/**
 * Whether the disk takes $otherPath for the very file a lock is held on (one that ignores case, for "Box" and "box"):
 * then the lock beside that name is this request's own. One answer in one step: asked by looking for the name and
 * reading the folder's listing, a second file that came or went in between was taken for the same one.
 */
function is_the_locked_file(string $lockPath, string $otherPath): bool
{
    return @file_get_contents($otherPath . '.lock') === $GLOBALS['store_locks'][$lockPath];
}

/**
 * How the hidden files begin that this one is written to before it is put in its place (`.Box.lyl.<id>.tmp`), the one
 * to write under first. A disk of Linux takes 255 bytes for a name, and a Chinese, Japanese or Thai character is three:
 * where the name would get too long, a short sum of it stands for it. What lies there under the full name is still this
 * one's. The Node route (lib/storeTemporary.ts) makes the same, and counts with its longer id here as well.
 */
function temporary_starts(string $fileName): array
{
    $full = '.' . $fileName . '.';
    $short = '.' . substr(hash('sha256', $fileName), 0, 32) . '.';
    return strlen($fileName) + 1 + 1 + 36 + 4 <= 255 ? [$full, $short] : [$short, $full];
}

/** A hidden name of its own for each call, so two requests at once never write into one file. */
function temporary_name(string $fileName): string
{
    return temporary_starts($fileName)[0] . bin2hex(random_bytes(8)) . '.tmp';
}

/**
 * Removes what a request that died has left of this design: the hidden file of half a save or half a copy, by either
 * server (temporary_starts), once it is older than a day. Under the design's lock, so that nobody is writing it.
 */
function remove_dead_uploads(string $folder, string $fileName): void
{
    $starts = temporary_starts($fileName);
    foreach (@scandir($folder, SCANDIR_SORT_NONE) ?: [] as $name) {
        $start = strncmp($name, $starts[0], strlen($starts[0])) === 0 ? $starts[0] : $starts[1];
        if (strncmp($name, $start, strlen($start)) !== 0 || preg_match('/^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{16})\.tmp$/D', substr($name, strlen($start))) !== 1) {
            continue;
        }
        $path = $folder . DIRECTORY_SEPARATOR . $name;
        $stat = regular_file_stat($path);
        if ($stat !== null && time() - $stat['mtime'] > 24 * 60 * 60) {
            @unlink($path);
        }
    }
}

/** Removes the file a save has replaced, unless a sync program has changed it since: what it holds now is nowhere else. */
function remove_replaced_file(string $folder, string $fileName, array $stat): void
{
    $path = $folder . DIRECTORY_SEPARATOR . $fileName;
    clearstatcache(true, $path);
    $now = regular_file_stat($path);
    if ($now !== null && revision_for($now) === revision_for($stat)) {
        // One that cannot be removed keeps its pictures and its description.
        if (@unlink($path)) {
            remove_thumbnails($folder, $fileName);
        }
    }
}

/**
 * Puts a finished design in its place. Windows does not replace a file somebody is reading, so a save failed whenever
 * the same design was being downloaded: it is tried again for half a second. Each time it is looked at once more, since
 * a large design takes a while to arrive in the store, and one put there meanwhile by a sync program, or by a request
 * that took this lock over after its minute, is not the one this save was made for.
 */
function put_in_place(string $temporaryPath, string $filePath, ?string $currentRevision): void
{
    $until = microtime(true) + 0.5;
    for ($attempt = 1; ; $attempt++) {
        clearstatcache(true, $filePath);
        $nowStat = regular_file_stat($filePath);
        if ($nowStat === null && $currentRevision !== null) {
            fail('The shared project no longer exists. Save it under a different name.', 409);
        }
        if ($nowStat !== null && revision_for($nowStat) !== $currentRevision) {
            fail('The shared project changed after you opened it. Reload it or save under a different name.', 409, ['currentRevision' => revision_for($nowStat)]);
        }
        if (@rename($temporaryPath, $filePath)) {
            return;
        }
        // A few times in any case: on a machine under load one try can take longer than all of them should.
        if ($nowStat === null || ($attempt >= 5 && microtime(true) > $until)) {
            fail('The finished project could not be moved into place', 500);
        }
        usleep(25000);
    }
}

/** What is inside a folder, without looking any deeper. */
function folder_contents_count(string $folder): array
{
    $projects = 0;
    $folders = 0;
    $files = 0;
    foreach (scandir($folder) ?: [] as $entry) {
        // The lock of a request is no file of the folder.
        if ($entry[0] === '.' || is_store_lock_name($entry)) {
            continue;
        }
        $info = classify_store_entry($folder . DIRECTORY_SEPARATOR . $entry);
        if ($info === null) {
            continue;
        }
        if ($info['kind'] === 'dir') {
            $folders += 1;
            continue;
        }
        if (preg_match('/\.(lyl|skf)$/iD', $entry)) {
            $projects += 1;
        } else {
            $files += 1;
        }
    }
    return ['projects' => $projects, 'folders' => $folders, 'files' => $files];
}

/**
 * Direct counts plus the latest modification time (ms) of any .lyl/.skf inside `$folder` recursively
 * (or the folder's own modification time when it contains no designs), in a single bounded walk.
 */
function folder_summary(string $folder, ?int $folderMtimeMs = null): array
{
    $projects = 0;
    $folders = 0;
    $files = 0;
    $latestDesignMs = null;
    $visited = 0;

    $walk = static function (string $current, int $depth) use (&$walk, &$projects, &$folders, &$files, &$latestDesignMs, &$visited): void {
        if ($depth > SEARCH_DEPTH_LIMIT || $visited >= SEARCH_FOLDER_LIMIT) {
            return;
        }
        $visited++;
        foreach (@scandir($current) ?: [] as $entry) {
            if ($entry[0] === '.' || is_store_lock_name($entry)) {
                continue;
            }
            $full = $current . DIRECTORY_SEPARATOR . $entry;
            $info = classify_store_entry($full);
            if ($info === null) {
                continue;
            }
            if ($info['kind'] === 'dir') {
                if ($depth === 0) {
                    $folders += 1;
                }
                $walk($full, $depth + 1);
                continue;
            }
            if (preg_match('/\.(lyl|skf)$/iD', $entry)) {
                if ($depth === 0) {
                    $projects += 1;
                }
                $mtimeMs = $info['stat']['mtime'] * 1000;
                if ($latestDesignMs === null || $mtimeMs > $latestDesignMs) {
                    $latestDesignMs = $mtimeMs;
                }
            } elseif ($depth === 0) {
                $files += 1;
            }
        }
    };

    $walk($folder, 0);
    if ($latestDesignMs === null) {
        if ($folderMtimeMs === null) {
            clearstatcache(true, $folder);
            $stat = @lstat($folder);
            $folderMtimeMs = $stat !== false ? ((int) $stat['mtime']) * 1000 : 0;
        }
        $updatedAt = $folderMtimeMs;
    } else {
        $updatedAt = $latestDesignMs;
    }
    return ['projects' => $projects, 'folders' => $folders, 'files' => $files, 'updatedAt' => $updatedAt];
}

/**
 * A folder and everything under it, piece by piece at its own place: should the server stop in between, what is left
 * is still found under its name, and with its pictures, which go last. Links are unlinked rather than followed,
 * so nothing outside the store can be reached through one. With $onlyHidden a folder that is to go as an empty one:
 * what somebody has put into it from outside meanwhile stays.
 */
function remove_folder_tree(string $path, bool $onlyHidden = false): bool
{
    for ($until = 0.0; ; usleep(25000)) {
        renew_locks();
        clearstatcache(true);
        $entries = array_diff(@scandir($path) ?: [], ['.', '..']);
        if ($onlyHidden && array_filter($entries, static fn(string $entry): bool => $entry[0] !== '.' && !is_store_lock_name($entry)) !== []) {
            fail('That folder is not empty', 409, folder_contents_count($path));
        }
        foreach ([false, true] as $hidden) {
            foreach ($entries as $entry) {
                if (($entry[0] === '.') !== $hidden) {
                    continue;
                }
                renew_locks();
                $full = $path . DIRECTORY_SEPARATOR . $entry;
                // A junction goes with rmdir(), and only the link does.
                $gone = is_own_folder($full)
                    ? remove_folder_tree($full)
                    : insist(static fn(): bool => @unlink($full) || @rmdir($full) || !path_exists($full));
                if (!$gone) {
                    return false;
                }
            }
        }
        if (@rmdir($path) || !path_exists($path)) {
            return true;
        }
        // A request that came too late has put its lock there, which it takes back at once; or Windows is not through yet.
        $until = $until ?: microtime(true) + 1;
        if (microtime(true) > $until) {
            return false;
        }
    }
}

// ------------------------------------------------------------------ handlers

/**
 * What keyboards and people type differently for the same word, folded as foldTyped() in commandSearch.ts does it:
 * one apostrophe for its three forms, none in a Cyrillic word, and г for the Ukrainian ґ.
 */
function fold_typed(string $text): string
{
    $plain = str_replace(["\u{2018}", "\u{2019}", "\u{02BC}"], "'", $text);
    // Null for a name that is not UTF-8: it stays as it is.
    $joined = preg_replace("/(\\p{Cyrillic})'(?=\\p{Cyrillic}|[" . JS_WHITESPACE . "]|$)/uD", '$1', $plain) ?? $plain;
    return str_replace(["\u{0491}", "\u{0490}"], ["\u{0433}", "\u{0413}"], $joined);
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
function search_store(string $root, string $term): void
{
    // As designSearch.ts: small letters, an umlaut or accent always one sign where PHP has the extension for it.
    $plain = static function (string $text): string {
        $lower = function_exists('mb_strtolower') ? mb_strtolower($text, 'UTF-8') : strtolower(str_replace("\u{0130}", "i\u{0307}", $text));
        $composed = class_exists('Normalizer') ? Normalizer::normalize($lower, Normalizer::FORM_C) : false;
        return fold_typed($composed === false ? $lower : $composed);
    };
    $needle = $plain($term);
    $projects = [];
    $folders = [];
    $truncated = false;
    $visited = 0;
    $thumbnailListings = [];

    $contains = static function (string $haystack) use ($needle, $plain): bool {
        return $needle === '' || strpos($plain($haystack), $needle) !== false;
    };

    $walk = static function (string $folder, int $depth) use (&$walk, $root, $contains, &$projects, &$folders, &$truncated, &$visited, &$thumbnailListings): void {
        if ($depth > SEARCH_DEPTH_LIMIT || $visited >= SEARCH_FOLDER_LIMIT) {
            $truncated = true;
            return;
        }
        $visited++;
        $folderKey = folder_key($root, $folder);
        foreach (@scandir($folder) ?: [] as $entry) {
            if ($entry === '.' || $entry === '..' || $entry[0] === '.') {
                continue;
            }
            if (count($projects) + count($folders) >= SEARCH_RESULT_LIMIT) {
                $truncated = true;
                return;
            }
            $full = $folder . DIRECTORY_SEPARATOR . $entry;
            $info = classify_store_entry($full);
            if ($info === null) {
                continue;
            }
            if ($info['kind'] === 'dir') {
                if ($contains($entry)) {
                    $folders[] = ['name' => $entry, 'path' => $folderKey] + @folder_summary($full, $info['mtime'] * 1000);
                }
                $walk($full, $depth + 1);
                continue;
            }
            if (!preg_match('/\.(lyl|skf)$/iD', $entry)) {
                continue;
            }
            $name = preg_replace('/\.(lyl|skf)$/iD', '', $entry);
            $stat = $info['stat'];
            // The description counts like the name, so words written into it work as tags (Discussion #2278).
            $description = read_description($folder, $entry, $stat, $thumbnailListings);
            if (!$contains($name) && ($description === '' || !$contains($description))) {
                continue;
            }
            $hasThumbnail = find_thumbnail($folder, $entry, $stat, $thumbnailListings) !== null;
            $projects[] = with_description(project_record($entry, $stat, $hasThumbnail, $folderKey), $description);
        }
    };

    $walk($root, 0);
    usort($projects, static fn(array $a, array $b): int => ($b['updatedAt'] <=> $a['updatedAt']) ?: compare_names($a['fileName'], $b['fileName']));
    usort($folders, static fn(array $a, array $b): int => compare_names($a['name'], $b['name']));
    send_json([
        'enabled'   => true,
        'search'    => $term,
        'truncated' => $truncated,
        'folders'   => array_values($folders),
        'projects'  => array_values($projects),
    ]);
}

/**
 * Every design in the store with the folder it is in, and the folders with neither a design nor a folder in them: a
 * backup takes along nothing else that may lie there (a file for a slicer, a lock). The same bounds as the
 * search; the custom shapes keep their own folder and are shapes, not designs.
 *
 * @return array{designs: list<array{folder: string, entry: string}>, emptyFolders: list<string>, truncated: bool}
 */
function store_designs(string $root): array
{
    $designs = [];
    $emptyFolders = [];
    $allFolders = [];
    $folderUpdatedAt = [];
    $truncated = false;
    $visited = 0;

    $walk = static function (string $folder, int $depth) use (&$walk, $root, &$designs, &$emptyFolders, &$allFolders, &$folderUpdatedAt, &$truncated, &$visited): ?int {
        if ($depth > SEARCH_DEPTH_LIMIT || $visited >= SEARCH_FOLDER_LIMIT) {
            $truncated = true;
            return null;
        }
        $visited++;
        $entries = array_values(array_filter(@scandir($folder) ?: [], static fn(string $entry): bool => $entry[0] !== '.'));
        if ($depth > 0) {
            $key = folder_key($root, $folder);
            $allFolders[] = $key;
        }
        $designsBefore = count($designs);
        $subfolders = [];
        $latestDesignMs = null;
        foreach ($entries as $entry) {
            $full = $folder . DIRECTORY_SEPARATOR . $entry;
            $info = classify_store_entry($full);
            if ($info === null) {
                continue;
            }
            if ($info['kind'] === 'dir') {
                if ($depth === 0 && $entry === 'Custom shapes') {
                    continue;
                }
                $subfolders[] = $entry;
                continue;
            }
            if (preg_match('/\.(lyl|skf)$/iD', $entry)) {
                $designs[] = ['folder' => $folder, 'entry' => $entry, 'stat' => $info['stat']];
                $mtimeMs = $info['stat']['mtime'] * 1000;
                if ($latestDesignMs === null || $mtimeMs > $latestDesignMs) {
                    $latestDesignMs = $mtimeMs;
                }
            }
        }
        if ($depth > 0 && $subfolders === [] && count($designs) === $designsBefore) {
            $emptyFolders[] = $key;
        }
        usort($subfolders, 'compare_names');
        foreach ($subfolders as $entry) {
            $subLatest = $walk($folder . DIRECTORY_SEPARATOR . $entry, $depth + 1);
            if ($subLatest !== null && ($latestDesignMs === null || $subLatest > $latestDesignMs)) {
                $latestDesignMs = $subLatest;
            }
        }
        if ($depth > 0 && $latestDesignMs !== null) {
            $folderUpdatedAt[$key] = $latestDesignMs;
        }
        return $latestDesignMs;
    };

    $walk($root, 0);
    return ['designs' => $designs, 'emptyFolders' => $emptyFolders, 'allFolders' => $allFolders, 'folderUpdatedAt' => $folderUpdatedAt, 'truncated' => $truncated];
}

/** What "Back up all" on the start page's server tab packs: every design with its folder, and the folders without one. */
function handle_all_designs(string $root): void
{
    $store = store_designs($root);
    $projects = [];
    $thumbnailListings = [];
    foreach ($store['designs'] as ['folder' => $folder, 'entry' => $entry, 'stat' => $stat]) {
        $hasThumbnail = find_thumbnail($folder, $entry, $stat, $thumbnailListings) !== null;
        $projects[] = project_record($entry, $stat, $hasThumbnail, folder_key($root, $folder));
    }
    send_json([
        'enabled'      => true,
        'truncated'    => $store['truncated'],
        'emptyFolders' => $store['emptyFolders'],
        'projects'     => $projects,
    ]);
}

function handle_list(string $root, string $folder, ?string $studentsRoot = null): void
{
    $projects = [];
    $folders = [];
    $thumbnailListings = [];
    // In the students' folder the path says so, so that a picture or the design is asked for there again.
    $shownPath = $studentsRoot === null
        ? folder_key($root, $folder)
        : implode('/', array_filter([STUDENTS_FOLDER, folder_key($studentsRoot, $folder)], static fn(string $part): bool => $part !== ''));
    $entries = @scandir($folder);
    clearstatcache(true, $folder);
    if ($entries === false && !is_dir($folder)) {
        // Gone just now: not an empty folder.
        fail('That folder is not on the server', 404);
    }
    $store = store_designs($root);
    $inCustomShapes = $shownPath === 'Custom shapes' || strpos($shownPath, 'Custom shapes/') === 0;
    foreach ($entries ?: [] as $entry) {
        if ($entry === '.' || $entry === '..' || $entry[0] === '.') {
            continue;
        }
        $full = $folder . DIRECTORY_SEPARATOR . $entry;
        $info = classify_store_entry($full);
        if ($info === null) {
            continue;
        }
        if ($info['kind'] === 'dir') {
            if ($studentsRoot !== null || $inCustomShapes || ($shownPath === '' && $entry === 'Custom shapes')) {
                $folders[] = ['name' => $entry] + @folder_summary($full, $info['mtime'] * 1000);
            } else {
                $childKey = folder_key($root, $full);
                $updatedAt = $store['folderUpdatedAt'][$childKey] ?? ($info['mtime'] * 1000);
                $folders[] = ['name' => $entry] + @folder_contents_count($full) + ['updatedAt' => $updatedAt];
            }
            continue;
        }
        if (!preg_match('/\.(lyl|skf)$/iD', $entry)) {
            continue;
        }
        $stat = $info['stat'];
        $hasThumbnail = find_thumbnail($folder, $entry, $stat, $thumbnailListings) !== null;
        $projects[] = with_description(project_record($entry, $stat, $hasThumbnail, $shownPath), read_description($folder, $entry, $stat, $thumbnailListings));
    }
    usort($projects, static fn(array $a, array $b): int => ($b['updatedAt'] <=> $a['updatedAt']) ?: compare_names($a['fileName'], $b['fileName']));
    usort($folders, static fn(array $a, array $b): int => compare_names($a['name'], $b['name']));
    $teacher = is_teacher();
    // At the top of a teacher's own folder, the students' folder comes first (Discussion #2536).
    if ($teacher && $shownPath === '') {
        $students = realpath(store_base_path() . DIRECTORY_SEPARATOR . STUDENTS_FOLDER);
        if ($students !== false && is_dir($students)) {
            array_unshift($folders, ['name' => STUDENTS_FOLDER] + folder_summary($students));
        }
    }
    $listing = [
        'enabled'    => true,
        'path'       => $shownPath,
    ];
    if ($teacher) {
        $listing['teacher'] = true;
    }
    if ($studentsRoot !== null) {
        $listing['readOnly'] = true;
    }
    send_json($listing + [
        // Every design in the store, not only this folder's: the number on the start page's tab.
        'total'      => count($store['designs']),
        'folders'    => array_values($folders),
        'allFolders' => $store['allFolders'],
        'projects'   => array_values($projects),
    ]);
}

/**
 * The name a new folder gets on this server. Windows knows no name with dots or blanks at the end: mkdir() fails for
 * "Parts.", and one that Node makes all the same can neither be opened nor deleted in the Explorer.
 */
function folder_name_on_disk(string $name): string
{
    return DIRECTORY_SEPARATOR === '/' ? $name : rtrim($name, '. ');
}

/** What $folder holds under $name, as it is written there: that very name first, else one that differs in case only; null when there is none. */
function name_in_folder(string $folder, string $name, ?string $except = null): ?string
{
    // A PHP without mbstring still knows the letters beyond A to Z here; U+0130 folds to i + U+0307 as in Node.
    $hasMb = function_exists('mb_strtolower');
    $folded = $hasMb ? mb_strtolower($name, 'UTF-8') : str_replace("\u{0130}", "i\u{0307}", $name);
    $pattern = $hasMb ? '' : '/^' . preg_quote($folded, '/') . '$/iuD';
    $same = static fn(string $entry): bool => $hasMb
        ? mb_strtolower($entry, 'UTF-8') === $folded
        : preg_match($pattern, str_replace("\u{0130}", "i\u{0307}", $entry)) === 1;
    $entries = array_filter(@scandir($folder) ?: [], static fn(string $entry): bool => $entry !== '.' && $entry !== '..' && $entry !== $except);
    if (in_array($name, $entries, true)) {
        return $name;
    }
    foreach ($entries as $entry) {
        if ($same($entry)) {
            return $entry;
        }
    }
    return null;
}

/** Whether $folder already holds something called $name, upper and lower case aside, other than what is called $except. */
function name_taken_in(string $folder, string $name, ?string $except = null): bool
{
    return name_in_folder($folder, $name, $except) !== null;
}

/** Creating a folder is the one write that touches no project at all. */
function handle_create_folder(string $root, string $folder, string $name): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin changes', 403);
    }
    $asked = js_trim($name);
    if (!folder_name_ok($asked)) {
        fail('That folder name is not allowed', 400);
    }
    $name = folder_name_on_disk($asked);
    $target = $folder . DIRECTORY_SEPARATOR . $name;
    // A file or symbolic link of that name is in the way as much as a folder (and is a 409 in the Node route too).
    // So is one that differs in case only: it would be one with this on Windows and in a backup. The custom shapes are found
    // by their folder's exact name, so that one is made all the same. The answer names what is there, and the page goes on in it.
    $custom = $folder === $root && $name === 'Custom shapes';
    $there = path_exists($target) ? $name : null;
    if (!$custom || $there !== null) {
        $there = name_in_folder($folder, $name) ?? $there;
    }
    if ($there !== null) {
        fail('A folder of that name is already there', 409, ['path' => folder_key($root, $folder . DIRECTORY_SEPARATOR . $there)]);
    }
    acquire_lock_in($root, folder_place($target));
    if (!@mkdir($target, 0775)) {
        clearstatcache(true, $target);
        if (path_exists($target)) {
            fail('A folder of that name is already there', 409, ['path' => folder_key($root, $target)]);
        }
        fail('The folder could not be created', 500);
    }
    send_json(['created' => true, 'path' => folder_key($root, $target)], 201);
}

/**
 * Renaming a folder. The projects inside travel with it, and so do their
 * pictures - they live in the folder, not in a register somewhere else.
 */
function handle_rename_folder(string $root, string $folder, string $name): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin changes', 403);
    }
    if ($folder === $root) {
        fail('The store folder itself cannot be renamed', 400);
    }
    // The custom shapes are found by this folder's name.
    if (dirname($folder) === $root && basename($folder) === 'Custom shapes') {
        fail('The custom shapes folder cannot be renamed', 400);
    }
    $asked = js_trim($name);
    if (!folder_name_ok($asked)) {
        fail('That folder name is not allowed', 400);
    }
    $name = folder_name_on_disk($asked);
    $parent = dirname($folder);
    $current = basename($folder);
    if ($name === $current) {
        fail('That folder is already called that', 409);
    }
    $target = $parent . DIRECTORY_SEPARATOR . $name;
    $sameFolder = hold_folder($root, $folder, $target);
    // A disk that ignores case finds the folder itself under the new name when only the spelling changes: there its
    // parent's listing says whether it is called that already.
    // On one that does not, a second folder that differs in case only would be one with this on Windows and in a backup.
    if ($sameFolder ? in_array($name, @scandir($parent) ?: [], true) : path_exists($target) || name_taken_in($parent, $name, $current)) {
        fail('A folder of that name is already there', 409);
    }
    relocate_folder($folder, $target, 'The folder could not be renamed');
    send_json([
        'renamed' => true,
        'from'    => folder_key($root, $folder),
        'path'    => folder_key($root, $target),
    ]);
}

/**
 * Moving a folder into another folder (Discussion #2641). Designs, pictures
 * and descriptions live inside the directory and travel with it.
 */
function handle_move_folder(string $root, string $folder, string $requestedTarget): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin changes', 403);
    }
    if ($folder === $root) {
        fail('The store folder itself cannot be moved', 400);
    }
    // The custom shapes are found by this folder's name.
    if (dirname($folder) === $root && basename($folder) === 'Custom shapes') {
        fail('The custom shapes folder cannot be moved', 400);
    }
    $target = resolve_folder($root, $requestedTarget);
    if ($target === $folder || strpos($target, $folder . DIRECTORY_SEPARATOR) === 0) {
        fail('A folder cannot be moved into itself', 400);
    }
    if (dirname($folder) === $target) {
        fail('That folder is already in this folder', 409);
    }
    $name = basename($folder);
    $destination = $target . DIRECTORY_SEPARATOR . $name;
    hold_folder($root, $folder, $destination);
    if (path_exists($destination) || name_taken_in($target, $name)) {
        fail('A folder of that name is already there', 409);
    }
    relocate_folder($folder, $destination, 'The folder could not be moved');
    send_json([
        'moved' => true,
        'from'  => folder_key($root, $folder),
        'path'  => folder_key($root, $destination),
    ]);
}

/**
 * A plain file, opened, and the size and the time of the very file that is open; null when there is none. Asked by its
 * path first and opened afterwards, a save in between gave the new design under the length and the revision of the old.
 */
function open_regular_file(string $path): ?array
{
    if (regular_file_stat($path) === null) {
        return null;
    }
    $handle = @fopen($path, 'rb');
    if ($handle === false) {
        return null;
    }
    $stat = fstat($handle);
    if ($stat === false || ($stat['mode'] & 0170000) !== 0100000) {
        fclose($handle);
        return null;
    }
    return [$handle, ['size' => (int) $stat['size'], 'mtime' => (int) $stat['mtime']]];
}

/**
 * Streams an open file to the client in small chunks with output buffering cleared,
 * ensuring constant low memory usage (~64 KB) and immediate TTFB even for large files.
 */
function stream_file($handle): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') {
        fclose($handle);
        return;
    }
    while (ob_get_level()) {
        ob_end_clean();
    }
    if (function_exists('ini_set')) {
        @ini_set('zlib.output_compression', 'Off');
    }
    if (function_exists('set_time_limit')) {
        @set_time_limit(0);
    }

    fpassthru($handle);
    fclose($handle);
}

function handle_download(string $root, string $folder, string $requested): void
{
    $fileName = existing_project_file_name($requested);
    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if ($fileName !== $requested || is_hidden_windows_alias($filePath)) {
        fail('Invalid shared project name', 400);
    }

    if (($_GET['thumbnail'] ?? '') === '1') {
        $stat = regular_file_stat($filePath);
        if ($stat === null) {
            fail('Shared project was not found', 404);
        }
        $revision = revision_for($stat);
        $requestedRevision = $_GET['v'] ?? '';
        if ($requestedRevision !== '' && $requestedRevision !== $revision) {
            fail('Shared project thumbnail revision is stale', 404);
        }
        $imagePath = find_thumbnail($folder, $fileName, $stat);
        $image = $imagePath === null ? null : open_regular_file($imagePath);
        if ($image === null) {
            fail('Shared project thumbnail was not found', 404);
        }
        [$imageHandle, $imageStat] = $image;
        header('Content-Type: image/png');
        header('X-Content-Type-Options: nosniff');
        // A picture found by size only (#1874) may be replaced by the exact one once the sync program has
        // brought it, under the same address - so the browser must not keep that one for a year.
        $exactPicture = $imagePath === thumbnail_path($folder, $fileName, $revision);
        header('Cache-Control: ' . ($exactPicture ? 'private, max-age=31536000, immutable' : 'no-store'));
        header('ETag: "' . $revision . '"');
        header('Content-Length: ' . (string) $imageStat['size']);
        stream_file($imageHandle);
        exit;
    }

    // Not opened at once: it may have come, or have been replaced, in that very moment.
    for ($try = 1; ($file = open_regular_file($filePath)) === null; $try++) {
        clearstatcache(true, $filePath);
        if (regular_file_stat($filePath) === null) {
            fail('Shared project was not found', 404);
        }
        if ($try >= 5) {
            // It is there and may not be read: said as the Node route says it.
            fail('Could not read shared projects', 500);
        }
        usleep(20000);
    }
    [$handle, $stat] = $file;
    $revision = revision_for($stat);
    header('Content-Type: ' . LYL_MEDIA_TYPE);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    header('ETag: "' . $revision . '"');
    header('Content-Length: ' . (string) $stat['size']);
    header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($fileName));
    stream_file($handle);
    exit;
}

/**
 * What PHP's upload error code means, in words the person at the server can act on (#588): a limit
 * says which setting to raise and what it stands at, instead of "did not arrive completely".
 */
function upload_error_message(int $code, string $what): string
{
    switch ($code) {
        case UPLOAD_ERR_INI_SIZE:
            return $what . ' is larger than upload_max_filesize allows here (' . ini_get('upload_max_filesize') . '). Raise upload_max_filesize and post_max_size (now ' . ini_get('post_max_size') . ') in php.ini.';
        case UPLOAD_ERR_FORM_SIZE:
            return $what . ' is larger than the form allows.';
        case UPLOAD_ERR_PARTIAL:
            return $what . ' arrived only in part. Try again; if it keeps failing, check max_execution_time and max_input_time in php.ini.';
        case UPLOAD_ERR_NO_FILE:
            return $what . ' did not arrive.';
        case UPLOAD_ERR_NO_TMP_DIR:
            return 'The server has no temporary folder for uploads (upload_tmp_dir in php.ini).';
        case UPLOAD_ERR_CANT_WRITE:
            return 'The server could not write ' . $what . ' to disk. Check the free space and the rights of its temporary folder.';
        default:
            return $what . ' could not be received (PHP upload error ' . $code . ').';
    }
}

function ini_size_bytes(string $value): int
{
    $trimmed = trim($value);
    if ($trimmed === '' || $trimmed === '0') {
        return 0;
    }
    $number = (int) $trimmed;
    if ($number <= 0) {
        return 0;
    }
    $unit = strtolower(substr($trimmed, -1));
    if ($unit === 'g') {
        return $number * 1024 * 1024 * 1024;
    }
    if ($unit === 'm') {
        return $number * 1024 * 1024;
    }
    if ($unit === 'k') {
        return $number * 1024;
    }
    return $number;
}

function exceeds_post_max_size(int $declaredLength): bool
{
    if ($declaredLength <= 0) {
        return false;
    }
    $limit = ini_size_bytes((string) ini_get('post_max_size'));
    return $limit > 0 && $declaredLength > $limit;
}

function handle_save(string $root, string $folder): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin saves', 403);
    }

    $thumbnailBytes = null;
    $description = '';
    $uploaded = isset($_FILES['project']);
    if ($uploaded) {
        if (!is_int($_FILES['project']['error'] ?? null) || !is_string($_FILES['project']['tmp_name'] ?? null)) {
            fail('Invalid request parameter', 400);
        }
        if ($_FILES['project']['error'] !== UPLOAD_ERR_OK) {
            $code = (int) $_FILES['project']['error'];
            fail(upload_error_message($code, 'The project'), in_array($code, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 413 : 400);
        }
        $receivedPath = received_file((string) $_FILES['project']['tmp_name'], MAX_PROJECT_BYTES);
        $description = isset($_POST['description']) && is_string($_POST['description'])
            ? normalize_description($_POST['description'])
            : '';
        // A design without a picture may still come with its description.
        $withPicture = isset($_FILES['thumbnail']);
        if (!$withPicture && $description === '') {
            fail('Shared project upload is missing its thumbnail', 400);
        }
        if ($withPicture && (!is_int($_FILES['thumbnail']['error'] ?? null) || !is_string($_FILES['thumbnail']['tmp_name'] ?? null))) {
            fail('Invalid request parameter', 400);
        }
        if ($withPicture && $_FILES['thumbnail']['error'] !== UPLOAD_ERR_OK) {
            $code = (int) $_FILES['thumbnail']['error'];
            fail(upload_error_message($code, 'The thumbnail'), in_array($code, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 413 : 400);
        }
        if ($withPicture) {
            // Checked where it lies, before it is read into memory.
            if (file_size_of((string) $_FILES['thumbnail']['tmp_name']) > MAX_THUMBNAIL_BYTES) {
                fail('Shared project thumbnail exceeds the 5 MB size limit', 413);
            }
            $thumbnailBytes = (string) file_get_contents($_FILES['thumbnail']['tmp_name']);
            if (!is_png($thumbnailBytes)) {
                fail('Shared project thumbnail must be a PNG image', 400);
            }
        }
    } else {
        $receivedPath = received_file(null, MAX_PROJECT_BYTES);
    }
    $receivedBytes = file_size_of($receivedPath);

    // PHP does not take a form apart when it is larger than post_max_size: $_FILES is empty then for a reason that
    // has nothing to do with the file, and what php://input gives is nothing or the whole form, never a design.
    $declaredLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if (exceeds_post_max_size($declaredLength) && empty($_FILES) && empty($_POST) && ($receivedBytes === 0 || stripos((string) ($_SERVER['CONTENT_TYPE'] ?? ''), 'multipart/form-data') === 0)) {
        fail('The upload was larger than this server accepts (post_max_size is ' . ini_get('post_max_size') . '). Raise post_max_size and upload_max_filesize in php.ini.', 413);
    }
    if ($receivedBytes === 0) {
        fail('The project upload was empty', 400);
    }
    if ($receivedBytes > MAX_PROJECT_BYTES) {
        fail('.lyl file exceeds the shared storage size limit', 413);
    }
    if (!looks_like_lyl($receivedPath)) {
        fail('That is not a .lyl project package', 400);
    }

    // Without a name in the request the design is called what it says itself, as in the Node route.
    $requestedFileName = (string) ($_GET['fileName'] ?? packaged_project_name($receivedPath));
    $fileName = safe_project_file_name($requestedFileName);
    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if (is_hidden_windows_alias($filePath)) {
        fail('Invalid shared project name', 400);
    }
    $lock = acquire_lock_in($root, $filePath);

    $currentStat = regular_file_stat($filePath);
    $currentOccupied = $currentStat === null && path_exists($filePath);
    $currentRevision = $currentStat === null ? null : revision_for($currentStat);
    $expectedRevision = unquote_etag($_SERVER['HTTP_IF_MATCH'] ?? null);
    $createOnly = ($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === '*';

    // A project saved before the rename is an .skf, and saving writes .lyl: saving it back replaces the .skf by an
    // .lyl of the same name, checked against the .skf's revision (as route.ts; Antigravity round 32).
    // The same for a design whose name holds a wide space from before those counted as spaces: it is opened under
    // that name and saved back under the name written today, checked against the revision of the one opened.
    $nameOnDisk = existing_project_file_name($requestedFileName);
    $savedBefore = preg_match('/\.skf$/iD', js_trim($requestedFileName)) === 1
        || ($nameOnDisk === $requestedFileName && $nameOnDisk !== $fileName);
    // "Box.LYL" is saved back as "Box.lyl". A file system that ignores case finds the same file under both names: then
    // it is written over like any other, with one lock, and nothing is removed afterwards - that would be the design
    // just saved.
    $otherSpelling = $nameOnDisk === $requestedFileName && $nameOnDisk !== $fileName
        && is_the_locked_file($lock, $folder . DIRECTORY_SEPARATOR . $nameOnDisk);
    $legacyFileName = $expectedRevision !== null && $savedBefore && !$otherSpelling ? $nameOnDisk : '';
    $legacyPath = $legacyFileName === '' ? '' : $folder . DIRECTORY_SEPARATOR . $legacyFileName;
    if ($legacyPath !== '' && is_hidden_windows_alias($legacyPath)) {
        fail('Invalid shared project name', 400);
    }
    if ($legacyPath !== '') {
        acquire_lock($legacyPath);
    }
    $legacyStat = $legacyPath === '' ? null : regular_file_stat($legacyPath);
    if ($legacyStat !== null) {
        $legacyRevision = revision_for($legacyStat);
        if ($expectedRevision !== $legacyRevision) {
            fail('The shared project changed after you opened it. Reload it or save under a different name.', 409, ['currentRevision' => $legacyRevision]);
        }
        // An .lyl of that name beside it (or a directory or symbolic link occupying that path) must not be written over.
        if ($currentStat !== null || $currentOccupied) {
            fail('A project of that name is already in this folder. Save it under a different name.', 409);
        }
    } else {
        if ($currentOccupied) {
            fail('A project of that name is already in this folder. Save it under a different name.', 409);
        }
        if ($currentStat !== null && ($createOnly || $expectedRevision === null || $expectedRevision !== $currentRevision)) {
            fail('The shared project changed after you opened it. Reload it or save under a different name.', 409, ['currentRevision' => $currentRevision]);
        }
        if ($currentStat === null && $expectedRevision !== null) {
            fail('The shared project no longer exists. Save it under a different name.', 409);
        }
    }

    $temporaryPath = $folder . DIRECTORY_SEPARATOR . temporary_name($fileName);
    cleanup_later($temporaryPath);
    if (!move_received_file($receivedPath, $temporaryPath, $uploaded)) {
        fail('The store folder is not writable by the web server', 500);
    }
    $pendingStat = regular_file_stat($temporaryPath);
    $savedRevision = $pendingStat === null ? '' : revision_for($pendingStat);

    $thumbnailWritten = false;
    if ($thumbnailBytes !== null) {
        make_picture_folder($folder);
        // Written beside its place first and moved there only once the project is: written straight onto its name,
        // a failed move in the same second at the same size took away the picture the project already had
        // (Antigravity round 33). Removed again unless the project below makes it into place.
        $temporaryThumbnail = $folder . DIRECTORY_SEPARATOR . THUMBNAILS_DIRECTORY . DIRECTORY_SEPARATOR . temporary_name($fileName);
        cleanup_later($temporaryThumbnail);
        // A picture that could not be written (the folder belongs to someone else) is not announced below:
        // the design is saved without one instead of showing a broken picture.
        $thumbnailWritten = @file_put_contents($temporaryThumbnail, $thumbnailBytes) !== false;
    }

    put_in_place($temporaryPath, $filePath, $currentRevision);
    cleanup_now($temporaryPath);
    if ($otherSpelling) {
        // Replacing a file can leave it the spelling it had; the list and the pictures go by the name answered below.
        if (!in_array($fileName, scandir($folder) ?: [], true)) {
            @rename($folder . DIRECTORY_SEPARATOR . $nameOnDisk, $filePath);
        }
        // Before the new picture is put in place, which may be found under the old spelling as well.
        remove_thumbnails($folder, $nameOnDisk);
    }
    if ($thumbnailBytes !== null && $thumbnailWritten) {
        $thumbnailWritten = @rename($temporaryThumbnail, thumbnail_path($folder, $fileName, $savedRevision));
        if ($thumbnailWritten) cleanup_now($temporaryThumbnail);
    }
    if ($legacyStat !== null) {
        // The .lyl holds it now: the .skf goes, with its pictures and description.
        remove_replaced_file($folder, $legacyFileName, $legacyStat);
    }

    $savedStat = regular_file_stat($filePath);
    if ($savedStat === null) {
        fail('The project vanished right after it was written', 500);
    }
    // Two saves of the same byte size within the same whole second keep the identical revision; advance mtime so
    // another client's stale If-Match cannot silently overwrite the save that just landed.
    if ($currentStat !== null && $savedStat['size'] === $currentStat['size'] && $savedStat['mtime'] <= $currentStat['mtime']) {
        @touch($filePath, $currentStat['mtime'] + 1);
        clearstatcache(true, $filePath);
        $bumpedStat = regular_file_stat($filePath);
        if ($bumpedStat !== null) {
            $savedStat = $bumpedStat;
        }
    }
    // Moving the file can change its modification time, so the thumbnail is
    // named after the revision the project ended up with.
    $finalRevision = revision_for($savedStat);
    if ($thumbnailWritten && $finalRevision !== $savedRevision) {
        @rename(thumbnail_path($folder, $fileName, $savedRevision), thumbnail_path($folder, $fileName, $finalRevision));
    }
    // Every picture of the contents that were just replaced goes, also one that another computer wrote under
    // its own time (#1874). The name the new picture was first written under is kept as well: if the rename
    // above failed, that is where it still is, and it is found there by its size.
    remove_thumbnails($folder, $fileName, $thumbnailWritten ? [$finalRevision, $savedRevision] : []);

    // Also one written under this very name before: the save says what the description is now.
    @unlink(description_path($folder, $fileName, $savedRevision));
    @unlink(description_path($folder, $fileName, $finalRevision));
    if ($description !== '') {
        make_picture_folder($folder);
        if (@file_put_contents(description_path($folder, $fileName, $finalRevision), $description) === false) {
            $description = '';
        }
    }
    remove_dead_uploads($folder, $fileName);

    $record = with_description(project_record($fileName, $savedStat, $thumbnailWritten, folder_key($root, $folder)), $description);
    send_json(['project' => $record], $currentStat === null && $legacyStat === null ? 201 : 200, ['ETag' => '"' . $record['revision'] . '"']);
}

/** The name an export is written under: a clean stem and one of the known extensions, or null. */
function export_file_name(string $requested): ?string
{
    if (preg_match('/\.([a-z0-9]+)$/iD', $requested, $match) !== 1) {
        return null;
    }
    $extension = strtolower($match[1]);
    if (!in_array($extension, EXPORT_FILE_EXTENSIONS, true)) {
        return null;
    }
    $stem = substr($requested, 0, -(strlen($extension) + 1));
    $stem = basename($stem);
    $stem = preg_replace('/[<>:"\/\\\\|?*\x00-\x1f]/', '_', $stem);
    $stem = js_collapse_whitespace($stem);
    $stem = ltrim(js_trim($stem), '. ');
    // As in project_stem: the cut can fall right behind a blank.
    $stem = js_trim(first_characters($stem, 115));
    return ($stem === '' ? 'Untitled export' : without_page_ending($stem)) . '.' . $extension;
}

/**
 * Whether an export file is what its name says and nothing a browser could run (GHSA-wj5x-5r5v-89r3).
 * The guard file keeps the folder from being served, but many servers never read it (Debian's Apache
 * ignores .htaccess under /var/www, nginx always does), so the bytes are checked as well: an SVG may hold
 * only plain drawing elements - what layerling's own SVG, drawing and section exports write - and no
 * event handler, link, script URL or DOCTYPE; the binary formats must start with their signature, STEP
 * with its header; STL, OBJ and DXF may not start with a tag, so a server that sends no type for them
 * cannot have the browser take them for a web page.
 */
function export_bytes_acceptable(string $extension, string $bytes): bool
{
    // A browser that guesses the kind of a file skips a form feed as it skips a blank.
    $head = ltrim(substr($bytes, 0, 4096), "\xEF\xBB\xBF \t\r\n\f\v\0");
    switch ($extension) {
        case 'png':
            return strncmp($bytes, "\x89PNG\r\n\x1a\n", 8) === 0;
        case 'pdf':
            return strncmp($bytes, '%PDF-', 5) === 0;
        case '3mf':
            return strncmp($bytes, "PK\x03\x04", 4) === 0;
        case 'step':
        case 'stp':
            return strncmp($head, 'ISO-10303-21', 12) === 0;
        case 'svg':
            return svg_is_plain_drawing($bytes);
        default:
            return $head !== '' && $head[0] !== '<';
    }
}

/** An SVG made only of shapes, text and their descriptions, with nothing in it that runs or loads. */
function svg_is_plain_drawing(string $svg): bool
{
    // XML knows no control characters but tab and line ends. An escape character among them can change the letters after
    // it, by the encoding the file names, so that a browser reads something else than what is checked here.
    if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $svg) !== 0 || preg_match('//u', $svg) !== 1) {
        return false;
    }
    if (preg_match('/<!DOCTYPE|<!ENTITY|<\?(?!xml[\s?])|javascript\s*+:|(?:^|[\s\/"\'>])(?:on[a-z]++|style)\s*+=|href\s*+=|url\s*+\(/iu', $svg) !== 0) {
        return false;
    }
    // A name may hold any letter in XML ("<é:script>", "<gé:script>"), and the list below only reads those from A to Z.
    if (preg_match('/<(?:[^A-Za-z_\/!? \t\r\n]|[A-Za-z_][\w:.\-]*+[^\w:.\-\/> \t\r\n])/', $svg) !== 0) {
        return false;
    }
    $allowed = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'title', 'desc', 'metadata'];
    if (preg_match_all('/<\s*+([A-Za-z_][\w:.\-]*+)/', $svg, $tags) === false) {
        return false;
    }
    foreach ($tags[1] as $tag) {
        if (!in_array(strtolower($tag), $allowed, true)) {
            return false;
        }
    }
    return in_array('svg', array_map('strtolower', $tags[1]), true);
}

/**
 * An export file - STL, 3MF, OBJ, STEP, SVG, DXF, PNG or PDF - written into a folder of the store (#779), so a
 * slicer that shares the folder can open it. It is no project: the list does not show it. A file of that
 * name is replaced only when the request says so (overwrite=1); otherwise the answer is 409 with `exists`.
 */
function handle_save_export(string $root, string $folder, string $requested): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin saves', 403);
    }
    $fileName = export_file_name($requested);
    if ($fileName === null) {
        fail('That file type cannot be saved on the server', 400);
    }
    $extension = strtolower((string) pathinfo($fileName, PATHINFO_EXTENSION));
    // An SVG is read whole, it is checked tag by tag; every other kind only needs its first bytes. Stop reading past
    // the SVG limit right away instead of spooling up to 512 MB into the temporary folder first.
    $maxBytes = $extension === 'svg' ? MAX_SVG_EXPORT_BYTES : MAX_PROJECT_BYTES;
    $declaredLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    $receivedPath = received_file(null, $maxBytes);
    $receivedBytes = file_size_of($receivedPath);
    if (exceeds_post_max_size($declaredLength) && $receivedBytes === 0) {
        fail('The upload was larger than this server accepts (post_max_size is ' . ini_get('post_max_size') . '). Raise post_max_size in php.ini.', 413);
    }
    if ($receivedBytes === 0) {
        fail('The file was empty', 400);
    }
    if ($extension === 'svg' && $receivedBytes > MAX_SVG_EXPORT_BYTES) {
        fail('The SVG exceeds the 32 MB size limit for drawings', 413);
    }
    if ($receivedBytes > MAX_PROJECT_BYTES) {
        fail('The file exceeds the shared storage size limit', 413);
    }
    $checked = $extension === 'svg' ? (string) file_get_contents($receivedPath) : file_head($receivedPath);
    if (!export_bytes_acceptable($extension, $checked)) {
        fail('That is not a ' . strtoupper($extension) . ' file layerling would write', 400);
    }

    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if (is_hidden_windows_alias($filePath)) {
        fail($fileName . ' is already in that folder', 409);
    }
    acquire_lock_in($root, $filePath);
    $exists = regular_file_stat($filePath) !== null;
    if (!$exists && path_exists($filePath)) {
        fail($fileName . ' is already in that folder', 409);
    }
    if ($exists && ($_GET['overwrite'] ?? '') !== '1') {
        fail($fileName . ' is already in that folder', 409, ['exists' => true, 'fileName' => $fileName]);
    }
    $temporaryPath = $folder . DIRECTORY_SEPARATOR . temporary_name($fileName);
    cleanup_later($temporaryPath);
    if (!move_received_file($receivedPath, $temporaryPath, false)) {
        fail('The store folder is not writable by the web server', 500);
    }
    if (!@rename($temporaryPath, $filePath)) {
        fail('The finished file could not be moved into place', 500);
    }
    cleanup_now($temporaryPath);
    $savedStat = regular_file_stat($filePath);
    send_json(
        ['file' => ['fileName' => $fileName, 'path' => folder_key($root, $folder), 'size' => $savedStat === null ? $receivedBytes : $savedStat['size']]],
        $exists ? 200 : 201
    );
}

/**
 * The settings kept for every browser that uses this store: what "Make default" saved, so a new
 * design starts with it even after the browser forgot it. One JSON file in a hidden folder - a
 * listing skips names that begin with a dot - under a name taken from a fixed list, never from the
 * request. Only checked to be a JSON object; the app makes sense of the values, as in route.ts.
 */
const SETTINGS_DIRECTORY = '.settings';
const SETTINGS_NAMES = ['default'];
const MAX_SETTINGS_BYTES = 256 * 1024;

function settings_path(string $root, string $requested): string
{
    if (!in_array($requested, SETTINGS_NAMES, true)) {
        fail('Unknown settings', 400);
    }
    return $root . DIRECTORY_SEPARATOR . SETTINGS_DIRECTORY . DIRECTORY_SEPARATOR . $requested . '.json';
}

function handle_read_settings(string $root, string $requested): void
{
    $filePath = settings_path($root, $requested);
    $settings = null;
    if (regular_file_stat($filePath) !== null) {
        $decoded = json_decode((string) file_get_contents($filePath));
        if ($decoded instanceof stdClass) {
            $settings = $decoded;
        }
    }
    send_json(['enabled' => true, 'settings' => $settings]);
}

function handle_save_settings(string $root, string $requested): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin saves', 403);
    }
    $filePath = settings_path($root, $requested);
    // One byte more than the limit at most: enough to tell it is too large.
    $text = (string) file_get_contents('php://input', false, null, 0, MAX_SETTINGS_BYTES + 1);
    if (strlen($text) > MAX_SETTINGS_BYTES) {
        fail('The settings are too large', 413);
    }
    $decoded = json_decode($text);
    if (!($decoded instanceof stdClass)) {
        fail('The settings are not JSON', 400);
    }
    $folder = dirname($filePath);
    if (!is_dir($folder) && !@mkdir($folder, 0775, true)) {
        clearstatcache(true, $folder);
        if (!is_dir($folder)) {
            fail('The store folder is not writable by the web server', 500);
        }
    }
    $temporaryPath = $folder . DIRECTORY_SEPARATOR . '.' . $requested . '.' . bin2hex(random_bytes(8)) . '.tmp';
    cleanup_later($temporaryPath);
    // A number past what JSON can write (1e999) is written as 0 and broken UTF-8 replaced, as nothing at all
    // would otherwise be stored over the settings and reported as saved.
    $encoded = json_encode($decoded, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR);
    if ($encoded === false || $encoded === '' || $encoded === 'null') {
        fail('The settings are not JSON', 400);
    }
    if (file_put_contents($temporaryPath, $encoded) === false) {
        fail('The store folder is not writable by the web server', 500);
    }
    if (!@rename($temporaryPath, $filePath)) {
        fail('The settings could not be moved into place', 500);
    }
    cleanup_now($temporaryPath);
    send_json(['saved' => true]);
}

/**
 * Removing a folder. An empty one goes without further ado; one that still
 * holds something needs `recursive=1`, so a request that lost its way cannot
 * take a tree of projects with it.
 */
function handle_delete_folder(string $root, string $folder, bool $recursive): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin deletes', 403);
    }
    if ($folder === $root) {
        fail('The store folder itself cannot be removed', 400);
    }
    if (dirname($folder) === $root && basename($folder) === 'Custom shapes') {
        fail('The custom shapes folder cannot be removed', 400);
    }
    hold_folder($root, $folder);
    $counts = folder_contents_count($folder);
    if (!$recursive && ($counts['projects'] > 0 || $counts['folders'] > 0 || $counts['files'] > 0)) {
        fail('That folder is not empty', 409, $counts);
    }
    if (!remove_folder_tree($folder, !$recursive)) {
        fail('The folder could not be removed', 500);
    }
    send_json(['deleted' => true, 'path' => folder_key($root, $folder)] + $counts);
}

function handle_delete(string $root, string $folder): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin deletes', 403);
    }
    $requested = (string) ($_GET['fileName'] ?? '');
    if ($requested === '') {
        fail('Shared project name is required', 400);
    }
    $fileName = existing_project_file_name($requested);
    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if ($fileName !== $requested || is_hidden_windows_alias($filePath)) {
        fail('Invalid shared project name', 400);
    }

    acquire_lock_in($root, $filePath);

    $currentStat = regular_file_stat($filePath);
    if ($currentStat === null) {
        fail('Shared project was not found', 404);
    }
    $currentRevision = revision_for($currentStat);
    $expectedRevision = unquote_etag($_SERVER['HTTP_IF_MATCH'] ?? null);
    if ($expectedRevision === null) {
        fail('Reload shared projects before deleting so the current revision can be verified', 428, ['currentRevision' => $currentRevision]);
    }
    if ($expectedRevision !== $currentRevision) {
        fail('The shared project changed after you loaded it. Refresh the shared projects list and try again.', 409, ['currentRevision' => $currentRevision]);
    }
    if (!@unlink($filePath)) {
        fail('The project could not be removed', 500);
    }
    remove_thumbnails($folder, $fileName);
    remove_dead_uploads($folder, $fileName);
    send_json(['deleted' => true, 'fileName' => $fileName]);
}

/**
 * Moving a project into another folder.
 *
 * Only the file and its picture travel; nothing is rewritten. rename() keeps
 * the modification time, so size and mtime - and with them the revision the
 * browser holds - survive the move, and the thumbnail keeps its name.
 */
function handle_move(string $root, string $folder, string $requestedTarget): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin changes', 403);
    }
    $requested = (string) ($_GET['fileName'] ?? '');
    if ($requested === '') {
        fail('Shared project name is required', 400);
    }
    $fileName = existing_project_file_name($requested);
    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if ($fileName !== $requested || is_hidden_windows_alias($filePath)) {
        fail('Invalid shared project name', 400);
    }

    $target = resolve_folder($root, $requestedTarget);
    if ($target === $folder) {
        fail('That project is already in this folder', 409);
    }

    acquire_lock_in($root, $filePath);

    $currentStat = regular_file_stat($filePath);
    if ($currentStat === null) {
        fail('Shared project was not found', 404);
    }
    $currentRevision = revision_for($currentStat);
    $expectedRevision = unquote_etag($_SERVER['HTTP_IF_MATCH'] ?? null);
    if ($expectedRevision === null) {
        fail('Reload shared projects before moving so the current revision can be verified', 428, ['currentRevision' => $currentRevision]);
    }
    if ($expectedRevision !== $currentRevision) {
        fail('The shared project changed after you loaded it. Refresh the shared projects list and try again.', 409, ['currentRevision' => $currentRevision]);
    }

    $targetPath = $target . DIRECTORY_SEPARATOR . $fileName;
    // The target name is locked before it is asked for, as the Node route does: a save under that name could
    // otherwise land between the question and the rename, and be overwritten by it.
    acquire_lock_in($root, $targetPath);
    if (path_exists($targetPath)) {
        fail('A project of that name is already in that folder', 409);
    }
    if (!@rename($filePath, $targetPath)) {
        fail('The project could not be moved', 500);
    }

    $movedStat = regular_file_stat($targetPath);
    if ($movedStat === null) {
        fail('The project vanished right after it was moved', 500);
    }
    $movedRevision = revision_for($movedStat);
    // What a design of this name left in the target folder, deleted outside the app, is not this one's
    // (clear before moving the source picture and description, or a stale .txt at the same revision would stay).
    remove_thumbnails($target, $fileName);
    [$hasThumbnail, $description] = carry_pictures($folder, $fileName, $currentStat, $target, $fileName, $movedRevision);

    $record = with_description(project_record($fileName, $movedStat, $hasThumbnail, folder_key($root, $target)), $description);
    send_json([
        'project'   => $record,
        'movedFrom' => folder_key($root, $folder),
    ], 200, ['ETag' => '"' . $record['revision'] . '"']);
}

/**
 * Giving a project another file name inside its own folder (#265): the file is renamed, its picture
 * goes with it, and nothing else changes - the revision stays the file's own, the bytes stay as they are.
 */
function handle_rename_file(string $root, string $folder, string $requestedName): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin changes', 403);
    }
    $requested = (string) ($_GET['fileName'] ?? '');
    if ($requested === '') {
        fail('Shared project name is required', 400);
    }
    $fileName = existing_project_file_name($requested);
    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if ($fileName !== $requested || is_hidden_windows_alias($filePath)) {
        fail('Invalid shared project name', 400);
    }

    $newFileName = safe_project_file_name($requestedName);
    if ($newFileName === $fileName) {
        fail('The project already has that name', 409);
    }

    $newPath = $folder . DIRECTORY_SEPARATOR . $newFileName;
    $sourceLock = acquire_lock_in($root, $filePath);

    $currentStat = regular_file_stat($filePath);
    if ($currentStat === null) {
        fail('Shared project was not found', 404);
    }
    $currentRevision = revision_for($currentStat);
    $expectedRevision = unquote_etag($_SERVER['HTTP_IF_MATCH'] ?? null);
    if ($expectedRevision === null) {
        fail('Reload shared projects before renaming so the current revision can be verified', 428, ['currentRevision' => $currentRevision]);
    }
    if ($expectedRevision !== $currentRevision) {
        fail('The shared project changed after you loaded it. Refresh the shared projects list and try again.', 409, ['currentRevision' => $currentRevision]);
    }
    // Only the spelling changes ("box" to "Box"): a file system that ignores
    // case finds the file itself under the new name, and its lock under the new
    // name's lock, and answered "being changed by someone else" every time. One
    // that minds case may hold a second file of exactly that name, which
    // rename() would overwrite without a word - so the lock decides, not the
    // question whether the name is found.
    $sameFile = is_the_locked_file($sourceLock, $newPath);
    if ($sameFile) {
        // Asked for under another spelling than its own: it already is called that.
        if (in_array($newFileName, @scandir($folder) ?: [], true)) {
            fail('A project of that name is already in this folder', 409);
        }
    } else {
        // Locked before it is asked for, so a save under the new name cannot slip in between.
        acquire_lock($newPath);
        if (path_exists($newPath)) {
            fail('A project of that name is already in this folder', 409);
        }
    }
    if (!@rename($filePath, $newPath)) {
        fail('The project could not be renamed', 500);
    }

    $renamedStat = regular_file_stat($newPath);
    if ($renamedStat === null) {
        fail('The project vanished right after it was renamed', 500);
    }
    $renamedRevision = revision_for($renamedStat);
    // What a design of the new name left here, deleted outside the app, is not this one's: pictures are also found by
    // size, so an old one could show for it (as moving does, Antigravity round 34).
    if (!$sameFile) {
        remove_thumbnails($folder, $newFileName);
    }
    [$hasThumbnail, $description] = carry_pictures($folder, $fileName, $currentStat, $folder, $newFileName, $renamedRevision, false, $sameFile);

    $record = with_description(project_record($newFileName, $renamedStat, $hasThumbnail, folder_key($root, $folder)), $description);
    send_json([
        'project'     => $record,
        'renamedFrom' => $fileName,
    ], 200, ['ETag' => '"' . $record['revision'] . '"']);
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
function handle_copy(string $root, string $folder, string $requestedName): void
{
    if (!same_origin()) {
        fail('Shared projects only accept same-origin changes', 403);
    }
    $requested = (string) ($_GET['fileName'] ?? '');
    if ($requested === '') {
        fail('Shared project name is required', 400);
    }
    $fileName = existing_project_file_name($requested);
    $filePath = $folder . DIRECTORY_SEPARATOR . $fileName;
    if ($fileName !== $requested || is_hidden_windows_alias($filePath)) {
        fail('Invalid shared project name', 400);
    }

    $copyFileName = safe_project_file_name($requestedName);
    if ($copyFileName === $fileName) {
        fail('The copy needs a name of its own', 409);
    }

    $sourceLock = acquire_lock_in($root, $filePath);

    $currentStat = regular_file_stat($filePath);
    if ($currentStat === null) {
        fail('Shared project was not found', 404);
    }
    $currentRevision = revision_for($currentStat);
    $expectedRevision = unquote_etag($_SERVER['HTTP_IF_MATCH'] ?? null);
    if ($expectedRevision === null) {
        fail('Reload shared projects before duplicating so the current revision can be verified', 428, ['currentRevision' => $currentRevision]);
    }
    if ($expectedRevision !== $currentRevision) {
        fail('The shared project changed after you loaded it. Refresh the shared projects list and try again.', 409, ['currentRevision' => $currentRevision]);
    }

    $copyPath = $folder . DIRECTORY_SEPARATOR . $copyFileName;
    // Only the spelling differs ("box" to "Box", or an umlaut in one sign or in two): a disk that takes both for one
    // finds the original under the copy's name, and its lock under the copy's lock, and answered "being changed by
    // someone else" (Antigravity round 37). There the original itself has the name; others go on as for any other name.
    if (is_the_locked_file($sourceLock, $copyPath)) {
        fail('A project of that name is already in that folder', 409);
    }
    // The lock is taken before the question, so a save under the same name cannot
    // slip in between the question below and the write after it.
    acquire_lock($copyPath);
    if (path_exists($copyPath)) {
        fail('A project of that name is already in that folder', 409);
    }
    // Copied beside it under a hidden name and put in place in one step, as a save is: a list read while a large
    // design is being copied does not show half of it, and a copy that breaks off (a full disk) leaves nothing behind.
    $copyTemporary = $folder . DIRECTORY_SEPARATOR . temporary_name($copyFileName);
    // A copy cut off by the time limit is taken away when the request ends, as a half-written upload is.
    cleanup_later($copyTemporary);
    $copied = @copy($filePath, $copyTemporary);
    // Made from outside while a large design was being copied: not overwritten, as in the Node route. link() fails on
    // it, where rename() would replace it; a disk or a host without links is asked for the name instead.
    $linked = $copied && function_exists('link') && @link($copyTemporary, $copyPath);
    clearstatcache(true, $copyPath);
    if ($copied && !$linked && path_exists($copyPath)) {
        fail('A project of that name is already in that folder', 409);
    }
    if (!$copied || (!$linked && !@rename($copyTemporary, $copyPath))) {
        @unlink($copyTemporary);
        fail('The project could not be duplicated', 500);
    }
    // Before the answer, so that no list or folder action finds it; what refuses now goes when the request ends.
    if (@unlink($copyTemporary) || !path_exists($copyTemporary)) {
        cleanup_now($copyTemporary);
    }

    $copyStat = regular_file_stat($copyPath);
    if ($copyStat === null) {
        fail('The copy vanished right after it was written', 500);
    }
    $copyRevision = revision_for($copyStat);
    // What a design of this name left here, deleted outside the app, is not the copy's (as moving does).
    remove_thumbnails($folder, $copyFileName);
    [$hasThumbnail, $description] = carry_pictures($folder, $fileName, $currentStat, $folder, $copyFileName, $copyRevision, true);

    $record = with_description(project_record($copyFileName, $copyStat, $hasThumbnail, folder_key($root, $folder)), $description);
    send_json([
        'project'    => $record,
        'copiedFrom' => $fileName,
    ], 201, ['ETag' => '"' . $record['revision'] . '"']);
}

// --------------------------------------------------------------------- entry

// `name[]=...` arrives as an array, which every handler below would turn into
// the string "Array" with a warning. Nothing here takes one, so refuse it.
foreach ($_GET as $value) {
    if (!is_string($value)) {
        fail('Invalid request parameter', 400);
    }
}

// HEAD is answered as GET, as the Node route does; PHP sends the headers alone.
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'HEAD') {
    $method = 'GET';
}

// The origins allowed to use the embedding messages `open` and `saved` (docs/EMBEDDING.md, Discussion #2536). Asked
// by a framed editor only; answered before the folder is looked at, as the Node route does. An empty list keeps both
// messages off.
if ($method === 'GET' && ($_GET['embedHost'] ?? '') === '1') {
    send_json(['embedHostOrigins' => embed_host_origins()]);
}

if (!is_dir(store_base_path())) {
    // Not an error: the folder is the switch, and it is off.
    if ($method === 'GET') {
        send_json([
            'enabled'  => false,
            'projects' => [],
            'error'    => configured_store_path() !== null
                ? 'The folder named in LAYERLING_SHARED_PROJECTS_DIR does not exist. Create it, writable for the web server, to keep projects on this server.'
                : 'Create a folder named "' . STORE_DIRECTORY . '" next to store.php to keep projects on this server.',
        ]);
    }
    fail('Shared project storage is disabled', 404);
}

if ($method === 'OPTIONS') {
    header('Allow: GET, POST, DELETE, OPTIONS');
    http_response_code(204);
    exit;
}
if ($method !== 'GET' && $method !== 'POST' && $method !== 'DELETE') {
    fail('Unsupported request', 405);
}
if ($method === 'DELETE' && !same_origin()) {
    fail('Shared projects only accept same-origin deletes', 403);
}
if ($method === 'POST' && !same_origin()) {
    $isMutation = (($_GET['folder'] ?? '') !== '')
        || (($_GET['renameTo'] ?? '') !== '')
        || isset($_GET['moveFolderTo'])
        || isset($_GET['moveTo'])
        || (($_GET['copyTo'] ?? '') !== '')
        || (($_GET['renameFileTo'] ?? '') !== '');
    fail($isMutation ? 'Shared projects only accept same-origin changes' : 'Shared projects only accept same-origin saves', 403);
}

$root = store_root();

if ($root === null) {
    // The folder is there, but a signed-in user's own folder in it could not be made (LAYERLING_USER_HEADER):
    // the web server cannot write to it, which "create a folder" would not explain.
    $notWritable = configured_store_path() !== null
        ? 'The folder named in LAYERLING_SHARED_PROJECTS_DIR exists but the web server cannot write to it.'
        : 'The "' . STORE_DIRECTORY . '" folder exists but the web server cannot write to it.';
    if ($method === 'GET' && !isset($_GET['fileName'])) {
        send_json(['enabled' => true, 'projects' => [], 'error' => $notWritable], 500);
    }
    fail($notWritable, 500);
}

if (!is_writable($root)) {
    if ($method === 'GET' && !isset($_GET['fileName'])) {
        send_json([
            'enabled'  => true,
            'projects' => [],
            'error'    => configured_store_path() !== null
                ? 'The folder named in LAYERLING_SHARED_PROJECTS_DIR exists but the web server cannot write to it.'
                : 'The "' . STORE_DIRECTORY . '" folder exists but the web server cannot write to it.',
        ], 500);
    }
}

ensure_store_guard($root);

// A teacher reads the students' designs (Discussion #2536): a path that starts with ".users" goes into that folder,
// for reading only. Their files stay as the students left them, so a write there gets a sentence of its own instead
// of "That folder name is not allowed". For everyone else such a path is refused below, as before.
$studentsRoot = null;
$studentsRest = null;
if (is_teacher()) {
    $studentsRest = students_path_rest((string) ($_GET['path'] ?? ''));
    // A design or a folder moved there (moveTo, moveFolderTo) would be a write into it too.
    $movedInto = false;
    foreach (['moveTo', 'moveFolderTo'] as $key) {
        if (isset($_GET[$key]) && students_path_rest((string) $_GET[$key]) !== null) {
            $movedInto = true;
        }
    }
    if ($method !== 'GET' && ($studentsRest !== null || $movedInto)) {
        fail('Designs of students can only be read', 403);
    }
    if ($studentsRest !== null) {
        $studentsRoot = realpath(store_base_path() . DIRECTORY_SEPARATOR . STUDENTS_FOLDER);
        if ($studentsRoot === false) {
            fail('That folder is not on the server', 404);
        }
    }
}

// Everything below works inside one folder of the store. Which one comes from
// the request and is resolved once, here, so no handler ever builds a path of
// its own from something the browser sent.
$adding = $method === 'POST'
    && array_intersect_key($_GET, array_flip(['renameTo', 'moveFolderTo', 'moveTo', 'copyTo', 'renameFileTo', 'exportFile', 'settings'])) === [];
$folder = $studentsRoot !== null && $studentsRest !== null
    ? resolve_folder($studentsRoot, $studentsRest)
    : resolve_folder($root, (string) ($_GET['path'] ?? ''), true, $adding);

switch ($method) {
    case 'GET':
        // Eine Suche geht ueber den ganzen Speicher, nicht ueber einen Ordner -
        // `path` spielt dabei keine Rolle.
        $search = js_trim((string) ($_GET['search'] ?? ''));
        if ($search !== '') {
            search_store($root, $search);
        }
        $settings = $_GET['settings'] ?? null;
        if ($settings !== null && $settings !== '') {
            handle_read_settings($root, (string) $settings);
        }
        if (($_GET['all'] ?? '') === '1') {
            handle_all_designs($root);
        }
        $requested = $_GET['fileName'] ?? null;
        if ($requested !== null && $requested !== '') {
            handle_download($root, $folder, (string) $requested);
        }
        handle_list($root, $folder, $studentsRoot);
        break;
    case 'POST':
        $newFolder = $_GET['folder'] ?? null;
        if ($newFolder !== null && $newFolder !== '') {
            handle_create_folder($root, $folder, (string) $newFolder);
        }
        $renameTo = $_GET['renameTo'] ?? null;
        if ($renameTo !== null && $renameTo !== '') {
            handle_rename_folder($root, $folder, (string) $renameTo);
        }
        // An empty moveFolderTo or moveTo is the store's own root, so the key has to be asked
        // for by presence, not by value.
        if (isset($_GET['moveFolderTo'])) {
            handle_move_folder($root, $folder, (string) $_GET['moveFolderTo']);
        }
        if (isset($_GET['moveTo'])) {
            handle_move($root, $folder, (string) $_GET['moveTo']);
        }
        $copyTo = $_GET['copyTo'] ?? null;
        if ($copyTo !== null && $copyTo !== '') {
            handle_copy($root, $folder, (string) $copyTo);
        }
        $renameFileTo = $_GET['renameFileTo'] ?? null;
        if ($renameFileTo !== null && $renameFileTo !== '') {
            handle_rename_file($root, $folder, (string) $renameFileTo);
        }
        $exportFile = $_GET['exportFile'] ?? null;
        if ($exportFile !== null && $exportFile !== '') {
            handle_save_export($root, $folder, (string) $exportFile);
        }
        $settings = $_GET['settings'] ?? null;
        if ($settings !== null && $settings !== '') {
            handle_save_settings($root, (string) $settings);
        }
        handle_save($root, $folder);
        break;
    case 'DELETE':
        if (($_GET['deleteFolder'] ?? '') === '1') {
            handle_delete_folder($root, $folder, ($_GET['recursive'] ?? '') === '1');
        }
        handle_delete($root, $folder);
        break;
    case 'OPTIONS':
        header('Allow: GET, POST, DELETE, OPTIONS');
        http_response_code(204);
        break;
    default:
        fail('Unsupported request', 405);
}
