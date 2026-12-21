// The part of Node's built-in SQLite the sync server's tests use (the project has no Node types: tsconfig "types": []).
declare module 'node:sqlite' {
  export class DatabaseSync {
    constructor(path: string);
    prepare(sql: string): { all(...params: (string | number | null)[]): unknown[] };
  }
}
