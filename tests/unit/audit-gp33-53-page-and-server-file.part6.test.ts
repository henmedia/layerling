// @vitest-environment jsdom
import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 6; });
import "./audit-gp33-53-page-and-server-file.cases";
