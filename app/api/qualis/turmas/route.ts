import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { iguais } from "@/lib/sessao";

// GET /api/qualis/turmas — para o Apps Script do QUALIS (folha "Cursos Todos"), em vez da Sheet
// GeneratedLinks: as turmas vivas, com a data de criação (dá o mês do OP_ID).
// As apagadas não vêm — e já estão marcadas como excluídas no QUALIS (qualis_turmas).
// Auth: header `Authorization: Bearer <QUALIS_TOKEN>`. Sem a variável, fechada.

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = process.env.QUALIS_TOKEN;
  if (!token || !iguais(req.headers.get("authorization") ?? "", `Bearer ${token}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const rows = await db()`select ident, criado_em as "criadoEm" from links_turmas where apagado_em is null order by criado_em`;
    return NextResponse.json({ geradoEm: new Date().toISOString(), turmas: rows });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
