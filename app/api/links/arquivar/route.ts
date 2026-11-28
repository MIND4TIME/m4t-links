import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// POST /api/links/arquivar { ids, arquivar } — arquivar (ou restaurar) turmas.
// Arquivar só a tira da lista principal: não mexe no QUALIS, nos links nem nas respostas.

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { ids, arquivar } = (await req.json()) as { ids?: string[]; arquivar?: boolean };
    if (!ids?.length) return NextResponse.json({ error: "Nada selecionado." }, { status: 400 });
    const rows = arquivar
      ? await db()`update links_turmas set arquivado_em = now() where id = any(${ids}::uuid[]) and apagado_em is null and arquivado_em is null returning id`
      : await db()`update links_turmas set arquivado_em = null where id = any(${ids}::uuid[]) and arquivado_em is not null returning id`;
    return NextResponse.json({ alteradas: rows.length });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
