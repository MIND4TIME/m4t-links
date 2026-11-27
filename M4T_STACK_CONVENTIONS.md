# M4T_STACK_CONVENTIONS.md

**Convenções de stack, design e arquitetura para projetos M4T.**
Fonte: engenharia reversa de `m4t-dashboard` + `m4t-op` + skill `m4t-branding`.
Objetivo: qualquer projeto novo arranca já a saber como o Gonçalo gosta de estrutura, filtros, gráficos, backend e componentes — sem reinventar.

> **Como usar:** ao criar um projeto novo, copia este ficheiro para a raiz e referencia-o no `CLAUDE.md` do projeto (ver [§10](#10-bootstrap-de-projeto-novo)). É a source of truth de convenções; regras específicas do domínio vivem no `CLAUDE.md` do próprio projeto.

---

## 1. Stack canónica

Todos os web apps M4T usam **a mesma base**. Não desviar sem razão.

| Camada | Escolha | Notas |
|--------|---------|-------|
| Framework | **Next.js (App Router)** — v16+ | `app/`, não `pages/`. Server + client components. |
| UI | **React 19** | |
| Linguagem | **TypeScript** (`strict`) | Zero `.js`. Path alias `@/*` → raiz. |
| Styling | **Tailwind CSS v4** | Via `@tailwindcss/postcss`. Utilitários inline, **não** CSS files. |
| Base de dados | **Supabase** (`@supabase/supabase-js`) | Postgres + real-time + RLS. |
| Gráficos | **Recharts** | Única lib de charts. Não misturar com Chart.js/D3. |
| Datas | **date-fns** + **date-fns-tz** | Sempre timezone `Europe/Lisbon`, nunca UTC. |
| Google APIs | **googleapis** | Drive, Gmail, Sheets quando preciso. |
| Fonts | **Geist** + **Geist Mono** (`next/font/google`) | Corpo cai para `Arial, Helvetica` (alinhado com a marca). |

**Scripts `package.json` (idênticos em todos):**
```json
{ "dev": "next dev", "build": "next build", "start": "next start", "lint": "eslint" }
```

Regra: **preferir sempre a solução nativa** (node do Next, cliente Supabase, node n8n) a um workaround externo (Flask, servidor custom).

---

## 2. Estrutura de pastas

```
projeto/
├── app/                    # Rotas (App Router)
│   ├── layout.tsx          # Root layout: fonts Geist, <html lang>, metadata
│   ├── globals.css         # @import "tailwindcss" + vars :root (só isto)
│   ├── page.tsx            # Home
│   ├── [dynamic]/          # Rotas dinâmicas (ex: [consultor])
│   ├── admin/              # Vistas de gestão
│   └── api/                # Route handlers, um folder por recurso
│       └── <recurso>/route.ts
├── components/             # Componentes React, PascalCase.tsx, flat (sem nesting profundo)
├── lib/                    # Lógica não-React: clientes, helpers, tipos, skills
│   ├── supabase.ts         # Cliente(s) Supabase
│   └── <dominio>.ts        # Helpers puros e tipados
├── types/                  # .d.ts para libs sem tipos
├── scripts/                # Scripts one-off (migrações, imports) — python3 ou ts
├── public/                 # Assets estáticos
├── CLAUDE.md               # Instruções do projeto (aponta para SESSION_INDEX)
├── SESSION_INDEX.md        # Mapa denso: arquitetura + estado atual (ler 1º)
└── ROADMAP.md              # Estado de tarefas + coordenação de agentes
```

**Convenções de organização:**
- `components/` é **flat** e agrupa por subpasta só quando há um sub-domínio grande (ex: `components/email/`).
- `lib/` = tudo o que não renderiza. Helpers **puros e testáveis** (ex: `targetTone(actual, target)`).
- Docs de arranque na raiz: `SESSION_INDEX.md` (mapa denso, ler primeiro), `CLAUDE.md`, `ROADMAP.md`, e um doc de arquitetura de dados quando o schema é não-trivial (`*_ARCHITECTURE.md`).

---

## 3. Design system

### 3.1 Cores da marca (tokens fixos — nunca inventar)

```
Teal primário (Gen 1)          #00828C   ← assinatura da marca; usado em TODO o lado
Teal Gen 2 / Smart Working     #359CA1
Teal claro / secundário        #118790
Teal hover/focus (UI)          #3a9fa4   ← usado em focus rings e toggles no dashboard
Charcoal (texto escuro)        #393839 / #4C4C4C
Cinza médio (subtítulos)       #808080
Branco                         #FFFFFF
```

O teal `#00828C` é o botão de ação, o chip selecionado, os acentos. Aparece 300+ vezes no dashboard — é **o** cor da marca.

### 3.2 Paleta de dados (charts / categorias)

Ordem fixa, teal primeiro, depois quentes/terrosos suaves (nada fluorescente):
```ts
const CHART_COLORS = ["#00828C", "#e07856", "#a3785f", "#5b7fb5", "#9c6bb0", "#c9a13f", "#7fb56a"];
// uso: fill={CHART_COLORS[i % CHART_COLORS.length]}
```

### 3.3 Semáforo real → objetivo (padrão M4T)

Sempre que há um valor vs. um objetivo, usar este código de cores. É uma **helper partilhada em `lib/`**, nunca duplicada:

```ts
// lib/target-progress.ts
export type TargetTone = "red" | "amber" | "green";
export function targetTone(actual: number, target: number): TargetTone {
  if (target <= 0) return "green";
  const r = actual / target;
  return r >= 1 ? "green" : r >= 0.8 ? "amber" : "red";   // <80% vermelho · 80–99% amarelo · ≥100% verde
}
export const toneText = { red: "text-red-600", amber: "text-amber-600", green: "text-green-600" } as const;
```

Cores de estado (Tailwind): sucesso `green-600`/`emerald-600`, alerta `amber-600`, erro `red-500`/`red-600`, info/planeado `blue-600`.

### 3.4 Tipografia (UI)

- Fonts: **Geist** (sans) + **Geist Mono**, carregadas via `next/font/google` no `layout.tsx` como CSS vars.
- Escala usada no dashboard: números grandes `text-3xl font-bold`; labels `text-xs text-gray-500`; micro-labels `text-[10px]/[11px] text-gray-400`.
- `font-bold`/`font-extrabold` para números e chips; `uppercase tracking-wide` para labels de secção.
- **Nunca Calibri nem Times New Roman** (regra da marca).

### 3.5 Forma e superfície

| Elemento | Convenção |
|----------|-----------|
| Cards | `bg-white rounded-xl shadow-sm p-4 border border-transparent` |
| Card clicável | + `cursor-pointer hover:shadow hover:bg-gray-50/50 transition hover:border-gray-100` |
| Modais (painel) | `bg-white rounded-2xl p-6 shadow-2xl border border-gray-100` |
| Raios | inputs `rounded`/`rounded-lg`, cards `rounded-xl`, modais `rounded-2xl` |
| Divisórias | `border-t border-gray-100` |
| Grid responsivo | `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4` |
| Transições | `transition` / `transition-all duration-150` em tudo o que tem hover/estado |

---

## 4. Componentes — padrões

### 4.1 Regras gerais
- `"use client"` no topo de qualquer componente com estado/interação.
- **Comentário-cabeçalho em PT** a explicar o propósito e as decisões não-óbvias (o dashboard faz isto em todos os componentes). Código e nomes em inglês.
- **Um componente, uma responsabilidade, partilhado** — ex: `KpiCardsRow` é usado por `/admin`, home e `/tv` para garantir números e cores idênticos sem duplicar JSX. Se aparece em 2+ sítios, extrai.
- Props tipadas via `interface XProps` exportada.
- Truque útil: elemento polimórfico por prop — `const Card = onClick ? "button" : "div"` (card vira botão só quando é clicável).

### 4.2 Botões
```
Primário (ação):   bg-[#00828C] text-white  (ou bg-emerald-600 para "guardar/confirmar")
                   py-2 rounded text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition
Secundário:        border border-gray-200 text-gray-400 hover:bg-gray-50 rounded-xl
Chip selecionado:  bg-[#00828C] text-white shadow-sm
Chip inativo:      text-gray-500 hover:bg-gray-200/50 hover:text-gray-800
```

### 4.3 Inputs e forms
```
<label className="block text-xs text-gray-500 mb-1">Campo *</label>
<input className="w-full border border-gray-300 rounded px-3 py-2 text-sm
                  focus:outline-none focus:border-[#3a9fa4]" />
<form className="space-y-3" onSubmit={...}>
```
- Label pequena por cima (`text-xs text-gray-500`), asterisco para obrigatório.
- Erros: `<p className="text-red-500 text-xs">`.
- Focus ring = teal `#3a9fa4`.

### 4.4 Modais e pop-ups — **template único, sempre este**

**Regra:** existe **um** componente `<Modal>` em `components/Modal.tsx`. Qualquer pop-up/modal novo importa-o — **nunca** reimplementar o overlay à mão (foi assim que o dashboard acabou com z-index e backdrops inconsistentes entre `AdjudicacaoModal`, `EditMeetingModal`, etc.).

Especificação (o padrão limpo, ex-`AdjudicacaoModal`):
- Overlay: `fixed inset-0 z-50 flex items-center justify-center p-4`, fundo `rgba(0,0,0,0.3)` + `backdropFilter: blur(4px)`.
- Painel: `bg-white rounded-2xl p-6 shadow-2xl border border-gray-100`, largura por prop (`sm/md/lg`).
- Fecha com: clique fora, tecla `Esc`, e botão ✕. Bloqueia scroll do body enquanto aberto.
- Rodapé opcional: `[Cancelar secundário] [Confirmar primário teal]`, `flex gap-2`.

**`components/Modal.tsx` (copiar tal e qual):**
```tsx
"use client";

// Modal/pop-up canónico M4T. Overlay com blur, fecha por Esc/clique-fora/✕, bloqueia scroll.
// TODOS os pop-ups do projeto usam este componente — não reimplementar overlays à mão.

import { useEffect, type ReactNode } from "react";

const WIDTHS = { sm: "w-80", md: "w-96", lg: "w-[32rem]" } as const;

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  size?: keyof typeof WIDTHS;      // default "md"
  children: ReactNode;
  footer?: ReactNode;              // ex: <><CancelBtn/><ConfirmBtn/></>
}

export default function Modal({ open, onClose, title, size = "md", children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`bg-white rounded-2xl p-6 shadow-2xl border border-gray-100 ${WIDTHS[size]} max-h-[90vh] overflow-y-auto`}>
        {title && (
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-gray-800">{title}</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition text-lg leading-none">✕</button>
          </div>
        )}
        {children}
        {footer && <div className="flex gap-2 mt-5">{footer}</div>}
      </div>
    </div>
  );
}
```

**Uso:**
```tsx
<Modal open={open} onClose={() => setOpen(false)} title="Registar adjudicação" size="md"
  footer={<>
    <button onClick={() => setOpen(false)} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-400 text-sm hover:bg-gray-50 transition">Cancelar</button>
    <button onClick={save} className="flex-1 py-2 rounded-xl bg-[#00828C] text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-60">Confirmar</button>
  </>}
>
  {/* conteúdo do form */}
</Modal>
```

Variante **toast/inbox** (abre do topo, não centrado): mesma base, trocar o overlay para `items-start justify-center pt-20`.

### 4.5 Toggle (switch)
```
Trilho:  relative inline-flex h-5 w-9 items-center rounded-full transition-colors
         (on) bg-[#3a9fa4]  ·  (off) bg-gray-300
Bola:    h-3.5 w-3.5 rounded-full bg-white transition-transform
         (on) translate-x-4  ·  (off) translate-x-1
```

---

## 5. Filtros

**Padrão de referência: `PeriodPicker`** (chips livres, combináveis).

Princípios (aplicar a qualquer filtro):
- Filtro por **chips clicáveis**, não dropdowns, quando as opções são poucas e visíveis.
- **Multi-seleção** que acumula (`onChange([...selected, key].sort())`) e **garante sempre ≥1 selecionado** (não deixa esvaziar).
- Chaves de período estáveis e parseáveis: quadrimestre `"Q1-2026"` (combinável `"Q1+Q2-2026"`), mês `"M03-2026"`.
- Estado no componente pai (`useState<string[]>`), o picker é controlado (`selected` + `onChange`).
- Meses PT abreviados: `["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"]`.
- Visual: chips dentro de um container `bg-gray-50 rounded-xl p-1 border border-gray-200/60`, selecionado a teal.

---

## 6. Gráficos (Recharts)

- Import só o que usas: `import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";`
- Sempre dentro de `<ResponsiveContainer width="100%" height="100%">`.
- Cores via `CHART_COLORS` (§3.2), aplicadas com `<Cell fill={CHART_COLORS[i % CHART_COLORS.length]} />`.
- **Legenda manual** ao lado (não a `<Legend>` default) quando queres controlo: bolinha `w-2.5 h-2.5 rounded-full` + label, cores a bater com as células.
- Preferência observada: **donut/pie** para composição, barras para comparação. Manter minimal — sem grelhas pesadas, tooltips discretos.
- Números formatados por helper (`fmt`), moeda em €, PT-PT.

---

## 7. Backend / dados

### 7.1 Cliente Supabase (padrão `lib/supabase.ts`)

Lazy singleton + Proxy para ergonomia, e um cliente admin server-only para operações que passam RLS:

```ts
// browser/anon (default) — lazy singleton
export function getSupabase(): SupabaseClient { /* usa NEXT_PUBLIC_SUPABASE_URL + ANON_KEY */ }

// server-only — service_role, bypassa RLS (memory/admin ops)
export function getSupabaseAdmin(): SupabaseClient { /* SUPABASE_SERVICE_ROLE_KEY, auth.persistSession:false */ }

// açúcar: `import { supabase } from "@/lib/supabase"` via Proxy sobre getSupabase()
```
Env vars sempre via `.env.local` (+ `.env.local.example` no repo, sem segredos). **Nunca** hardcode de URL/keys.

### 7.2 Rotas API (padrão `app/api/<recurso>/route.ts`)

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const SELECT_COLS = "id, ...";           // colunas explícitas, nunca "*" em produção
function mapRow(row: any) { /* DB → shape estável para o frontend */ }

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  try {
    let q = supabase.from("tabela").select(SELECT_COLS).order("data", { ascending: false });
    if (searchParams.get("x")) q = q.eq("x", ...);        // filtros condicionais encadeados
    const { data, error } = await q;
    if (error) throw error;
    return NextResponse.json((data ?? []).map(mapRow));
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
// POST/PATCH/DELETE no mesmo ficheiro, um handler por método.
```

Convenções:
- **Uma rota por recurso**, métodos HTTP no mesmo `route.ts`.
- `mapRow` isola o shape da DB do shape que o frontend consome → mudar colunas não parte o UI.
- Validação mínima no topo do POST (`if (!campo) return 400`).
- `try/catch` → `{ error }` com status 500; nunca deixar throw cru.
- `SELECT` com colunas explícitas (+ JOINs Supabase tipo `crm_empresas(nome)`), não `*`.

### 7.3 Princípios de dados
- **Source of truth única.** Quando há migração, as tabelas antigas ficam como arquivo **read-only** — zero escrita nova. Documentar o mapeamento numa doc de arquitetura.
- **Datas timezone-safe:** `new Date().toLocaleDateString("sv", { timeZone: "Europe/Lisbon" })` → `YYYY-MM-DD`. Nunca UTC.
- **Real-time:** listener Supabase que dispara refetch. Cuidado com o custo — um listener global re-fetcha tudo; filtra por tabela quando escalar.
- **Regras de isolamento explícitas:** se uma entidade é partilhada (ex: empresas sem coluna `consultant`), o filtro "por pessoa" faz-se por JOIN, e isso fica **documentado** para não se enganar.
- **Soft-delete quando o delete é destrutivo:** preferir `deleted_at timestamptz` + `WHERE deleted_at IS NULL` a apagar fisicamente registos ricos.

---

## 8. Convenções de idioma e nomes

- **UI, comentários, docs, mensagens de commit: Português (PT-PT).** Código, nomes de variáveis/funções, tipos: **Inglês**.
- Ficheiros de componente: `PascalCase.tsx`. Helpers em `lib/`: `kebab-case.ts`.
- Nomes de domínio mantêm o vocabulário do negócio (`consultant`, `proposta`, `adjudicacao`, `quadrimestre`) — não traduzir à força.
- Emojis são usados como valores de dados/estado quando o negócio os usa (ex: `tipo = '🎯 Reunião'`, estados Notion `🆕 Criar`). Manter consistente com a fonte.

---

## 9. Docs e coordenação (arranque de sessão)

Todo o projeto M4T tem, na raiz:
- **`SESSION_INDEX.md`** — mapa mais denso em info por token; ler **primeiro**. Capacidades, data sources, estado atual.
- **`CLAUDE.md`** — instruções + ordem de leitura obrigatória; aponta para o SESSION_INDEX.
- **`ROADMAP.md`** — tarefas + coordenação de agentes (marcar `[Em Curso - Nome]` / `[Concluído]`).
- **`*_ARCHITECTURE.md`** — quando o schema é não-trivial: tabelas, mapeamento API→tabela, fluxos de escrita/leitura, diagramas Mermaid em `docs/diagrams/*.mmd` (renderizados para `.png`).

---

## 10. Bootstrap de projeto novo

Ao criar um projeto novo, arranca assim:

```bash
npx create-next-app@latest <nome> --ts --tailwind --app --no-src-dir --import-alias "@/*"
cd <nome>
npm i @supabase/supabase-js date-fns date-fns-tz recharts dotenv
cp ../m4t-dashboard/.env.local.example .env.local   # depois preencher
```

Depois, cola no `CLAUDE.md` do projeto:

```markdown
## Convenções

Este projeto segue `../M4T_STACK_CONVENTIONS.md` (stack, design, backend, componentes).
Ler antes de criar componentes, filtros, gráficos ou rotas API.

Específico deste projeto:
- <domínio, tabelas, source of truth, regras próprias>
```

Cria já os 3 tokens partilhados:
- `lib/supabase.ts` (§7.1)
- `lib/target-progress.ts` (§3.3)
- `lib/dates.ts` com o helper `Europe/Lisbon` (§7.3)

E os assets de marca: `CHART_COLORS` e as cores teal num sítio único (ex: `lib/brand.ts`), importados por todo o lado — nunca hardcoded solto.

---

## Checklist rápida (antes de dar por feito)

- [ ] Cor de ação = teal `#00828C`; nada de cores inventadas
- [ ] Valores vs. objetivo usam o semáforo `targetTone` de `lib/`
- [ ] Charts usam `CHART_COLORS` e `ResponsiveContainer`
- [ ] Datas via `Europe/Lisbon`, nunca UTC
- [ ] Rota API com `mapRow`, colunas explícitas e `try/catch`→500
- [ ] Componente partilhado se aparece em 2+ sítios
- [ ] Cabeçalho-comentário em PT nos componentes; código em EN
- [ ] Env vars em `.env.local`, exemplo sem segredos no repo
```
