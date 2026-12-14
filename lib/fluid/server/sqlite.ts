import { DatabaseSync } from "node:sqlite";
import { initSQL, type Database, type Binding } from "./storage.ts";

export function sqlite(path = ":memory:") {
  const sql = new DatabaseSync(path);
  sql.exec("PRAGMA busy_timeout=3000");
  for (const command of initSQL) sql.exec(command);
  const db: Database = {
    prepare(query) {
      return {
        bind(...values) {
          const bindings: Binding[] = [];
          // D1 accepts SQLite's numbered placeholders, Node treats them as named parameters.
          const plain = query.replace(/\?(\d+)/g, (_, index) => {
            bindings.push(values[Number(index) - 1]);
            return "?";
          });
          const statement = sql.prepare(plain);
          const args = bindings.length ? bindings : values;
          return {
            async first<T>() {
              return (statement.get(...args) as T | undefined) ?? null;
            },
            async run() {
              return statement.run(...args);
            },
          };
        },
      };
    },
  };
  return { db, sql };
}
