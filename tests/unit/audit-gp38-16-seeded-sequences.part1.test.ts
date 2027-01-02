// @vitest-environment jsdom
import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 1; });
import "./audit-gp38-16-seeded-sequences.cases";
