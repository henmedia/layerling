// @vitest-environment jsdom
import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 1; });
import "./audit-gp33-12-vase-in-the-editor.cases";
