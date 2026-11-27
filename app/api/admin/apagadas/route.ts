import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lerTurmas, reativarNoQualis } from "@/lib/links-db";

// Admin → turmas apagadas. Atrás da password de admin (proxy.ts: /api/admin).
// GET: as apagadas, mais recentes primeiro. POST { id }: restaura — volta à lista da equipa e ao
// QUALIS (retira a exclusão). Recusa se entretanto alguém criou outra turma com o mesmo identificador.

export const dynamic = "force-dynamic";

const erro = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function GET() {
  try {
    return NextResponse.json({ turmas: await lerTurmas(undefined, true) });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { id } = (await req.json()) as { id?: string };
    if (!id) return erro("Falta o id.");
    const [t] = (await db()`select ident from links_turmas where id = ${id} and apagado_em is not null`) as { ident: string }[];
    if (!t) return erro("Turma apagada não encontrada.", 404);
    const viva = await db()`select 1 from links_turmas where ident = ${t.ident} and apagado_em is null`;
    if (viva.length) return erro(`Já existe outra turma ativa com o identificador ${t.ident}.`, 409);
    await db()`update links_turmas set apagado_em = null where id = ${id}`;
    await reativarNoQualis([t.ident]);
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}
