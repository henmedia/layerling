// The tests of audit-gp33-16-server-folders-php.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import { testFolderTurns } from "./serverFolderTurns.fixtures";

testFolderTurns("store.php", [1, 3, 6, 10]);
