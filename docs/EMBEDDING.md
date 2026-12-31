# Embedding the editor (`postMessage` protocol v1)

A host program — such as a plugin tab in a slicer — can show the layerling editor inside an `<iframe>` and receive exported files directly over `window.postMessage`, without a browser download.

Open the editor with `?editor=1` (for example `https://layerling.com/?editor=1` or `http://127.0.0.1:3000/?editor=1`) so it starts on the workplane instead of the start page.

### Query parameters

- `&embed` (or `&embed=1`): suppresses the **Install layerling as an app** banner and the **layerling now also works offline** notice. Both are also suppressed automatically whenever layerling runs inside an `<iframe>`.
- `&embed=school`: implies `&embed` and additionally hides only the **Facebook** link in the footer for school accounts; all other footer links stay visible.

## Security model

- **Framed only.** When the editor mounts, it checks `window.parent !== window`. In a normal browser tab it attaches no `message` listener, sends no message, and shows no extra button.
- **Click only.** The host only receives. There is no message for asking the editor for a design, and nothing leaves the editor until the user clicks **Send to `<name>`** in the export window. The one exception is opt-in for self-hosted copies: an operator can let named origins open a design of the signed-in user and hear which file was saved ([Opening and saving for a listed host](#opening-and-saving-for-a-listed-host)). The design itself still never goes to the host that way.
- **Source check.** The editor accepts a `message` event only when `event.source === window.parent`, `event.data` is a plain object, `event.data.version === 1`, and `event.data.type` is known. Every other message is ignored silently, with no error reply.
- **Origin pinning.** The editor remembers `event.origin` from the valid `layerling:host` introduction and sends `layerling:ready` and `layerling:file` to that origin. When `event.origin` is the opaque origin `"null"` — as in a slicer plugin page built from an HTML string — the editor posts to `"*"`.
- **Plain-text host name.** Control and bidi-formatting characters are stripped from `name`, whitespace is collapsed to single spaces, and the result is trimmed to at most 40 characters. If `name` is empty after sanitising, the introduction is ignored. The editor renders `name` as text only, never as HTML.

## Messages

Every message is a plain object with a `type` string starting with `layerling:` and `version: 1`.

| # | Direction | Message | When |
| --- | --- | --- | --- |
| 1 | editor → host | `{ type: "layerling:hello", version: 1 }` | Sent once when the framed editor mounts. Target origin is `"*"`. Carries nothing about the design. |
| 2 | host → editor | `{ type: "layerling:host", version: 1, name: string, accepts?: string[] }` | Sent by the host in answer to `layerling:hello` (a host may also send it on iframe `load`; it is idempotent). |
| 3 | editor → host | `{ type: "layerling:ready", version: 1, features?: string[] }` | Sent after each valid `layerling:host` to confirm the link. `features` is there only for a listed host (see below). |
| 4 | editor → host | `{ type: "layerling:file", version: 1, fileName: string, mediaType: string, size: number, data: ArrayBuffer }` | Sent **only** when the user clicks **Send to `<name>`** in the export window. `data` is transferred (`postMessage(msg, origin, [data])`). |
| 5 | host → editor | `{ type: "layerling:open", version: 1, path: string }` | Opt-in, listed hosts only: opens a design of the user's server folder. |
| 6 | editor → host | `{ type: "layerling:saved", version: 1, path: string }` | Opt-in, listed hosts only: a design was saved to the server. No design data. |

### Host introduction (`layerling:host`)

- `name`: display name of the host program (for example `"OrcaSlicer"`). Shown in the export window button **Send to `<name>`**.
- `accepts`: optional array of lowercase file extensions without a leading dot. The known extensions are:
  `"stl"`, `"3mf"`, `"obj"`, `"step"`, `"svg"`, `"dxf"`, `"png"`, `"pdf"`, `"zip"`.
  Unknown values are dropped. When `accepts` is omitted or empty after filtering, it defaults to `["stl", "3mf"]`.
- The export window shows **Send to `<name>`** next to the normal download button only when the file the export window would write has an extension in `accepts`. (Note that exporting multiple plates as one file per plate writes a `.zip`.)
- The file sent is the one the export window would write: its name, format, selection and plates.
- A later `layerling:host` replaces the active host's name, accepted extensions, and origin.

### Exported file (`layerling:file`)

- `fileName`: the file name from the export window, including its extension (for example `"Bracket.stl"`).
- `mediaType`: MIME type of the file (`"model/stl"`, `"model/3mf"`, `"model/obj"`, `"model/step"`, `"image/svg+xml"`, `"image/vnd.dxf"`, `"image/png"`, `"application/pdf"`, or `"application/zip"`).
- `size`: byte length of `data` (`data.byteLength`).
- `data`: an `ArrayBuffer` holding the exported file bytes, transferred in the `postMessage` transfer list so large meshes are handed over without copying.

Hosts should check `event.source === iframe.contentWindow` and validate `fileName`, file extension, and `size` before writing the bytes to disk or passing them to the slicer.

## Opening and saving for a listed host

A class tool that frames its own self-hosted copy of layerling – for example to open a student's design from its own page, or to show a fresh preview after each save – can use two more messages. They are **off by default** and work only for the origins the operator lists:

```
LAYERLING_EMBED_HOST_ORIGINS=https://class.example.org
```

Several origins are separated by commas. Each one is a full origin – scheme, host and a port if it is not the default – without a path. `*`, `null` and anything that is not `http` or `https` are ignored. The setting is read by the Node server and by `store.php` of the static export alike; a framed editor asks for it with `GET <shared projects endpoint>?embedHost=1` (answer `{ "embedHostOrigins": [...] }`), and only when it is framed.

- **Listed origins only.** The editor answers a host's `layerling:host` from a listed origin with `layerling:ready` and `features: ["open", "saved"]`. Every other host, including one with the opaque origin `"null"`, gets `layerling:ready` without `features`, and the two messages stay off for it. Until the server has answered, the editor holds the host's messages back, so the first `layerling:ready` already says what is switched on.
- **Introduced first.** `layerling:open` is taken only from the window that frames the editor, from the origin of the host that introduced itself last, and only when that origin is listed.
- **Never `"*"`.** `layerling:saved` goes only to that host's origin.
- **The server decides.** `layerling:open` goes the way of a click on the design's card in the server tab: the editor lists the folder on the server as the signed-in user, so nothing opens that this user could not open there; the editor goes back to the start page first, so the open design is handled as it is there; a teacher opening a design in the **Students** folder gets the usual read-only copy in their own folder. A design that is not there gives the usual notice on the start page and no answer to the host.

### Opening a design (`layerling:open`)

- `path`: the design's path relative to the signed-in user's server folder, with `/` between folder names, ending in `.lyl` – for example `"Rocket.lyl"` or `"Homework/Rocket.lyl"`. A teacher reaches a student's design through the students' folder, `".users/<student>/Rocket.lyl"`. A path rather than a bare file name, because two folders can hold designs of the same name.
- Paths that are empty, longer than 1024 characters, start with `/`, contain a backslash, a control character, an empty segment, `.` or `..`, or do not end in `.lyl` are ignored.
- While a design is still opening, one request waits: the last one received opens afterwards, earlier ones are dropped. A request for the design that is opening anyway does not open it a second time.

### Saved to the server (`layerling:saved`)

- `path`: the path of the file that was written, in the same form as above.
- Sent after every save of a design to the server that succeeded – the automatic save of a design that lives there, a save under a new name, and putting a design of the browser onto the server – whichever design it was. Nothing is sent for a save that failed, or for designs kept in the browser.
- The message carries no design data; a host that wants the file reads it from its own server.

```js
// After layerling:ready with features, from the host on the listed origin:
iframe.contentWindow.postMessage({ type: "layerling:open", version: 1, path: "Homework/Rocket.lyl" }, editorOrigin);

window.addEventListener("message", (event) => {
  if (event.source !== iframe.contentWindow || event.origin !== editorOrigin) return;
  if (event.data?.type === "layerling:saved" && event.data.version === 1) refreshPreview(event.data.path);
});
```

## Minimal host example

```js
const iframe = document.getElementById("layerling");
const ACCEPTS = ["stl", "3mf"];
let editorOrigin = "*";

window.addEventListener("message", (event) => {
  if (event.source !== iframe.contentWindow) return;
  const msg = event.data;
  if (!msg || typeof msg !== "object" || msg.version !== 1) return;

  if (msg.type === "layerling:hello") {
    editorOrigin = event.origin === "null" ? "*" : event.origin;
    iframe.contentWindow.postMessage(
      { type: "layerling:host", version: 1, name: "OrcaSlicer", accepts: ACCEPTS },
      editorOrigin,
    );
  } else if (msg.type === "layerling:ready") {
    console.log("Connected to layerling");
  } else if (msg.type === "layerling:file" && msg.data instanceof ArrayBuffer) {
    const ext = msg.fileName.split(".").pop().toLowerCase();
    if (!ACCEPTS.includes(ext) || msg.size !== msg.data.byteLength) return;
    openInSlicer(msg.fileName, new Uint8Array(msg.data));
  }
});
```

## Shell page for the OrcaSlicer plugin (`orca-shell.html`)

The unofficial [OrcaSlicer plugin](https://github.com/joaobordignon/orca-layerling) shows layerling
in a tab of the slicer. If the plugin's own page frames the editor, the web view keeps the framed
site's storage in memory only, and designs are lost when the slicer closes. The plugin therefore
puts `orca-shell.html`, served by layerling itself, on top of its tab. The editor it frames is then
same-origin and keeps its storage.

The page:

- does nothing in a normal browser (it needs `window.orca`, which the slicer provides) and nothing
  when another site frames it;
- frames the editor from its own origin; the editor speaks protocol v1 above, unchanged;
- shows the plugin's toolbar in a frame with `sandbox="allow-scripts"` only, so the toolbar cannot
  read layerling's storage. The toolbar's code comes only from the plugin, through `window.orca`
  (as `srcdoc`), never from a URL;
- relays messages between the toolbar, the editor and the slicer.

`orca-shell-marker.png` sits next to it: the plugin loads that image to see whether this layerling
has the page, because a cross-origin script cannot read the page without CORS.

The token in the address fragment identifies this page load to the plugin. The page removes it from
the address at once. Code in the editor shares the page's origin and could read it, so the plugin
accepts only toolbar actions with it: send a model, copy one already sent, confirm a download. It
cannot change the plugin's settings or start programs.

## Versioning

Every message in this specification carries `version: 1`. The editor ignores messages with any other version number. Optional fields may be added in version 1 when old hosts and editors can safely ignore them; any incompatible change will use a new `version` number.
