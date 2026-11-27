import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { excluirNoQualis, lerProgramas, lerTurmas, renomearNoQualis, respostasDe } from "@/lib/links-db";
import { limparCliente, linkComClient, montarIdent, turmaComMes, type Lingua } from "@/lib/links";

// /api/links/:id
// PATCH: corrige cliente / turma / data / língua. O identificador só muda enquanto não houver
//        respostas no Tally — depois disso as respostas já estão presas a ele (corrigir na Curadoria).
//        Mudar o identificador renomeia também a linha no QUALIS.
// DELETE: apaga a turma (a linha fica, com apagado_em) e tira-a do QUALIS.

export const dynamic = "force-dynamic";

const erro = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const [atual] = await lerTurmas([id]);
    if (!atual) return erro("Turma não encontrada.", 404);
    const b = (await req.json()) as { cliente?: string; turma?: string; data?: string | null; lingua?: Lingua };

    const data = b.data === undefined ? atual.dataInicio : b.data && /^\d{4}-\d{2}-\d{2}$/.test(b.data) ? b.data : null;
    if (!data) return erro("Falta a data de início.");
    const cliente = b.cliente === undefined ? atual.cliente : limparCliente(b.cliente);
    if (!cliente) return erro("Falta o cliente.");
    const turma = b.turma === undefined ? atual.turma : turmaComMes(b.turma, data);
    if (!turma) return erro("Falta a turma.");
    const lingua: Lingua = b.lingua === "EN" || b.lingua === "PT" ? b.lingua : atual.lingua;

    const ident = montarIdent(cliente, atual.programaCodigo, turma);
    const mudaIdent = ident !== atual.ident;
    if (mudaIdent || lingua !== atual.lingua) {
      const n = await respostasDe(atual.ident);
      if (n > 0)
        return erro(`Esta turma já tem ${n} resposta${n > 1 ? "s" : ""} no Tally com o identificador atual — já não pode mudar aqui. Corrige na Curadoria.`, 409);
    }
    if (mudaIdent) {
      const dup = await db()`select 1 from links_turmas where apagado_em is null and ident = ${ident} and id <> ${id}`;
      if (dup.length) return erro(`Já existe a turma ${ident}.`, 409);
    }

    const pl = (await lerProgramas(false)).find((p) => p.id === atual.programaId)?.linguas.find((l) => l.lingua === lingua);
    // Turmas vindas da Sheet sem programa ligado: mantém os links, só troca o ?client=.
    const base = (url: string | null) => url?.replace(/[?&]client=.*$/, "") ?? null;
    const assessment = linkComClient(pl ? pl.assessmentUrl : base(atual.assessmentUrl), ident);
    const evaluation = linkComClient(pl ? pl.evaluationUrl : base(atual.evaluationUrl), ident);

    await db()`
      update links_turmas set cliente = ${cliente}, turma = ${turma}, data_inicio = ${data}::date, lingua = ${lingua},
        ident = ${ident}, assessment_url = ${assessment}, evaluation_url = ${evaluation}
      where id = ${id}`;
    if (mudaIdent) await renomearNoQualis(atual.ident, ident);
    const [nova] = await lerTurmas([id]);
    return NextResponse.json({ turma: nova });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const rows = (await db()`update links_turmas set apagado_em = now() where id = ${id} and apagado_em is null returning ident`) as { ident: string }[];
    if (!rows.length) return erro("Turma não encontrada.", 404);
    await excluirNoQualis(rows[0].ident);
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}
