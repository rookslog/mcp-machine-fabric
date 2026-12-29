import { realpath } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// An open SQLite exclusive transaction holds an OS file lock. The kernel drops it
// when the process ends for any reason, so a crashed agent never blocks its restart.
export class StateLock {
  private constructor(private db: DatabaseSync) {}

  static async acquire(stateDir: string): Promise<StateLock> {
    const file = path.join(await realpath(stateDir), "agent-lock.db");
    const db = new DatabaseSync(file);
    try {
      db.exec("PRAGMA busy_timeout = 0; BEGIN EXCLUSIVE");
      return new StateLock(db);
    } catch (err) {
      db.close();
      throw new Error(`state directory is locked by another running agent: ${file} (${String(err)})`);
    }
  }

  async release(): Promise<void> {
    this.db.close();
  }
}
