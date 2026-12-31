---
title: Installing as an app, working offline and self-hosting
summary: Start layerling like a normal program, even without a network, and how to run it on your own computer.
---

## Installing as an app

layerling can be installed like a normal program. It then gets an icon and a window of its own, without an address bar. After the first visit it starts even **without internet**. Your designs stay on your computer. Installing is worth it: the app starts faster, because it does not have to be loaded again each time, it works without internet and it spares the server. You lose nothing, as layerling still tells you when a new version is out. This also protects your designs: Safari on the Mac and on iPhone and iPad clears the stored data of a website that has not been visited for seven days, but not that of an installed app.

The first time, layerling stores its offline copy (about 100 MB) in the background. As soon as it is complete, a card at the bottom right says {{ui:offlineReady.title}}. Wait for it before you disconnect for the first time. Of the interface languages, the offline copy holds English and those you use here; choose another one once while you are connected, and it works offline too.

On the start page a hint with {{ui:installHint.install}} appears if your browser can do it. Otherwise:

- **Chrome and Edge:** Click the install icon at the right of the address bar, or choose "Install as app" in the browser menu.
- **Safari on the Mac:** Menu "File", then "Add to Dock".
- **Safari on iPhone and iPad:** Share icon, then "Add to Home Screen".
- **Firefox:** On Windows, from version 143, click the icon “Add tab to taskbar” at the right of the address bar; a private window does not have it. Your designs stay as they are. Elsewhere layerling still starts offline in a tab.

You can close the hint on the start page with {{ui:installHint.dismiss}}. Starting the installed app a second time in Chrome or Edge brings the open window to the front instead of opening another one.

On a computer, an installed layerling in Chrome or Edge also registers as a program for `.lyl` files: a double click on a design in the file manager opens it in layerling, and [[Ctrl]]+[[S]] saves back into that file. It does the same for `.stl` and `.3mf` files, which open as a new design, as with {{ui:dashboard.importGeometry}} on the start page. To make layerling the default for them, choose it under Open with and let the system always use it. On Android this does not work, there the browser offers no file association for installed web apps; open a design with {{ui:dashboard.importGeometry}} on the start page.

## Updates

When a newer version exists, layerling shows it on the start page. Through {{ui:dashboard.updateBannerLink}} you read what has changed. The version number is at the bottom right. On layerling.com you have the new version after reloading the page. A copy that runs on your own computer shows {{ui:dashboard.updateBannerLocalLink}} instead: close the "layerling server" window and start layerling again with "Start layerling", and it fetches the update by itself.

On layerling.com and on other web servers an open page notices an update by itself. It asks the server for its version now and then, when you come back to the tab, and at once if a program file it needs has disappeared. When something new was installed in the meantime, a card at the bottom right says so and lists what is new. {{ui:newVersion.reload}} writes the design you have open into the browser first and then loads the page again; the design comes back as you left it. {{ui:newVersion.later}} holds the card back for 15 minutes. Reload soon: a page that stays on the old version may load parts of the new one that do not fit. The same card appears when that has already happened: the CAD workers, which load only when you first need them, say which build they are from, and if it is not the page's own - after an update, or with a stored copy of an older version - the card asks for a reload before the two misunderstand each other.

When layerling is open in several tabs, they look out for each other: if another tab already runs a newer version, a note at the bottom of the old tab asks you to reload it. And if the same design is open in two tabs, both warn you, because they save automatically and would overwrite each other. If you open layerling in one more tab while one is already open, the new tab suggests carrying on in the old one and offers to close itself. If you want two tabs on purpose, say for two designs side by side, click {{ui:tabs.keepHere}} there. This guide opens in a tab of its own as well: while layerling is open next to it, its button at the top right reads "Back to the editor" and closes the guide instead of opening the editor a second time.

## Language and appearance

You choose the language at the top right, from the language list. The colour scheme beside it offers {{ui:theme.short.system}} (follows the operating system), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} and {{ui:theme.short.graphite}}, a neutral dark grey.

If you need only a few, {{ui:common.languageChoose}} at the end of the list keeps just those you tick; {{ui:common.languageShowAll}} brings them all back.

## Running it yourself

layerling is free software (AGPL-3.0) and can be run on your own computer or server, for example in a workshop, a club or a school. There are several ways, described in the [README on GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **The quick start on Windows:** A single line in PowerShell installs everything and puts a shortcut on the desktop. When layerling is already running, another double-click starts no second server and only opens the page.
- **Docker:** For NAS devices and home servers, without Node.js needing to be installed. Every release comes as a ready-made image `henmedia/layerling` on Docker Hub (also `ghcr.io/henmedia/layerling`) for amd64 and arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` starts it, and on a NAS you search for it in the container manager's registry. The volume `layerling-thumbnails` keeps the preview pictures of the start page through an update; without it they are missing each time the container is created again, until you open the design.
- **Static export:** The result is plain files that any web server can serve. They belong at the root of an address (`https://layerling.example.com/` or `http://192.168.0.5:8080/`), not in a subfolder and not opened from disk; the README has the steps. With a writable folder `store` next to `index.html` and PHP on the server it also becomes the shared storage for designs.

The MCP bridge for AI assistants exists only in the development server, or in a copy you host yourself that switches it on, see [Building with an AI](chapter:ai-with-mcp).

## Using layerling in schools and classes

layerling needs no account and no registration, so a class can start right away in the browser or in the installed offline app. Built-in class codes, student logins or tutorial-completion checklists are intentionally not part of layerling, but its settings and server options cover typical classroom setups:

- **Familiar controls and a focused toolbar:** {{ui:workspace.classicLook}} sets up the white workplane, millimetre grid, edge lines and top light known from Tinkercad, and {{ui:workspace.selectBeforeMoving}} prevents accidental drags. For younger classes, {{ui:workspace.simpleMode}} (a link ending in `?mode=simple`, or `LAYERLING_SIMPLE_MODE=always` on a server) reduces the ribbon and shape library to the core tools, enlarges the buttons and removes external links from the start page. On a self-hosted server, `LAYERLING_EDITOR_PROFILE` can tailor individual ribbon tools and defaults per class.
- **Starter designs and lesson instructions:** A `.lyl` file carries not only the 3D bodies and their history, but also pinned [notes](chapter:measuring-and-notes) on the workplane or on parts and [{{ui:editor.attachments}}](chapter:files-and-saving) (worksheets as `.md`, `.txt`, images or PDF). Hand out a partial starter `.lyl` file for students to open, or place it in a shared server folder where students pick {{ui:dashboard.openCopy}} so everyone works in their own copy without changing the template.
- **Central storage on a school network or server:** On shared lab computers where browser storage resets or students switch seats, run layerling with `LAYERLING_SHARED_PROJECTS_DIR` and `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (see [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) so {{ui:dashboard.newOnServer}} stays locked on and every design is saved as a `.lyl` file on the server.
- **Separate folders per student and teacher review:** On a trusted classroom LAN, subfolders per class or student in the shared server folder let the teacher open any design right from the start page when someone needs help. Where students should sign in and only see their own files, put an authenticating reverse proxy (HTTP Basic Auth or school SSO such as Authelia, oauth2-proxy or Cloudflare Access) in front of layerling and set `LAYERLING_USER_HEADER`: each student gets an isolated `.users/<user>/` folder, while the teacher can inspect, copy into or open any `.users/<user>/*.lyl` file from the server directory.
- **Teacher access:** Set `LAYERLING_TEACHERS` to the signed-in names of the teachers, separated by commas (for example `LAYERLING_TEACHERS=teacher@school.org`). Their server tab then shows a {{ui:shared.studentsFolder}} folder with every student's folder, read only: opening a student's design makes a copy in the teacher's own folder, and the student's file stays as it is.
- **A ready-made class tool:** [classling](https://github.com/ProggroP/classling) is an independent project (AGPL-3.0), not part of layerling and untested by us. Teachers create classes with a code, students sign in with the class code and a nickname, no e-mail, and teachers hand out starter designs and see everyone's work. It runs on plain PHP hosting in front of the unmodified layerling export and uses `LAYERLING_USER_HEADER` and `LAYERLING_TEACHERS`.

## Help and feedback

- In the editor, the {{ui:editor.group.help}} area holds the {{ui:editor.guide}} with the most important moves and the overview of [keyboard shortcuts](chapter:shortcuts). Each section of the quick guide has a question mark that leads to the matching chapter here. At the top of the quick guide, {{ui:guide.fullGuide}} opens this guide; the command search ([[Ctrl]]+[[K]]) finds it too.

![The quick guide in the editor. Videos by others are listed at the top, and every section has a question mark.](shot:quick-guide)

- Questions, wishes and bug reports are welcome in the [forum](https://forum.drucktipps3d.de/forum/board/127-layerling/) and on [GitHub](https://github.com/henmedia/layerling/discussions).
- What changed in which version is in the release notes, which you find at the bottom of the start page and of the editor.
