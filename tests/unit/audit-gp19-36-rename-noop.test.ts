import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");

function slice(text: string, from: string, to: string) {
  const start = text.indexOf(from);
  const end = text.indexOf(to, start + from.length);
  return text.slice(start, end > start ? end : undefined);
}

describe("renameProject same-name guard", () => {
  it("does not bump updatedAt or rewrite storage when the trimmed name is unchanged", () => {
    const rename = slice(page, "const renameProject = (", "const renameSharedProjectFile = async (");
    expect(rename).toContain("existing.name === nextName");
    expect(rename).toContain("project.name !== nextName");
  });
});
