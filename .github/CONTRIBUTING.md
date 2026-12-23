# Contributing

***English** · [Deutsch](CONTRIBUTING.de.md)*

Thanks for helping improve layerling.

## Local Setup

```bash
npm install
npm run dev
```

The app runs at `http://127.0.0.1:3000/` by default.

## Before Opening a Pull Request

- Keep changes focused.
- Avoid unrelated refactors.
- Run `npm run typecheck` and `npm test` (the unit tests). The CI runs both, then `npm run test:e2e`, the production
  build and the static export, and fails when a build step changed a file that is committed.
- Changed a text of the interface or the guide: run `npm run guide` and `npm run i18n:status`. The Graphite theme is
  generated from `globals.css` on every dev start and build; while the dev server runs, `npm run theme:graphite` shows a
  colour change in Graphite.
- Manually test the editor workflow you changed.
- Include screenshots or short recordings for UI changes when possible.
- Call out changes to storage, import, export, grouping, or undo/redo behavior.

## New Features

- **Exact CAD bodies.** A new shape, or a tool that makes bodies, builds an exact B-rep body wherever that is possible,
  not only a display mesh.
- **STEP export works.** The new shape or result is in the exported STEP file, with real faces, and a test shows it. A
  mesh is only the fallback where the CAD kernel cannot do it; say so in the pull request.
- **Available over MCP.** Every new function can also be used through the MCP server
  (`scripts/layerling-mcp-tools.mjs`), with its settings described there.
- **Languages.** English texts are enough. Translations and the guide in other languages are welcome, but not required;
  otherwise the maintainer adds them. The type check and the unit tests report a text that is missing in another
  language. For new texts that is expected and does not hold up your pull request.

## Editor Profiles for Tools

If a host needs to tailor a tool for a workshop or a similar setting, the tool can expose its
settings through an [editor profile](../README.md#editor-profiles). See
[Fillet in the example profile](../docs/examples/editor-profile.json) for a working example.

## Areas That Need Care

- STL import/export
- Imported mesh transforms
- Grouping, hole subtraction, and ungrouping
- Undo/redo history
- Project persistence and dashboard thumbnails
- Shape gizmos, snapping, and rotated-object dimensions

## Style

- Prefer existing project patterns before adding new abstractions.
- Keep UI behavior local to the relevant component unless the behavior is shared.
- Use TypeScript types instead of loose object shapes where practical.
- Keep comments short and useful.

## Contribution Licensing

Unless explicitly agreed otherwise in writing, by submitting a contribution you license it under the GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). See [LICENSE](../LICENSE).
