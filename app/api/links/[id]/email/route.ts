import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lerProgramas, lerTurmas } from "@/lib/links-db";
import { gmailCompose } from "@/lib/links";

// POST /api/links/:id/email — marca o assessment como enviado (agora) e devolve o link do Gmail
// com o email de boas-vindas do programa já escrito. Quem envia é a pessoa, no Gmail dela.

export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const [t] = await lerTurmas([id]);
    if (!t) return NextResponse.json({ error: "Turma não encontrada." }, { status: 404 });
    const prog = (await lerProgramas(false)).find((p) => p.id === t.programaId);
    const pl = prog?.linguas.find((l) => l.lingua === t.lingua) ?? null;
    await db()`update links_turmas set assessment_enviado_em = now() where id = ${id}`;
    return NextResponse.json({ url: gmailCompose(t, pl, prog?.nome ?? t.programaNome ?? t.programaCodigo) });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
