// Importa uma vez o histórico da Sheet GeneratedLinks (scripts/import/generated-links.json) para
// links_turmas (origem 'sheet'). Idempotente: turma cujo identificador já existe é saltada.
// Regras: identificador repetido → fica uma (a mais recente, com a data de envio mais recente);
// "TESTE…" fica de fora (o QUALIS também os ignora); datas de início absurdas (0202, 1996) → vazias;
// língua em falta → PT. O programa sai do identificador ("CLIENTE CODIGO TURMA").
// Uso: node scripts/import-generated-links.mjs          (só mostra)
//      node scripts/import-generated-links.mjs --aplicar
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
process.loadEnvFile(".env.local");
const sql = neon(process.env.DATABASE_URL);
const aplicar = process.argv.includes("--aplicar");
const d = JSON.parse(readFileSync("scripts/import/generated-links.json", "utf8"));

const progs = await sql`select p.id, p.codigo, json_agg(l.*) as linguas from links_programas p join links_programa_linguas l on l.programa_id = p.id group by p.id`;
const porCodigo = new Map(progs.map((p) => [p.codigo, p]));
const link = (base, ident) => (base ? `${base}${base.includes("?") ? "&" : "?"}client=${encodeURIComponent(ident)}` : null);
const lisboa = (s) => { // "2025/05/20 08:53:01" (hora de Lisboa) → ISO
  const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})(?: (\d{1,2}):(\d{2}):(\d{2}))?/.exec(s ?? "");
  if (!m) return null;
  const p = (x) => String(x ?? 0).padStart(2, "0");
  return `${m[1]}-${p(m[2])}-${p(m[3])}T${p(m[4])}:${p(m[5])}:${p(m[6])}`; // timestamp sem fuso → at time zone abaixo
};

const porIdent = new Map();
const fora = [];
d.G.forEach((identRaw, i) => {
  const ident = identRaw.trim().replace(/\s+/g, " ");
  if (/^teste\b/i.test(ident)) return fora.push(`teste: ${ident}`);
  const tok = ident.split(" ");
  const k = tok.findIndex((t, j) => j > 0 && porCodigo.has(t));
  if (k < 0) return fora.push(`sem programa: ${ident}`);
  const [ts, lang, data] = d.A[i];
  const r = {
    ident, cliente: tok.slice(0, k).join(" "), codigo: tok[k], turma: tok.slice(k + 1).join(" ") || "—",
    lingua: lang === "EN" ? "EN" : "PT", criado: lisboa(ts),
    data: /^(2024|2025|2026|2027|2028)-\d{2}-\d{2}$/.test(data ?? "") ? data : null,
    enviado: lisboa(d.K[i]),
  };
  const ant = porIdent.get(ident);
  if (ant) {
    if (r.criado < ant.criado) { r.criado = ant.criado; r.data ??= ant.data; Object.assign(r, { lingua: ant.lingua === r.lingua ? r.lingua : ant.lingua }); }
    r.data ??= ant.data;
    r.enviado = [r.enviado, ant.enviado].filter(Boolean).sort().pop() ?? null;
  }
  porIdent.set(ident, r);
});

const existentes = new Set((await sql`select ident from links_turmas where apagado_em is null`).map((x) => x.ident));
const novas = [...porIdent.values()].filter((r) => !existentes.has(r.ident));
console.log(`linhas na Sheet: ${d.G.length} · turmas únicas: ${porIdent.size} · já existiam: ${porIdent.size - novas.length} · a importar: ${novas.length}`);
fora.forEach((f) => console.log("  fora —", f));
console.log("  ex.:", novas.slice(0, 3).map((r) => `${r.ident} [${r.cliente} | ${r.codigo} | ${r.turma}] ${r.lingua} ${r.data ?? "-"}`).join(" · "));
if (!aplicar) { console.log("(dry-run — correr com --aplicar)"); process.exit(0); }

const linhas = novas.map((r) => {
  const p = porCodigo.get(r.codigo);
  const pl = p.linguas.find((l) => l.lingua === r.lingua) ?? p.linguas[0];
  return { ...r, programa_id: p.id, assessment: link(pl.assessment_url, r.ident), evaluation: link(pl.evaluation_url, r.ident) };
});
await sql`
  insert into links_turmas (programa_id, programa_codigo, lingua, cliente, turma, data_inicio, ident, assessment_url, evaluation_url, origem, criado_em, assessment_enviado_em)
  select x.programa_id, x.codigo, x.lingua, x.cliente, x.turma, x.data::date, x.ident, x.assessment, x.evaluation, 'sheet',
         coalesce(x.criado::timestamp at time zone 'Europe/Lisbon', now()), x.enviado::timestamp at time zone 'Europe/Lisbon'
  from json_to_recordset(${JSON.stringify(linhas)}::json) as x(programa_id uuid, codigo text, lingua text, cliente text, turma text,
       data text, ident text, assessment text, evaluation text, criado text, enviado text)`;
const [{ n }] = await sql`select count(*)::int as n from links_turmas where origem = 'sheet' and apagado_em is null`;
console.log(`importadas. links_turmas (origem sheet): ${n}`);
