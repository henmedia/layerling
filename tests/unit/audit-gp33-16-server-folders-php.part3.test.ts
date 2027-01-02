import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 3; });
import "./audit-gp33-16-server-folders-php.cases";
