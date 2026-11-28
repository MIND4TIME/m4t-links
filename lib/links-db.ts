import { db } from "@/lib/db";
import type { Programa, TurmaLink } from "@/lib/links";

// Leitura/escrita das tabelas dos Links (db/015_links.sql). Só server-side.

export async function lerProgramas(soAtivos: boolean): Promise<Programa[]> {
  const rows = await db()`
    select p.id, p.codigo, p.nome, p.tipo, p.ativo, p.ordem, p.arquivado_em as "arquivadoEm",
           coalesce(json_agg(json_build_object(
             'lingua', l.lingua, 'assessmentUrl', l.assessment_url, 'evaluationUrl', l.evaluation_url,
             'materialUrl', l.material_url, 'emailAssunto', l.email_assunto, 'emailCorpo', l.email_corpo
           ) order by l.lingua desc) filter (where l.lingua is not null), '[]') as linguas
    from links_programas p
    left join links_programa_linguas l on l.programa_id = p.id
    where ${!soAtivos} or (p.ativo and p.arquivado_em is null)
    group by p.id
    order by p.tipo desc, p.ordem, p.codigo`;
  return rows as unknown as Programa[];
}

/** Submissões no Tally por identificador (?client= normalizado). */
async function respostasPorIdent(idents: string[]): Promise<Map<string, number>> {
  if (!idents.length) return new Map();
  const rows = await db()`
    select btrim(regexp_replace(client_raw, '[[:space:]]+', ' ', 'g')) as ident,
           count(distinct coalesce(submission_id, respondent_id))::int as n
    from rse_responses
    where btrim(regexp_replace(client_raw, '[[:space:]]+', ' ', 'g')) = any(${idents})
    group by 1`;
  return new Map((rows as { ident: string; n: number }[]).map((r) => [r.ident, r.n]));
}

export async function lerTurmas(ids?: string[], apagadas = false): Promise<TurmaLink[]> {
  const rows = (await db()`
    select t.id, t.apagado_em as "apagadoEm", t.arquivado_em as "arquivadoEm", t.programa_id as "programaId", t.programa_codigo as "programaCodigo", p.nome as "programaNome",
           t.lingua, t.cliente, t.turma, to_char(t.data_inicio, 'YYYY-MM-DD') as "dataInicio", t.ident,
           t.assessment_url as "assessmentUrl", t.evaluation_url as "evaluationUrl", t.origem,
           t.criado_em as "criadoEm", t.assessment_enviado_em as "assessmentEnviadoEm"
    from links_turmas t
    left join links_programas p on p.id = t.programa_id
    where (t.apagado_em is not null) = ${apagadas} and (${ids ?? null}::uuid[] is null or t.id = any(${ids ?? null}::uuid[]))
    order by case when ${apagadas} then t.apagado_em end desc nulls last, t.cliente, t.criado_em desc`) as unknown as Omit<TurmaLink, "respostas">[];
  const n = await respostasPorIdent(rows.map((r) => r.ident));
  return rows.map((r) => ({ ...r, respostas: n.get(r.ident) ?? 0 }));
}

export async function respostasDe(ident: string): Promise<number> {
  return (await respostasPorIdent([ident])).get(ident) ?? 0;
}

/** Siglas já usadas (turmas criadas + respostas), para sugerir no campo Cliente. */
export async function clientesConhecidos(): Promise<string[]> {
  const rows = await db()`
    select distinct c from (
      select cliente as c from links_turmas where apagado_em is null
      union select upper(sigla) from rse_responses where sigla is not null and sigla <> ''
    ) x where c is not null order by c`;
  return (rows as { c: string }[]).map((r) => r.c);
}

/** QUALIS: a turma sai da folha "Cursos Todos" (o script apaga as linhas geradas dela). */
export async function excluirNoQualis(ident: string): Promise<void> {
  await db()`
    insert into qualis_turmas (ident, excluida, nota)
    values (${ident}, true, 'Links: turma apagada')
    on conflict (ident) do update set excluida = true, novo_ident = null,
      nota = coalesce(qualis_turmas.nota || ' · ', '') || 'Links: turma apagada', updated_at = now()`;
}

/** QUALIS: identificador corrigido → a linha da turma antiga passa a ter o OP_ID novo. */
export async function renomearNoQualis(antigo: string, novo: string): Promise<void> {
  await reativarNoQualis([novo]);
  await db()`
    insert into qualis_turmas (ident, novo_ident, nota)
    values (${antigo}, ${novo}, 'Links: identificador corrigido')
    on conflict (ident) do update set novo_ident = ${novo}, excluida = false, updated_at = now()`;
}

/**
 * Turma restaurada ou recriada: retira a exclusão que os Links puseram no QUALIS.
 * Só desfaz o que os Links fizeram: tira a nota "Links: turma apagada" e o excluida; se a regra
 * ficar vazia (sem renomear, valores fixos, "quem deu?" nem notas da curadoria), apaga a linha.
 */
export async function reativarNoQualis(idents: string[]): Promise<void> {
  if (!idents.length) return;
  await db()`
    update qualis_turmas set excluida = false, updated_at = now(),
      nota = nullif(btrim(replace(replace(nota, ' · Links: turma apagada', ''), 'Links: turma apagada', '')), '')
    where ident = any(${idents}) and excluida and nota like '%Links: turma apagada%'`;
  await db()`
    delete from qualis_turmas
    where ident = any(${idents}) and not excluida and novo_ident is null and not manual
      and nps is null and formador is null and quem is null and nota is null`;
}
