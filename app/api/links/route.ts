import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientesConhecidos, lerProgramas, lerTurmas, reativarNoQualis } from "@/lib/links-db";
import { limpar, limparCliente, linkComClient, montarIdent, turmaComMes, type Lingua } from "@/lib/links";

// /api/links — turmas e os seus links/QR. Atrás da password da equipa.
// GET: programas ativos + turmas (com nº de respostas) + clientes conhecidos.
// POST: cria várias turmas de uma vez (mesmo programa, língua e cliente).

export const dynamic = "force-dynamic";

const erro = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function GET() {
  try {
    const [programas, turmas, clientes] = await Promise.all([lerProgramas(true), lerTurmas(), clientesConhecidos()]);
    return NextResponse.json({ programas, turmas, clientes });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}

interface NovaTurma {
  turma?: string;
  data?: string;
}

export async function POST(req: NextRequest) {
  try {
    const b = (await req.json()) as { lingua?: Lingua; programaId?: string; cliente?: string; turmas?: NovaTurma[] };
    const lingua = b.lingua === "EN" ? "EN" : "PT";
    const cliente = limparCliente(b.cliente ?? "");
    if (!cliente) return erro("Falta o cliente.");
    const programa = (await lerProgramas(true)).find((p) => p.id === b.programaId);
    if (!programa) return erro("Escolhe um programa.");
    const pl = programa.linguas.find((l) => l.lingua === lingua);
    if (!pl) return erro(`O programa ${programa.codigo} não tem links em ${lingua}.`);

    const linhas = (b.turmas ?? [])
      .map((t) => ({ turma: turmaComMes(t.turma ?? "", t.data), data: /^\d{4}-\d{2}-\d{2}$/.test(t.data ?? "") ? t.data! : null }))
      .filter((t) => t.turma);
    if (!linhas.length) return erro("Acrescenta pelo menos uma turma.");
    const semData = linhas.filter((t) => !t.data).map((t) => t.turma);
    if (semData.length) return erro(`Falta a data de início: ${semData.join(", ")}`);

    const novas = linhas.map((t) => {
      const ident = montarIdent(cliente, programa.codigo, t.turma);
      return { ...t, ident, assessment: linkComClient(pl.assessmentUrl, ident), evaluation: linkComClient(pl.evaluationUrl, ident) };
    });
    const idents = novas.map((n) => n.ident);
    const repetidas = idents.filter((x, i) => idents.indexOf(x) !== i);
    if (repetidas.length) return erro(`Turma repetida no pedido: ${[...new Set(repetidas)].join(", ")}`);
    const existentes = (await db()`select ident from links_turmas where apagado_em is null and ident = any(${idents})`) as { ident: string }[];
    if (existentes.length) return erro(`Já existe: ${existentes.map((e) => e.ident).join(", ")}`, 409);

    const criadas = (await db()`
      insert into links_turmas (programa_id, programa_codigo, lingua, cliente, turma, data_inicio, ident, assessment_url, evaluation_url)
      select ${programa.id}::uuid, ${programa.codigo}, ${lingua}, ${cliente}, x.turma, x.data::date, x.ident, x.assessment, x.evaluation
      from json_to_recordset(${JSON.stringify(novas)}::json) as x(turma text, data text, ident text, assessment text, evaluation text)
      returning id`) as { id: string }[];
    await reativarNoQualis(idents);
    return NextResponse.json({ turmas: await lerTurmas(criadas.map((c) => c.id)) });
  } catch (e: unknown) {
    const msg = (e as Error).message;
    if (/links_turmas_ident_vivo_idx/.test(msg)) return erro("Uma destas turmas já existe.", 409);
    return erro(limpar(msg), 500);
  }
}
