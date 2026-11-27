import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lerProgramas } from "@/lib/links-db";
import type { Lingua, ProgramaLingua } from "@/lib/links";

// Admin → Programas: os programas (standard e custom) que a equipa usa para criar turmas.
// Atrás da password de admin (proxy.ts: /api/admin) — só quem gere os modelos.
// GET: todos (ativos e desativados). POST: cria/atualiza um programa e as suas línguas.
// DELETE ?id=: desativa (some da lista da equipa; as turmas já criadas ficam como estão).
// PATCH { id, arquivar }: arquivar (arquivado_em + escondido da equipa) ou restaurar (volta escondido,
// ativo=false — liga-se o interruptor quando for para a equipa o ver). Nunca apaga nada.

export const dynamic = "force-dynamic";

const erro = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const txt = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export async function GET() {
  try {
    return NextResponse.json({ programas: await lerProgramas(false) });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const b = (await req.json()) as {
      id?: string; codigo?: string; nome?: string; tipo?: string; ativo?: boolean; ordem?: number; linguas?: Partial<ProgramaLingua>[];
    };
    const codigo = txt(b.codigo)?.toUpperCase().replace(/\s+/g, "");
    const nome = txt(b.nome);
    if (!codigo || !nome) return erro("O programa precisa de código e nome.");
    const tipo = b.tipo === "custom" ? "custom" : "standard";
    const linguas = (b.linguas ?? []).filter((l): l is Partial<ProgramaLingua> & { lingua: Lingua } => l.lingua === "PT" || l.lingua === "EN");
    for (const l of linguas) {
      for (const u of [l.assessmentUrl, l.evaluationUrl, l.materialUrl]) {
        if (txt(u) && !/^https?:\/\//.test(txt(u)!)) return erro(`Link inválido em ${l.lingua}: ${u}`);
      }
      if (!txt(l.evaluationUrl) && !txt(l.assessmentUrl)) return erro(`${l.lingua}: falta pelo menos um formulário.`);
    }

    const dup = await db()`select id from links_programas where codigo = ${codigo} and id is distinct from ${b.id ?? null}::uuid`;
    if (dup.length) return erro(`Já existe um programa com o código ${codigo}.`, 409);

    const [p] = (b.id
      ? await db()`update links_programas set codigo = ${codigo}, nome = ${nome}, tipo = ${tipo}, ativo = ${b.ativo !== false},
          ordem = ${b.ordem ?? 0}, updated_at = now() where id = ${b.id} returning id`
      : await db()`insert into links_programas (codigo, nome, tipo, ativo, ordem)
          values (${codigo}, ${nome}, ${tipo}, ${b.ativo !== false}, ${b.ordem ?? 100}) returning id`) as { id: string }[];
    if (!p) return erro("Programa não encontrado.", 404);

    // As línguas enviadas substituem as que lá estavam (uma língua retirada deixa de existir).
    await db()`delete from links_programa_linguas where programa_id = ${p.id} and not (lingua = any(${linguas.map((l) => l.lingua)}))`;
    for (const l of linguas) {
      await db()`
        insert into links_programa_linguas (programa_id, lingua, assessment_url, evaluation_url, material_url, email_assunto, email_corpo)
        values (${p.id}, ${l.lingua}, ${txt(l.assessmentUrl)}, ${txt(l.evaluationUrl)}, ${txt(l.materialUrl)}, ${txt(l.emailAssunto)}, ${txt(l.emailCorpo)})
        on conflict (programa_id, lingua) do update set assessment_url = excluded.assessment_url, evaluation_url = excluded.evaluation_url,
          material_url = excluded.material_url, email_assunto = excluded.email_assunto, email_corpo = excluded.email_corpo, updated_at = now()`;
    }
    const programa = (await lerProgramas(false)).find((x) => x.id === p.id);
    return NextResponse.json({ programa });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return erro("Falta o id.");
    await db()`update links_programas set ativo = false, updated_at = now() where id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const b = (await req.json()) as { id?: string; arquivar?: boolean };
    if (!b.id) return erro("Falta o id.");
    const rows = b.arquivar
      ? await db()`update links_programas set arquivado_em = now(), ativo = false, updated_at = now() where id = ${b.id} returning id`
      : await db()`update links_programas set arquivado_em = null, ativo = false, updated_at = now() where id = ${b.id} returning id`;
    if (!rows.length) return erro("Programa não encontrado.", 404);
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return erro((e as Error).message, 500);
  }
}
