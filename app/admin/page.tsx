"use client";

// /admin — Programas: os modelos que a equipa usa para criar turmas. Atrás da password de admin.
// Standard (P365, CIO…) e custom (feitos à medida, normalmente a partir de um standard).
// Por língua: formulário de assessment e de avaliação (escolhidos do Tally ou colados), pasta de
// material e o email de boas-vindas. O interruptor "Na lista da equipa" decide o que aparece no seletor
// de quem cria turmas — um custom novo nasce escondido e só aparece quando o ligares. As turmas já
// criadas não mudam (guardam os links com que foram criadas). "Arquivar" tira um programa velho da lista
// e da equipa para a secção "Programas arquivados" (recolhida), de onde se restaura.

import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import TallyCombobox, { type FormTally } from "@/components/TallyCombobox";
import { BRAND } from "@/lib/brand";
import { dataPt, type Lingua, type Programa, type ProgramaLingua, type TurmaLink } from "@/lib/links";

const input = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#3a9fa4]";
const label = "block text-xs text-gray-500 mb-1";

const linguaVazia = (lingua: Lingua): ProgramaLingua => ({ lingua, assessmentUrl: null, evaluationUrl: null, materialUrl: null, emailAssunto: null, emailCorpo: null });

type Rascunho = Omit<Programa, "id"> & { id?: string };

export default function AdminPage() {
  const [programas, setProgramas] = useState<Programa[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [editar, setEditar] = useState<Rascunho | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch("/api/admin/programas");
    const j = await r.json();
    if (!r.ok) return setErro(j.error ?? "Erro a carregar.");
    setProgramas(j.programas);
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function alternarAtivo(p: Programa) {
    setProgramas((ps) => ps?.map((x) => (x.id === p.id ? { ...x, ativo: !p.ativo } : x)) ?? ps); // otimista
    const r = await fetch("/api/admin/programas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...p, ativo: !p.ativo }) });
    if (!r.ok) setErro((await r.json()).error ?? "Erro a guardar.");
    carregar();
  }

  // Arquivar: sai da equipa e da lista principal (vai para "Arquivados"). Restaurar volta escondido.
  async function arquivar(p: Programa, arquivar: boolean) {
    setErro(null);
    setProgramas((ps) => ps?.map((x) => (x.id === p.id ? { ...x, ativo: false, arquivadoEm: arquivar ? new Date().toISOString() : null } : x)) ?? ps); // otimista
    const r = await fetch("/api/admin/programas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, arquivar }) });
    if (!r.ok) setErro((await r.json()).error ?? "Erro a arquivar.");
    carregar();
  }

  const duplicar = (p: Programa): Rascunho => ({
    ...p, id: undefined, codigo: `${p.codigo}-`, nome: `${p.nome} — `, tipo: "custom", ativo: false, ordem: 100, linguas: p.linguas.map((l) => ({ ...l })),
  });

  const secao = (tipo: "standard" | "custom", titulo: string, nota: string) => {
    const lista = programas?.filter((p) => p.tipo === tipo && !p.arquivadoEm) ?? [];
    return (
      <section className="bg-white rounded-xl shadow-sm p-5 space-y-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500">
            {titulo}{" "}
            <span className="font-normal normal-case text-gray-400">
              · {lista.filter((p) => p.ativo).length} de {lista.length} na lista da equipa
            </span>
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">{nota}</p>
        </div>
        {lista.length === 0 && <p className="text-sm text-gray-400">Nenhum ainda.</p>}
        <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
          {lista.map((p) => (
            <li key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5">
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${p.ativo ? "text-gray-800" : "text-gray-400"}`}>
                  {p.codigo} <span className="text-gray-400 font-normal">— {p.nome}</span>
                </p>
                <div className="flex gap-1.5 mt-0.5">
                  {p.linguas.map((l) => (
                    <span key={l.lingua} className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                      {l.lingua} · {[l.assessmentUrl && "assessment", l.evaluationUrl && "avaliação"].filter(Boolean).join(" + ") || "sem links"}
                    </span>
                  ))}
                  {!p.ativo && <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">escondido da equipa</span>}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => alternarAtivo(p)}
                  role="switch"
                  aria-checked={p.ativo}
                  title={p.ativo ? "Aparece no seletor da equipa — clicar para esconder" : "Escondido da equipa — clicar para mostrar"}
                  className="flex items-center gap-2 mr-2 text-xs text-gray-500"
                >
                  <span className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors" style={{ background: p.ativo ? BRAND.tealFocus : "#d1d5db" }}>
                    <span className={`h-3.5 w-3.5 rounded-full bg-white transition-transform ${p.ativo ? "translate-x-4" : "translate-x-1"}`} />
                  </span>
                  Na lista da equipa
                </button>
                <button onClick={() => setEditar({ ...p, linguas: p.linguas.map((l) => ({ ...l })) })} className="text-xs font-medium px-3 py-1.5 rounded-lg text-white hover:opacity-90 transition" style={{ background: BRAND.teal }}>
                  Editar
                </button>
                <button onClick={() => setEditar(duplicar(p))} className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">
                  Duplicar como custom
                </button>
                <button onClick={() => arquivar(p, true)} title="Sai da lista e da equipa; fica em Arquivados. As turmas já criadas não mudam." className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 transition">
                  Arquivar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: BRAND.teal }}>Programas</h1>
            <p className="text-sm text-gray-500 mt-1">Os modelos que a equipa escolhe ao criar turmas. Só se editam aqui.</p>
          </div>
          <button
            onClick={() => setEditar({ codigo: "", nome: "", tipo: "custom", ativo: false, ordem: 100, linguas: [linguaVazia("PT")] })}
            className="px-4 py-2 rounded-lg text-white text-sm font-semibold hover:opacity-90 transition shrink-0"
            style={{ background: BRAND.teal }}
          >
            + Novo programa
          </button>
        </div>
        {erro && <p className="text-red-500 text-sm">{erro}</p>}
        {!programas && !erro && <p className="text-sm text-gray-400">A carregar…</p>}
        {programas && (
          <>
            {secao("standard", "Standard", "Os programas de catálogo.")}
            {secao("custom", "Custom", "Programas à medida — normalmente um standard duplicado e ajustado. Nascem escondidos: liga o interruptor para a equipa os ver.")}
            <Arquivados programas={programas.filter((p) => p.arquivadoEm)} onRestaurar={(p) => arquivar(p, false)} />
            <Apagadas />
          </>
        )}
      </div>
      {editar && (
        <EditorPrograma
          inicial={editar}
          onClose={() => setEditar(null)}
          onGuardado={() => {
            setEditar(null);
            carregar();
          }}
        />
      )}
    </main>
  );
}

function EditorPrograma({ inicial, onClose, onGuardado }: { inicial: Rascunho; onClose: () => void; onGuardado: () => void }) {
  const [p, setP] = useState<Rascunho>(inicial);
  const [lingua, setLingua] = useState<Lingua>(inicial.linguas[0]?.lingua ?? "PT");
  const [forms, setForms] = useState<FormTally[] | "a carregar" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aGuardar, setAGuardar] = useState(false);

  useEffect(() => {
    setForms("a carregar");
    fetch("/api/admin/programas/tally")
      .then((r) => r.json())
      .then((j) => setForms(j.forms ?? null), () => setForms(null));
  }, []);

  const pl = p.linguas.find((l) => l.lingua === lingua) ?? null;
  const setPl = (patch: Partial<ProgramaLingua>) => setP((x) => ({ ...x, linguas: x.linguas.map((l) => (l.lingua === lingua ? { ...l, ...patch } : l)) }));
  const temLingua = (l: Lingua) => p.linguas.some((x) => x.lingua === l);
  const alternarLingua = (l: Lingua) =>
    setP((x) => ({ ...x, linguas: temLingua(l) ? x.linguas.filter((y) => y.lingua !== l) : [...x.linguas, linguaVazia(l)] }));

  async function guardar() {
    setErro(null);
    setAGuardar(true);
    const r = await fetch("/api/admin/programas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
    const j = await r.json();
    setAGuardar(false);
    if (!r.ok) return setErro(j.error ?? "Erro a guardar.");
    onGuardado();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={inicial.id ? `Editar ${inicial.codigo}` : "Novo programa"}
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
      <div className="space-y-4">
        <div className="grid grid-cols-[8rem_1fr] gap-3">
          <div>
            <label className={label}>Código *</label>
            <input value={p.codigo} onChange={(e) => setP({ ...p, codigo: e.target.value.toUpperCase().replace(/\s/g, "") })} placeholder="P365" className={input} />
          </div>
          <div>
            <label className={label}>Nome (vai no email) *</label>
            <input value={p.nome} onChange={(e) => setP({ ...p, nome: e.target.value })} placeholder="Productivity 365" className={input} />
          </div>
        </div>
        {inicial.id && inicial.codigo !== p.codigo && (
          <p className="text-xs rounded-lg px-3 py-2 bg-amber-50 text-amber-700">O código entra no identificador. Só afeta turmas novas — as já criadas mantêm o identificador.</p>
        )}
        {!inicial.id && (
          <p className="text-xs rounded-lg px-3 py-2 bg-gray-50 text-gray-500">Fica escondido da equipa até ligares &quot;Na lista da equipa&quot; na lista de programas.</p>
        )}
        <div className="flex items-center gap-4 text-sm">
          <span className="text-xs text-gray-500">Tipo</span>
          {(["standard", "custom"] as const).map((t) => (
            <label key={t} className="flex items-center gap-1.5 text-gray-700">
              <input type="radio" checked={p.tipo === t} onChange={() => setP({ ...p, tipo: t })} /> {t === "standard" ? "Standard" : "Custom"}
            </label>
          ))}
        </div>

        <div className="border-t border-gray-100 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            {/* PT/EN escolhe-se aqui mesmo: clicar numa língua que o programa ainda não tem acrescenta-a. */}
            <div className="inline-flex bg-gray-50 rounded-xl p-1 border border-gray-200/60">
              {(["PT", "EN"] as Lingua[]).map((l) => {
                const tem = temLingua(l);
                const ativa = lingua === l && tem;
                return (
                  <button
                    key={l}
                    type="button"
                    onClick={() => {
                      if (!tem) alternarLingua(l);
                      setLingua(l);
                    }}
                    title={tem ? `Ver ${l}` : `Acrescentar ${l} a este programa`}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition ${ativa ? "text-white shadow-sm" : tem ? "text-gray-600 hover:text-gray-900" : "text-gray-400 hover:text-gray-700"}`}
                    style={ativa ? { background: BRAND.teal } : undefined}
                  >
                    {tem ? l : `+ ${l}`}
                  </button>
                );
              })}
            </div>
            {pl && (
              <button
                type="button"
                onClick={() => {
                  const outra = p.linguas.find((x) => x.lingua !== lingua)?.lingua;
                  alternarLingua(lingua);
                  if (outra) setLingua(outra);
                }}
                className="text-xs text-gray-400 hover:text-red-600 transition"
              >
                Retirar {lingua}
              </button>
            )}
          </div>

          {pl ? (
            <div className="space-y-3">
              {(
                [
                  ["assessmentUrl", "Assessment", "assessment"],
                  ["evaluationUrl", "Avaliação", "evaluation"],
                ] as const
              ).map(([campo, nome, tipo]) => (
                <div key={campo}>
                  <label className={label}>{nome}</label>
                  <TallyCombobox value={pl[campo]} onChange={(url) => setPl({ [campo]: url })} forms={forms} tipo={tipo} lingua={lingua} />
                </div>
              ))}
              <div>
                <label className={label}>Material de apoio (opcional)</label>
                <input value={pl.materialUrl ?? ""} onChange={(e) => setPl({ materialUrl: e.target.value || null })} placeholder="Pasta do Drive" className={input} />
              </div>
              <div>
                <label className={label}>Assunto do email</label>
                <input value={pl.emailAssunto ?? ""} onChange={(e) => setPl({ emailAssunto: e.target.value || null })} className={input} />
              </div>
              <div>
                <label className={label}>Corpo do email</label>
                <textarea value={pl.emailCorpo ?? ""} onChange={(e) => setPl({ emailCorpo: e.target.value || null })} rows={9} className={`${input} font-mono text-xs leading-relaxed`} />
                <p className="text-[11px] text-gray-400 mt-1">
                  Variáveis: {"{programa}"} {"{data}"} {"{assessment}"} {"{material}"} {"{cliente}"} {"{turma}"}. O {"{material}"} só aparece se houver pasta.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Escolhe PT ou EN acima para acrescentar uma língua.</p>
          )}
        </div>
        {erro && <p className="text-red-500 text-xs">{erro}</p>}
      </div>
    </Modal>
  );
}

/** Programas arquivados — recolhidos; restaurar devolve-o à lista principal, escondido da equipa. */
function Arquivados({ programas, onRestaurar }: { programas: Programa[]; onRestaurar: (p: Programa) => void }) {
  if (!programas.length) return null;
  return (
    <details className="bg-white rounded-xl shadow-sm p-5 group">
      <summary className="cursor-pointer list-none select-none">
        <h2 className="inline text-xs font-bold uppercase tracking-wide text-gray-500">
          <span className="inline-block transition-transform group-open:rotate-90 mr-1">›</span>
          Programas arquivados <span className="font-normal normal-case text-gray-400">· {programas.length}</span>
        </h2>
        <p className="text-xs text-gray-400 mt-0.5">Fora da lista e da equipa. As turmas criadas com eles continuam iguais.</p>
      </summary>
      <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl mt-3">
        {programas.map((p) => (
          <li key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-500">
                {p.codigo} <span className="text-gray-400 font-normal">— {p.nome}</span>
              </p>
              <div className="flex flex-wrap gap-1.5 mt-0.5">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{p.tipo === "custom" ? "Custom" : "Standard"}</span>
                {p.arquivadoEm && <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">arquivado {dataHora(p.arquivadoEm)}</span>}
              </div>
            </div>
            <button
              onClick={() => onRestaurar(p)}
              className="shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg border transition hover:bg-gray-50"
              style={{ color: BRAND.teal, borderColor: `${BRAND.teal}55` }}
            >
              Restaurar
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Turmas apagadas pela equipa — para ver o que saiu e restaurar o que foi apagado por engano. */
function Apagadas() {
  const [turmas, setTurmas] = useState<TurmaLink[] | null>(null);
  const [filtro, setFiltro] = useState("");
  const [aRestaurar, setARestaurar] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch("/api/admin/apagadas");
    const j = await r.json();
    if (!r.ok) return setErro(j.error ?? "Erro a carregar.");
    setTurmas(j.turmas);
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function restaurar(t: TurmaLink) {
    setErro(null);
    setARestaurar(t.id);
    const r = await fetch("/api/admin/apagadas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id }) });
    const j = await r.json();
    setARestaurar(null);
    if (!r.ok) return setErro(j.error ?? "Erro a restaurar.");
    carregar();
  }

  const f = filtro.trim().toLowerCase();
  const lista = (turmas ?? []).filter((t) => !f || t.ident.toLowerCase().includes(f));

  return (
    <section className="bg-white rounded-xl shadow-sm p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500">
            Turmas apagadas {turmas && <span className="font-normal normal-case text-gray-400">· {turmas.length}</span>}
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">Saíram da lista da equipa e do QUALIS. Restaurar devolve-as às duas; as respostas do Tally nunca foram apagadas.</p>
        </div>
        {turmas && turmas.length > 5 && (
          <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar…" className={`${input} sm:w-60`} />
        )}
      </div>
      {erro && <p className="text-red-500 text-xs">{erro}</p>}
      {!turmas && !erro && <p className="text-sm text-gray-400">A carregar…</p>}
      {turmas && lista.length === 0 && <p className="text-sm text-gray-400">{f ? "Nada encontrado." : "Nenhuma turma apagada."}</p>}
      {lista.length > 0 && (
        <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
          {lista.map((t) => (
            <li key={t.id} className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-500 line-through decoration-gray-300 truncate">{t.ident}</p>
                <div className="flex flex-wrap gap-1.5 mt-0.5">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-600">apagada {t.apagadoEm ? dataHora(t.apagadoEm) : ""}</span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{t.lingua}</span>
                  {t.dataInicio && <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">início {dataPt(t.dataInicio)}</span>}
                  {t.respostas > 0 && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full" style={{ background: `${BRAND.teal}14`, color: BRAND.teal }}>
                      {t.respostas} resposta{t.respostas > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => restaurar(t)}
                disabled={aRestaurar === t.id}
                className="shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg border transition hover:bg-gray-50 disabled:opacity-50"
                style={{ color: BRAND.teal, borderColor: `${BRAND.teal}55` }}
              >
                {aRestaurar === t.id ? "A restaurar…" : "Restaurar"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
