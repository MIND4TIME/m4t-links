"use client";

// Campo de URL de um formulário do Tally com a lista dentro do próprio campo (combobox).
// Ao focar abre os formulários agrupados (o tipo do campo primeiro; em cada grupo, a língua aberta e
// os mais respondidos primeiro); escrever filtra pelo nome; colar um URL também serve — o valor é
// sempre um URL. Se o URL for de um formulário conhecido, mostra o nome com o URL por baixo.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import type { Lingua } from "@/lib/links";

export interface FormTally {
  id: string;
  nome: string;
  url: string;
  tipo: "assessment" | "evaluation" | "outro";
  lingua: Lingua | null;
  submissoes: number;
}

const GRUPOS: Record<FormTally["tipo"], string> = { assessment: "Assessment", evaluation: "Avaliação", outro: "Outros (feedback, inquéritos…)" };

const norm = (u: string) => u.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();
const pareceUrl = (s: string) => /^https?:\/\//i.test(s.trim()) || /^[\w-]+(\.[\w-]+)+\/\S*$/.test(s.trim());
const semAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Formulário conhecido a que um URL corresponde (mesmo URL, ou acaba no id do form). */
export function formDoUrl(forms: FormTally[], url: string | null): FormTally | null {
  if (!url) return null;
  const n = norm(url);
  return forms.find((f) => norm(f.url) === n) ?? forms.find((f) => n.endsWith(`/${f.id.toLowerCase()}`)) ?? null;
}

interface Props {
  value: string | null;
  onChange: (url: string | null) => void;
  forms: FormTally[] | "a carregar" | null;
  /** Tipo do campo: o grupo desse tipo aparece primeiro. */
  tipo: "assessment" | "evaluation";
  /** Língua aberta no editor: os forms dessa língua sobem dentro de cada grupo. */
  lingua: Lingua;
  placeholder?: string;
}

export default function TallyCombobox({ value, onChange, forms, tipo, lingua, placeholder = "Escolher do Tally ou colar URL…" }: Props) {
  const [aberto, setAberto] = useState(false);
  const [query, setQuery] = useState("");
  const [ativo, setAtivo] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const idLista = useId();

  const lista_ = Array.isArray(forms) ? forms : [];
  const escolhido = formDoUrl(lista_, value);

  // Grupos já filtrados e ordenados; `planos` é a mesma lista achatada para as setas do teclado.
  const { grupos, planos } = useMemo(() => {
    const ordem: FormTally["tipo"][] = tipo === "assessment" ? ["assessment", "evaluation", "outro"] : ["evaluation", "assessment", "outro"];
    const q = pareceUrl(query) ? "" : semAcentos(query.trim());
    const grupos = ordem
      .map((g) => ({
        g,
        itens: lista_
          .filter((f) => f.tipo === g && (!q || semAcentos(`${f.lingua ?? ""} ${f.nome}`).includes(q)))
          .sort((a, b) => Number(b.lingua === lingua) - Number(a.lingua === lingua) || b.submissoes - a.submissoes),
      }))
      .filter((x) => x.itens.length);
    return { grupos, planos: grupos.flatMap((x) => x.itens) };
  }, [lista_, query, tipo, lingua]);

  // Fecha ao tocar/clicar fora (pointerdown cobre rato e toque).
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) fechar();
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  });

  // Mantém a opção ativa à vista quando se anda com as setas.
  useEffect(() => {
    if (!aberto) return;
    lista.current?.querySelector<HTMLElement>(`[data-i="${ativo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativo, aberto]);

  function abrir() {
    if (aberto) return;
    setQuery("");
    setAtivo(Math.max(0, escolhido ? planos.findIndex((f) => f.id === escolhido.id) : 0));
    setAberto(true);
  }

  function fechar() {
    setAberto(false);
    setQuery("");
  }

  function escolher(f: FormTally) {
    onChange(f.url);
    fechar();
    campo.current?.blur();
  }

  function escrever(texto: string) {
    setQuery(texto);
    setAtivo(0);
    if (!aberto) setAberto(true);
    // Colar/escrever um URL grava-o logo; texto que não é URL só filtra a lista.
    if (pareceUrl(texto)) onChange(texto.trim());
  }

  function tecla(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!aberto) return abrir();
      const n = planos.length;
      if (n) setAtivo((i) => (e.key === "ArrowDown" ? (i + 1) % n : (i - 1 + n) % n));
    } else if (e.key === "Enter") {
      if (!aberto) return;
      e.preventDefault();
      if (pareceUrl(query)) {
        fechar();
        campo.current?.blur();
      } else if (planos[ativo]) escolher(planos[ativo]);
    } else if (e.key === "Escape" && aberto) {
      // Só fecha a lista — não deixa o Esc chegar ao Modal.
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      fechar();
    } else if (e.key === "Tab") {
      fechar();
    }
  }

  // Fechado: mostra o nome do form escolhido (ou o URL colado). Aberto: o que se está a escrever.
  const mostrado = aberto ? query : escolhido ? escolhido.nome :(value ?? "");

  return (
    <div ref={caixa} className="relative">
      <div className="relative">
        <input
          ref={campo}
          role="combobox"
          aria-expanded={aberto}
          aria-controls={idLista}
          aria-autocomplete="list"
          value={mostrado}
          onChange={(e) => escrever(e.target.value)}
          onFocus={abrir}
          onClick={abrir}
          onKeyDown={tecla}
          placeholder={aberto ? (escolhido?.nome ?? value ?? placeholder) : placeholder}
          className={`w-full border border-gray-300 rounded-lg pl-3 pr-14 py-2 text-sm bg-white focus:outline-none focus:border-[#3a9fa4] ${escolhido && !aberto ? "text-gray-800 font-medium" : ""}`}
          style={aberto ? { borderColor: BRAND.tealFocus } : undefined}
          autoComplete="off"
          spellCheck={false}
        />
        <div className="absolute inset-y-0 right-2 flex items-center gap-1">
          {value && !aberto && (
            <button
              type="button"
              aria-label="Limpar"
              onClick={() => onChange(null)}
              className="w-6 h-6 flex items-center justify-center rounded-md text-gray-300 hover:text-gray-500 hover:bg-gray-50 text-xs"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Abrir lista"
            onClick={() => (aberto ? fechar() : campo.current?.focus())}
            className="w-6 h-6 flex items-center justify-center rounded-md text-gray-400 hover:bg-gray-50"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={`transition-transform ${aberto ? "rotate-180" : ""}`}>
              <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* URL do form escolhido, em pequeno, para se perceber o que fica gravado. */}
      {!aberto && value && escolhido && (
        <p className="mt-1 text-[11px] truncate text-gray-400" title={value}>
          {value}
        </p>
      )}

      {aberto && (
        <ul
          ref={lista}
          id={idLista}
          role="listbox"
          className="absolute z-20 left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-lg py-1 text-sm"
        >
          {forms === "a carregar" && <li className="px-3 py-2 text-xs text-gray-400">A ler os formulários do Tally…</li>}
          {forms === null && <li className="px-3 py-2 text-xs text-gray-400">Não foi possível ler o Tally — cola o URL.</li>}
          {pareceUrl(query) && <li className="px-3 py-2 text-xs text-gray-500">Enter para usar este URL.</li>}
          {Array.isArray(forms) && !pareceUrl(query) && !planos.length && (
            <li className="px-3 py-2 text-xs text-gray-400">Nenhum formulário com “{query.trim()}”.</li>
          )}
          {grupos.map(({ g, itens }) => (
            <li key={g} role="presentation">
              <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                {GRUPOS[g]}
                {g === tipo ? " ✓" : ""}
              </p>
              <ul role="group">
                {itens.map((f) => {
                  const i = planos.indexOf(f);
                  const sel = escolhido?.id === f.id;
                  return (
                    <li
                      key={f.id}
                      data-i={i}
                      role="option"
                      aria-selected={i === ativo}
                      // mousedown com preventDefault: o campo não perde o foco antes do clique contar.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => escolher(f)}
                      onMouseMove={() => i !== ativo && setAtivo(i)}
                      className={`px-3 py-2 cursor-pointer flex items-center gap-2 ${i === ativo ? "bg-gray-50" : ""}`}
                    >
                      {f.lingua && (
                        <span
                          className={`shrink-0 text-[10px] font-semibold rounded px-1.5 py-0.5 ${f.lingua === lingua ? "text-white" : "bg-gray-100 text-gray-500"}`}
                          style={f.lingua === lingua ? { background: BRAND.tealGen2 } : undefined}
                        >
                          {f.lingua}
                        </span>
                      )}
                      <span className={`flex-1 truncate ${sel ? "font-semibold" : "text-gray-700"}`} style={sel ? { color: BRAND.teal } : undefined}>
                        {f.nome}
                      </span>
                      <span className="shrink-0 text-[11px] text-gray-400">{f.submissoes} resp.</span>
                      {sel && <span style={{ color: BRAND.teal }}>✓</span>}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
