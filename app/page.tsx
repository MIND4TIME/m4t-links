"use client";

// / (Turmas) — a equipa cria turmas (várias de uma vez) e tira daqui os links do assessment e da
// avaliação, o QR e o email de boas-vindas. Substitui o Apps Script "LINK + QR CODE GENERATOR".
// Os programas (standard e custom) vêm de /admin (Programas); aqui só se escolhem.
// Identificador = "CLIENTE CODIGO TURMA" — só se pode corrigir enquanto o Tally não tiver respostas.
// Apagar uma turma tira-a também do QUALIS (folha "Cursos Todos"); as respostas nunca são apagadas.
// Arquivar só a tira da lista principal (vai para "Turmas arquivadas", recolhida); não mexe no QUALIS.

import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import Modal from "@/components/Modal";
import { BRAND } from "@/lib/brand";
import { dataPt, montarIdent, turmaComMes, type Lingua, type Programa, type TurmaLink } from "@/lib/links";

interface Dados {
  programas: Programa[];
  turmas: TurmaLink[];
  clientes: string[];
}

interface Linha {
  key: number;
  turma: string;
  data: string;
}

let seq = 0;
const novaLinha = (turma = "", data = ""): Linha => ({ key: ++seq, turma, data });

const input = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#3a9fa4]";
const label = "block text-xs text-gray-500 mb-1";

function Chip({ children, tom = "cinza" }: { children: React.ReactNode; tom?: "cinza" | "teal" | "verde" | "ambar" }) {
  const c = {
    cinza: { bg: "#f3f4f6", fg: "#4b5563" },
    teal: { bg: `${BRAND.teal}14`, fg: BRAND.teal },
    verde: { bg: "#ecfdf5", fg: "#047857" },
    ambar: { bg: "#fffbeb", fg: "#b45309" },
  }[tom];
  return (
    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: c.bg, color: c.fg }}>
      {children}
    </span>
  );
}

function Segmentos<T extends string>({ valor, opcoes, onChange }: { valor: T; opcoes: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex bg-gray-50 rounded-xl p-1 border border-gray-200/60">
      {opcoes.map(([v, nome]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`px-3 py-1 rounded-lg text-sm font-medium transition ${valor === v ? "text-white shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
          style={valor === v ? { background: BRAND.teal } : undefined}
        >
          {nome}
        </button>
      ))}
    </div>
  );
}

function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null);
  const copiar = useCallback(async (texto: string, chave: string) => {
    await navigator.clipboard.writeText(texto);
    setCopiado(chave);
    setTimeout(() => setCopiado((c) => (c === chave ? null : c)), 1500);
  }, []);
  return { copiado, copiar };
}

function LinkLinha({ rotulo, url, chave, copiado, copiar }: { rotulo: string; url: string | null; chave: string; copiado: string | null; copiar: (t: string, k: string) => void }) {
  return (
    <div>
      <p className="text-xs text-gray-500 mb-1">{rotulo}</p>
      {url ? (
        <div className="flex items-center gap-2">
          <a href={url} target="_blank" rel="noreferrer" className="flex-1 min-w-0 truncate text-sm px-3 py-2 rounded-lg bg-gray-50 border border-gray-100 text-gray-700 hover:text-gray-900">
            {url}
          </a>
          <button onClick={() => copiar(url, chave)} className="shrink-0 text-xs font-medium px-3 py-2 rounded-lg border transition hover:bg-gray-50" style={{ color: BRAND.teal, borderColor: `${BRAND.teal}55` }}>
            {copiado === chave ? "Copiado ✓" : "Copiar"}
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-400">Este programa não tem {rotulo.toLowerCase()}.</p>
      )}
    </div>
  );
}

function Qr({ url, nome, tamanho = 160 }: { url: string; nome: string; tamanho?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(url, { width: 600, margin: 1 }).then(setSrc, () => setSrc(null));
  }, [url]);
  if (!src) return <div style={{ width: tamanho, height: tamanho }} className="bg-gray-50 rounded-lg" />;
  return (
    <div className="flex flex-col items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`QR da avaliação — ${nome}`} style={{ width: tamanho, height: tamanho }} className="rounded-lg border border-gray-100" />
      <a href={src} download={`${nome}.png`} className="text-xs font-medium px-3 py-1.5 rounded-lg border transition hover:bg-gray-50" style={{ color: BRAND.teal, borderColor: `${BRAND.teal}55` }}>
        Descarregar QR
      </a>
    </div>
  );
}

/** Painel com os links e o QR de uma turma (usado no "acabadas de criar" e no modal). */
function PainelLinks({ t }: { t: TurmaLink }) {
  const { copiado, copiar } = useCopiar();
  return (
    <div className="flex flex-col sm:flex-row gap-5">
      <div className="flex-1 min-w-0 space-y-3">
        <LinkLinha rotulo="Assessment" url={t.assessmentUrl} chave="a" copiado={copiado} copiar={copiar} />
        <LinkLinha rotulo="Avaliação" url={t.evaluationUrl} chave="e" copiado={copiado} copiar={copiar} />
        <button onClick={() => copiar(t.ident, "i")} className="text-xs text-gray-400 hover:text-gray-700">
          {copiado === "i" ? "Identificador copiado ✓" : "Copiar identificador"}
        </button>
      </div>
      {t.evaluationUrl && <Qr url={t.evaluationUrl} nome={t.ident} tamanho={140} />}
    </div>
  );
}

export default function LinksPage() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Formulário de criação
  const [lingua, setLingua] = useState<Lingua>("PT");
  const [programaId, setProgramaId] = useState("");
  const [cliente, setCliente] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([novaLinha()]);
  const [aCriar, setACriar] = useState(false);
  const [erroCriar, setErroCriar] = useState<string | null>(null);
  const [criadas, setCriadas] = useState<TurmaLink[]>([]);

  // Lista
  const [filtro, setFiltro] = useState("");
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  const [verLinks, setVerLinks] = useState<TurmaLink | null>(null);
  const [editar, setEditar] = useState<TurmaLink | null>(null);
  const [apagar, setApagar] = useState<TurmaLink[] | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch("/api/links");
    const j = await r.json();
    if (!r.ok) return setErro(j.error ?? "Erro a carregar.");
    setDados(j);
    setProgramaId((id) => id || j.programas[0]?.id || "");
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const programa = dados?.programas.find((p) => p.id === programaId) ?? null;
  const linguasDoPrograma = programa?.linguas.map((l) => l.lingua) ?? [];
  useEffect(() => {
    if (programa && !linguasDoPrograma.includes(lingua) && linguasDoPrograma.length) setLingua(linguasDoPrograma[0]);
  }, [programa, linguasDoPrograma, lingua]);

  const preview = (l: Linha) => (cliente.trim() && l.turma.trim() && programa ? montarIdent(cliente, programa.codigo, turmaComMes(l.turma, l.data)) : null);
  const existentes = useMemo(() => new Set(dados?.turmas.map((t) => t.ident)), [dados]);

  function acrescentar(n: number) {
    setLinhas((ls) => {
      const ultima = ls[ls.length - 1];
      const m = /^T(\d+)/i.exec(ultima?.turma.trim() ?? "");
      const base = m ? Number(m[1]) : 0;
      const novas = Array.from({ length: n }, (_, i) => novaLinha(m || !ultima?.turma ? `T${base + i + 1}` : "", ultima?.data ?? ""));
      // Primeira linha vazia: aproveita-a em vez de a deixar para trás
      if (ls.length === 1 && !ls[0].turma && !ls[0].data) return novas;
      return [...ls, ...novas];
    });
  }

  async function criar() {
    setErroCriar(null);
    setACriar(true);
    const r = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lingua, programaId, cliente, turmas: linhas.filter((l) => l.turma.trim()).map(({ turma, data }) => ({ turma, data })) }),
    });
    const j = await r.json();
    setACriar(false);
    if (!r.ok) return setErroCriar(j.error ?? "Erro a criar.");
    setCriadas(j.turmas);
    setLinhas([novaLinha()]);
    setCliente("");
    carregar();
  }

  async function enviarEmail(t: TurmaLink) {
    const w = window.open("", "_blank"); // abrir já (senão o browser bloqueia o pop-up depois do await)
    const r = await fetch(`/api/links/${t.id}/email`, { method: "POST" });
    const j = await r.json();
    if (!r.ok) {
      w?.close();
      return alert(j.error ?? "Erro.");
    }
    if (w) w.location.href = j.url;
    else window.open(j.url, "_blank");
    // Visto verde já, sem esperar pelo recarregar da lista
    const agora = new Date().toISOString();
    setDados((d) => d && { ...d, turmas: d.turmas.map((x) => (x.id === t.id ? { ...x, assessmentEnviadoEm: agora } : x)) });
    carregar();
  }

  const passaFiltro = useCallback(
    (t: TurmaLink) => {
      const f = filtro.trim().toLowerCase();
      return !f || t.ident.toLowerCase().includes(f) || (t.programaNome ?? "").toLowerCase().includes(f);
    },
    [filtro]
  );
  const grupos = useMemo(() => {
    const map = new Map<string, TurmaLink[]>();
    for (const t of dados?.turmas ?? []) {
      if (t.arquivadoEm || !passaFiltro(t)) continue;
      (map.get(t.cliente) ?? map.set(t.cliente, []).get(t.cliente)!).push(t);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [dados, passaFiltro]);
  const arquivadas = useMemo(
    () => (dados?.turmas ?? []).filter((t) => t.arquivadoEm).sort((a, b) => b.arquivadoEm!.localeCompare(a.arquivadoEm!)),
    [dados]
  );
  const arquivadasVisiveis = arquivadas.filter(passaFiltro);

  async function arquivar(ids: string[], arquivar: boolean) {
    setErro(null);
    const r = await fetch("/api/links/arquivar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, arquivar }) });
    if (!r.ok) setErro((await r.json()).error ?? "Erro a arquivar.");
    setSelecionadas(new Set());
    carregar();
  }

  const visiveis = grupos.flatMap(([, ts]) => ts);
  const todasSel = visiveis.length > 0 && visiveis.every((t) => selecionadas.has(t.id));
  const alternar = (id: string) =>
    setSelecionadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const standard = dados?.programas.filter((p) => p.tipo === "standard") ?? [];
  const custom = dados?.programas.filter((p) => p.tipo === "custom") ?? [];
  const nValidas = linhas.filter((l) => l.turma.trim()).length;

  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: BRAND.teal }}>Links</h1>
          <p className="text-sm text-gray-500 mt-1">Cria as turmas e partilha os links do assessment e da avaliação. O identificador é o que liga as respostas do Tally ao relatório e ao QUALIS.</p>
        </div>

        {erro && <p className="text-red-500 text-sm">{erro}</p>}

        {/* ── Criar turmas ───────────────────────────────────────── */}
        <section className="bg-white rounded-xl shadow-sm p-5 space-y-5">
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500">Novas turmas</h2>
          <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_1fr] gap-4 items-end">
            <div>
              <span className={label}>Língua</span>
              <Segmentos<Lingua>
                valor={lingua}
                onChange={setLingua}
                opcoes={(["PT", "EN"] as Lingua[]).filter((l) => !programa || linguasDoPrograma.includes(l)).map((l) => [l, l === "PT" ? "Português" : "English"])}
              />
            </div>
            <div>
              <label className={label}>Programa *</label>
              <select value={programaId} onChange={(e) => setProgramaId(e.target.value)} className={input}>
                {standard.length > 0 && (
                  <optgroup label="Standard">
                    {standard.map((p) => (
                      <option key={p.id} value={p.id}>{p.codigo} — {p.nome}</option>
                    ))}
                  </optgroup>
                )}
                {custom.length > 0 && (
                  <optgroup label="Custom">
                    {custom.map((p) => (
                      <option key={p.id} value={p.id}>{p.codigo} — {p.nome}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <div>
              <label className={label}>Cliente (sigla) *</label>
              <input
                value={cliente}
                onChange={(e) => setCliente(e.target.value.toUpperCase())}
                list="clientes-conhecidos"
                placeholder="Ex.: CTW"
                className={input}
              />
              <datalist id="clientes-conhecidos">
                {dados?.clientes.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
          </div>

          <div className="space-y-2">
            <div className="hidden sm:grid grid-cols-[1fr_11rem_1.4fr_2rem] gap-3 text-xs text-gray-500">
              <span>Turma *</span>
              <span>Início *</span>
              <span>Identificador</span>
              <span />
            </div>
            {linhas.map((l, i) => {
              const id = preview(l);
              const dup = id && existentes.has(id);
              return (
                <div key={l.key} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_11rem_1.4fr_2rem] gap-2 sm:gap-3 items-center">
                  <input
                    value={l.turma}
                    onChange={(e) => setLinhas((ls) => ls.map((x) => (x.key === l.key ? { ...x, turma: e.target.value } : x)))}
                    placeholder="T7  (o mês junta-se sozinho)"
                    className={input}
                    autoFocus={i === linhas.length - 1 && i > 0}
                  />
                  <input
                    type="date"
                    value={l.data}
                    onChange={(e) => setLinhas((ls) => ls.map((x) => (x.key === l.key ? { ...x, data: e.target.value } : x)))}
                    className={input}
                  />
                  <span className={`col-span-2 sm:col-span-1 text-sm truncate ${dup ? "text-red-500" : id ? "text-gray-800 font-medium" : "text-gray-300"}`}>
                    {id ? (dup ? `${id} — já existe` : id) : "—"}
                  </span>
                  <button
                    onClick={() => setLinhas((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [novaLinha()]))}
                    className="hidden sm:block text-gray-300 hover:text-red-500 transition text-lg leading-none"
                    title="Retirar"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
            <div className="flex gap-2 pt-1">
              <button onClick={() => acrescentar(1)} className="text-sm px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">+ Turma</button>
              <button onClick={() => acrescentar(5)} className="text-sm px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">+ 5 turmas</button>
            </div>
          </div>

          {erroCriar && <p className="text-red-500 text-sm">{erroCriar}</p>}
          <div className="flex justify-end">
            <button
              onClick={criar}
              disabled={aCriar || !nValidas || !cliente.trim() || !programa}
              className="px-5 py-2 rounded-lg text-white text-sm font-semibold transition hover:opacity-90 disabled:opacity-40"
              style={{ background: BRAND.teal }}
            >
              {aCriar ? "A criar…" : nValidas > 1 ? `Criar ${nValidas} turmas` : "Criar turma"}
            </button>
          </div>
        </section>

        {/* ── Acabadas de criar ─────────────────────────────────── */}
        {criadas.length > 0 && (
          <section className="bg-white rounded-xl shadow-sm p-5 space-y-4 border" style={{ borderColor: `${BRAND.teal}40` }}>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: BRAND.teal }}>
                Criada{criadas.length > 1 ? "s" : ""} agora
              </h2>
              <button onClick={() => setCriadas([])} className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
            </div>
            {criadas.map((t) => (
              <div key={t.id} className="border-t border-gray-100 pt-4 first:border-0 first:pt-0">
                <p className="font-semibold text-gray-800 mb-3">{t.ident}</p>
                <PainelLinks t={t} />
              </div>
            ))}
          </section>
        )}

        {/* ── Turmas ─────────────────────────────────────────────── */}
        <section className="bg-white rounded-xl shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500">
              Turmas {dados && <span className="text-gray-400 font-normal normal-case">· {dados.turmas.length - arquivadas.length}</span>}
            </h2>
            <div className="flex items-center gap-2">
              {selecionadas.size > 0 && (
                <button
                  onClick={() => arquivar([...selecionadas], true)}
                  className="text-sm px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition whitespace-nowrap"
                >
                  Arquivar {selecionadas.size}
                </button>
              )}
              {selecionadas.size > 0 && (
                <button
                  onClick={() => setApagar(dados!.turmas.filter((t) => selecionadas.has(t.id)))}
                  className="text-sm px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition whitespace-nowrap"
                >
                  Apagar {selecionadas.size}
                </button>
              )}
              <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar por cliente, programa, turma…" className={`${input} sm:w-72`} />
            </div>
          </div>

          {!dados && !erro && <p className="text-sm text-gray-400">A carregar…</p>}
          {dados && visiveis.length === 0 && <p className="text-sm text-gray-400">{filtro ? "Nada encontrado." : "Ainda não há turmas."}</p>}

          {visiveis.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-gray-500 select-none">
              <input
                type="checkbox"
                checked={todasSel}
                onChange={() => setSelecionadas(todasSel ? new Set() : new Set(visiveis.map((t) => t.id)))}
              />
              Selecionar {filtro ? "as filtradas" : "todas"}
            </label>
          )}

          <div className="space-y-5">
            {grupos.map(([cli, ts]) => (
              <div key={cli}>
                <h3 className="text-sm font-bold text-gray-800 mb-1.5">
                  {cli} <span className="text-gray-400 font-normal">· {ts.length}</span>
                </h3>
                <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                  {ts.map((t) => (
                    <li key={t.id} className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3 px-3 py-2.5 hover:bg-gray-50/60 transition">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <input type="checkbox" checked={selecionadas.has(t.id)} onChange={() => alternar(t.id)} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{t.ident}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <Chip>{t.lingua}</Chip>
                            {t.dataInicio && <Chip>início {dataPt(t.dataInicio)}</Chip>}
                            {t.respostas > 0 ? <Chip tom="teal">{t.respostas} resposta{t.respostas > 1 ? "s" : ""}</Chip> : <Chip>sem respostas</Chip>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 pl-7 md:pl-0">
                        {/* Assessment: abre o email de boas-vindas no Gmail e fica com o visto verde + data
                            (como no Apps Script antigo). Voltar a carregar reabre o email e atualiza a data. */}
                        {t.assessmentUrl && (
                          <button
                            onClick={() => enviarEmail(t)}
                            title={t.assessmentEnviadoEm ? "Email do assessment já aberto — carregar de novo para reenviar" : "Abrir o email do assessment no Gmail"}
                            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
                              t.assessmentEnviadoEm ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100" : "hover:bg-gray-50"
                            }`}
                            style={t.assessmentEnviadoEm ? undefined : { color: BRAND.teal, borderColor: `${BRAND.teal}55` }}
                          >
                            {t.assessmentEnviadoEm && (
                              <span className="inline-flex items-center gap-1">
                                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-600 text-white text-[9px] leading-none">✓</span>
                                {new Date(t.assessmentEnviadoEm).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "2-digit" })}
                              </span>
                            )}
                            Assessment
                          </button>
                        )}
                        <button onClick={() => setVerLinks(t)} title="Link e QR da avaliação" className="text-xs font-medium px-3 py-1.5 rounded-lg text-white transition hover:opacity-90" style={{ background: BRAND.teal }}>
                          Avaliação
                        </button>
                        <button onClick={() => setEditar(t)} className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">
                          Editar
                        </button>
                        <button onClick={() => arquivar([t.id], true)} className="text-xs font-medium px-2.5 py-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition" title="Tirar da lista (fica em Turmas arquivadas). Não mexe no QUALIS.">
                          Arquivar
                        </button>
                        <button onClick={() => setApagar([t])} className="text-xs font-medium px-2.5 py-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition" title="Apagar">
                          Apagar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* ── Turmas arquivadas ──────────────────────────────────── */}
        {arquivadas.length > 0 && (
          <details className="bg-white rounded-xl shadow-sm p-5 group">
            <summary className="cursor-pointer list-none select-none">
              <h2 className="inline text-xs font-bold uppercase tracking-wide text-gray-500">
                <span className="inline-block transition-transform group-open:rotate-90 mr-1">›</span>
                Turmas arquivadas{" "}
                <span className="font-normal normal-case text-gray-400">
                  · {filtro.trim() ? `${arquivadasVisiveis.length} de ${arquivadas.length}` : arquivadas.length}
                </span>
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">Fora da lista principal. Os links, o QR e o QUALIS continuam iguais.</p>
            </summary>
            {arquivadasVisiveis.length === 0 ? (
              <p className="text-sm text-gray-400 mt-3">Nada encontrado.</p>
            ) : (
              <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl mt-3">
                {arquivadasVisiveis.map((t) => (
                  <li key={t.id} className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-500 truncate">{t.ident}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <Chip>{t.lingua}</Chip>
                        {t.dataInicio && <Chip>início {dataPt(t.dataInicio)}</Chip>}
                        <Chip>arquivada {new Date(t.arquivadoEm!).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "2-digit" })}</Chip>
                        {t.respostas > 0 && <Chip tom="teal">{t.respostas} resposta{t.respostas > 1 ? "s" : ""}</Chip>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button onClick={() => setVerLinks(t)} title="Link e QR da avaliação" className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">
                        Avaliação
                      </button>
                      <button
                        onClick={() => arquivar([t.id], false)}
                        className="text-xs font-medium px-3 py-1.5 rounded-lg border transition hover:bg-gray-50"
                        style={{ color: BRAND.teal, borderColor: `${BRAND.teal}55` }}
                      >
                        Restaurar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </details>
        )}
      </div>

      <Modal open={!!verLinks} onClose={() => setVerLinks(null)} title={verLinks?.ident} size="lg">
        {verLinks && <PainelLinks t={verLinks} />}
      </Modal>

      {editar && (
        <EditarModal
          t={editar}
          onClose={() => setEditar(null)}
          onGuardado={() => {
            setEditar(null);
            carregar();
          }}
        />
      )}

      {apagar && (
        <ApagarModal
          turmas={apagar}
          onClose={() => setApagar(null)}
          onApagado={() => {
            setApagar(null);
            setSelecionadas(new Set());
            carregar();
          }}
        />
      )}
    </main>
  );
}

function EditarModal({ t, onClose, onGuardado }: { t: TurmaLink; onClose: () => void; onGuardado: () => void }) {
  const [cliente, setCliente] = useState(t.cliente);
  const [turma, setTurma] = useState(t.turma);
  const [data, setData] = useState(t.dataInicio ?? "");
  const [lingua, setLingua] = useState<Lingua>(t.lingua);
  const [erro, setErro] = useState<string | null>(null);
  const [aGuardar, setAGuardar] = useState(false);
  const bloqueado = t.respostas > 0;
  const novo = montarIdent(cliente, t.programaCodigo, turmaComMes(turma, data));

  async function guardar() {
    setErro(null);
    setAGuardar(true);
    const r = await fetch(`/api/links/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bloqueado ? { data } : { cliente, turma, data, lingua }),
    });
    const j = await r.json();
    setAGuardar(false);
    if (!r.ok) return setErro(j.error ?? "Erro a guardar.");
    onGuardado();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Editar turma"
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-500 text-sm hover:bg-gray-50 transition">Cancelar</button>
          <button onClick={guardar} disabled={aGuardar} className="flex-1 py-2 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-60" style={{ background: BRAND.teal }}>
            {aGuardar ? "A guardar…" : "Guardar"}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {bloqueado && (
          <p className="text-xs rounded-lg px-3 py-2 bg-amber-50 text-amber-700">
            Já há {t.respostas} resposta{t.respostas > 1 ? "s" : ""} no Tally com este identificador — só a data pode mudar. Para corrigir o identificador, usa a Curadoria.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Cliente</label>
            <input value={cliente} disabled={bloqueado} onChange={(e) => setCliente(e.target.value)} className={`${input} disabled:bg-gray-50 disabled:text-gray-400`} />
          </div>
          <div>
            <label className={label}>Turma</label>
            <input value={turma} disabled={bloqueado} onChange={(e) => setTurma(e.target.value)} className={`${input} disabled:bg-gray-50 disabled:text-gray-400`} />
          </div>
          <div>
            <label className={label}>Início</label>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={input} />
          </div>
          <div>
            <span className={label}>Língua</span>
            {bloqueado ? <p className="text-sm text-gray-500 py-2">{lingua}</p> : <Segmentos<Lingua> valor={lingua} onChange={setLingua} opcoes={[["PT", "PT"], ["EN", "EN"]]} />}
          </div>
        </div>
        <div className="text-sm">
          <span className="text-xs text-gray-500">Identificador</span>
          <p className={`font-medium ${novo !== t.ident ? "" : "text-gray-800"}`} style={novo !== t.ident ? { color: BRAND.teal } : undefined}>
            {bloqueado ? t.ident : novo}
          </p>
          {!bloqueado && novo !== t.ident && <p className="text-xs text-gray-400 mt-0.5">Antes: {t.ident}. Os links antigos deixam de valer — volta a partilhar os novos.</p>}
        </div>
        {erro && <p className="text-red-500 text-xs">{erro}</p>}
      </div>
    </Modal>
  );
}

function ApagarModal({ turmas, onClose, onApagado }: { turmas: TurmaLink[]; onClose: () => void; onApagado: () => void }) {
  const [aApagar, setAApagar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const comRespostas = turmas.filter((t) => t.respostas > 0);

  async function confirmar() {
    setAApagar(true);
    const r =
      turmas.length === 1
        ? await fetch(`/api/links/${turmas[0].id}`, { method: "DELETE" })
        : await fetch("/api/links/apagar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: turmas.map((t) => t.id) }) });
    const j = await r.json();
    setAApagar(false);
    if (!r.ok) return setErro(j.error ?? "Erro a apagar.");
    onApagado();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={turmas.length > 1 ? `Apagar ${turmas.length} turmas` : "Apagar turma"}
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-500 text-sm hover:bg-gray-50 transition">Cancelar</button>
          <button onClick={confirmar} disabled={aApagar} className="flex-1 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition disabled:opacity-60">
            {aApagar ? "A apagar…" : "Apagar"}
          </button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-gray-600">
        <ul className="max-h-40 overflow-y-auto space-y-0.5">
          {turmas.map((t) => (
            <li key={t.id} className="font-medium text-gray-800">{t.ident}</li>
          ))}
        </ul>
        <p>Sai{turmas.length > 1 ? "em" : ""} da lista e do QUALIS (as linhas na folha &quot;Cursos Todos&quot; são apagadas na próxima atualização).</p>
        {comRespostas.length > 0 && (
          <p className="text-xs rounded-lg px-3 py-2 bg-amber-50 text-amber-700">
            {comRespostas.length === 1 ? "Uma turma tem" : `${comRespostas.length} turmas têm`} respostas no Tally. As respostas não são apagadas e continuam no relatório.
          </p>
        )}
        {erro && <p className="text-red-500 text-xs">{erro}</p>}
      </div>
    </Modal>
  );
}
