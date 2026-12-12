import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";

/*
 * Teachers behind the sign-in proxy (Discussion #2536): LAYERLING_TEACHERS names users who also read every user's
 * folder under ".users", and only read it. Everyone else stays in their own folder, as before.
 */

const ENV = ["LAYERLING_SHARED_PROJECTS_DIR", "LAYERLING_USER_HEADER", "LAYERLING_TEACHERS"] as const;
const URL_BASE = "http://localhost/api/shared-projects";

let root = "";
const previous: Partial<Record<(typeof ENV)[number], string | undefined>> = {};

type Listing = { path: string; teacher?: boolean; readOnly?: boolean; folders: Array<{ name: string }>; projects: Array<{ name: string; path: string; thumbnailUrl?: string }>; error?: string };

function get(query: string, user?: string) {
  return GET(new Request(`${URL_BASE}${query}`, { headers: user ? { "x-forwarded-email": user } : {} }));
}

function write(method: "POST" | "DELETE", query: string, user: string, body?: BodyInit) {
  const headers = new Headers({ Origin: "http://localhost", "x-forwarded-email": user, "If-Match": "\"x\"" });
  const request = new Request(`${URL_BASE}?${query}`, { method, headers, body });
  return method === "POST" ? POST(request) : DELETE(request);
}

describe("teachers read the students' folders", () => {
  beforeEach(async () => {
    ENV.forEach((name) => { previous[name] = process.env[name]; });
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-teachers-"));
    process.env.LAYERLING_SHARED_PROJECTS_DIR = root;
    process.env.LAYERLING_USER_HEADER = "X-Forwarded-Email";
    process.env.LAYERLING_TEACHERS = " Teacher@School.org , other.teacher ";
    await fs.mkdir(path.join(root, ".users", "anna_at_school.org", "Homework"), { recursive: true });
    await fs.writeFile(path.join(root, ".users", "anna_at_school.org", "Rocket.lyl"), "anna's rocket");
    await fs.writeFile(path.join(root, ".users", "anna_at_school.org", "Homework", "Box.lyl"), "anna's box");
    await fs.mkdir(path.join(root, ".users", "teacher_at_school.org"), { recursive: true });
    await fs.writeFile(path.join(root, ".users", "teacher_at_school.org", "Starter.lyl"), "starter");
    await fs.writeFile(path.join(root, "Outside.lyl"), "outside the users' folders");
  });

  afterEach(async () => {
    ENV.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
    await fs.rm(root, { recursive: true, force: true });
  });

  it("shows a teacher their own designs and the students' folder first", async () => {
    const response = await get("", "teacher@school.org");
    expect(response.status).toBe(200);
    const listing = await response.json() as Listing;
    expect(listing.teacher).toBe(true);
    expect(listing.readOnly).toBeUndefined();
    expect(listing.folders.map((folder) => folder.name)).toEqual([".users"]);
    expect(listing.projects.map((project) => project.name)).toEqual(["Starter"]);
  });

  it("lists the students and their designs, marked read-only, with paths that lead back there", async () => {
    const top = await (await get("?path=.users", "teacher@school.org")).json() as Listing;
    expect(top.path).toBe(".users");
    expect(top.readOnly).toBe(true);
    expect(top.folders.map((folder) => folder.name)).toEqual(["anna_at_school.org", "teacher_at_school.org"]);

    const anna = await (await get("?path=.users%2Fanna_at_school.org", "teacher@school.org")).json() as Listing;
    expect(anna.path).toBe(".users/anna_at_school.org");
    expect(anna.readOnly).toBe(true);
    expect(anna.folders.map((folder) => folder.name)).toEqual(["Homework"]);
    expect(anna.projects.map((project) => [project.name, project.path])).toEqual([["Rocket", ".users/anna_at_school.org"]]);

    const download = await get("?path=.users%2Fanna_at_school.org%2FHomework&fileName=Box.lyl", "teacher@school.org");
    expect(download.status).toBe(200);
    expect(await download.text()).toBe("anna's box");
  });

  it("never lets a teacher write into a student's folder", async () => {
    const form = new FormData();
    form.append("project", new Blob(["x"]), "project.lyl");
    const writes = [
      await write("POST", "path=.users%2Fanna_at_school.org&fileName=Rocket.lyl", "teacher@school.org", form),
      await write("POST", "path=.users%2Fanna_at_school.org&folder=New", "teacher@school.org"),
      await write("POST", "path=.users%2Fanna_at_school.org&fileName=Rocket.lyl&renameFileTo=Gone", "teacher@school.org"),
      await write("POST", "path=.users%2Fanna_at_school.org&fileName=Rocket.lyl&copyTo=Copy", "teacher@school.org"),
      await write("POST", "fileName=Starter.lyl&moveTo=.users%2Fanna_at_school.org", "teacher@school.org"),
      await write("POST", "path=Lessons&moveFolderTo=.users%2Fanna_at_school.org", "teacher@school.org"),
      await write("POST", "path=.users%2Fanna_at_school.org%2FHomework&moveFolderTo=", "teacher@school.org"),
      await write("POST", "path=.users&settings=shapes", "teacher@school.org"),
      await write("DELETE", "path=.users%2Fanna_at_school.org&fileName=Rocket.lyl", "teacher@school.org"),
      await write("DELETE", "path=.users%2Fanna_at_school.org&deleteFolder=1&recursive=1", "teacher@school.org"),
    ];
    for (const response of writes) {
      expect(response.status).toBe(403);
      expect((await response.json() as { error: string }).error).toBe("Designs of students can only be read");
    }
    expect(await fs.readFile(path.join(root, ".users", "anna_at_school.org", "Rocket.lyl"), "utf8")).toBe("anna's rocket");
    expect((await fs.readdir(path.join(root, ".users", "anna_at_school.org"))).sort()).toEqual(["Homework", "Rocket.lyl"]);
  });

  it("still lets a teacher work in their own folder", async () => {
    const response = await write("POST", "folder=Lessons", "teacher@school.org");
    expect(response.status).toBeLessThan(300);
    expect((await fs.stat(path.join(root, ".users", "teacher_at_school.org", "Lessons"))).isDirectory()).toBe(true);
  });

  it("gives a student nothing beyond their own folder", async () => {
    const listing = await (await get("", "anna@school.org")).json() as Listing;
    expect(listing.teacher).toBeUndefined();
    expect(listing.folders.map((folder) => folder.name)).toEqual(["Homework"]);
    expect((await get("?path=.users", "anna@school.org")).status).toBe(400);
    expect((await get("?path=.users%2Fteacher_at_school.org&fileName=Starter.lyl", "anna@school.org")).status).toBe(400);
    expect((await get("?path=..%2Fteacher_at_school.org", "anna@school.org")).status).toBe(400);
  });

  it("does not take a name that only looks like a teacher's", async () => {
    // "teacher@school.org.evil" is another folder name than the teacher's, and not in the list.
    const listing = await (await get("", "teacher@school.org.evil")).json() as Listing;
    expect(listing.teacher).toBeUndefined();
    expect((await get("?path=.users", "teacher@school.org.evil")).status).toBe(400);
  });

  it("keeps the students' folder closed without LAYERLING_TEACHERS", async () => {
    delete process.env.LAYERLING_TEACHERS;
    const listing = await (await get("", "teacher@school.org")).json() as Listing;
    expect(listing.teacher).toBeUndefined();
    expect(listing.folders).toEqual([]);
    expect((await get("?path=.users", "teacher@school.org")).status).toBe(400);
  });

  it("does not let a teacher climb out of the students' folder", async () => {
    expect((await get("?path=.users%2F..", "teacher@school.org")).status).toBe(400);
    expect((await get("?path=.users%2F..&fileName=Outside.lyl", "teacher@school.org")).status).toBe(400);
    expect((await get("?path=.users%2Fanna_at_school.org%2F..%2F..", "teacher@school.org")).status).toBe(400);
  });

  it("ignores the teachers' list when nobody signs in", async () => {
    delete process.env.LAYERLING_USER_HEADER;
    const listing = await (await get("", "teacher@school.org")).json() as Listing;
    expect(listing.teacher).toBeUndefined();
    expect(listing.projects.map((project) => project.name)).toEqual(["Outside"]);
  });
});
