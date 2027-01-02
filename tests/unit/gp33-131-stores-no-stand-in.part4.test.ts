import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 4; });
import "./gp33-131-stores-no-stand-in.cases";
