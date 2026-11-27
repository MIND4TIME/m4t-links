import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { excluirNoQualis } from "@/lib/links-db";

// POST /api/links/apagar { ids } — apagar várias turmas de uma vez (mesmo efeito do DELETE de cada).

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { ids } = (await req.json()) as { ids?: string[] };
    if (!ids?.length) return NextResponse.json({ error: "Nada selecionado." }, { status: 400 });
    const rows = (await db()`
      update links_turmas set apagado_em = now() where id = any(${ids}::uuid[]) and apagado_em is null returning ident`) as { ident: string }[];
    for (const r of rows) await excluirNoQualis(r.ident);
    return NextResponse.json({ apagadas: rows.length });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
