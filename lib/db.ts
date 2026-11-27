import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

// Base no Neon — a mesma do ReportStudio (ver CLAUDE.md). Só server-side: DATABASE_URL tem a
// password, nunca vai ao browser. Uso: `await db()\`select ... where x = ${x}\`` (parâmetros escapados).
// Atenção: o db`` usa as strings "cooked" — uma barra invertida perde-se. Usar classes POSIX ([[:space:]]).

let _sql: NeonQueryFunction<false, false> | null = null;

export function db(): NeonQueryFunction<false, false> {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL não definido. Ver .env.local.example.");
    _sql = neon(url);
  }
  return _sql;
}
