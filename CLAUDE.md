# CLAUDE.md — Links (m4t-links)

App standalone da M4T para criar turmas e os seus links (assessment + avaliação), QR e email de
boas-vindas. Substitui o Apps Script "LINK + QR CODE GENERATOR" e a Sheet `GeneratedLinks`
(histórico importado a 27 nov 2026 — 153 turmas, `origem = 'sheet'`).

## Produção
- **App:** https://m4t-links.vercel.app (Vercel, equipa `fidalgom4ts-projects`, projeto `m4t-links`)
- **Repo:** https://github.com/MIND4TIME/m4t-links (privado). Push para `main` → deploy automático.
- Variáveis na Vercel: `DATABASE_URL`, `TALLY_API_KEY`, `QUALIS_TOKEN`, `APP_PASSWORD`, `ADMIN_PASSWORD`.
  As duas passwords estão no `.env.local` como `VERCEL_APP_PASSWORD` / `VERCEL_ADMIN_PASSWORD`
  (em local a app fica aberta).

## Convenções
Segue `M4T_STACK_CONVENTIONS.md` (Next 16 + React 19 + TS strict + Tailwind v4), **com um desvio:
base de dados Neon, não Supabase** (ver abaixo). Cores só de `lib/brand.ts`, modais só com
`components/Modal.tsx`, datas Europe/Lisbon. UI/comentários PT, código EN. Mesmo visual do ReportStudio.

## Base de dados — partilhada com o ReportStudio
`DATABASE_URL` = o Neon do ReportStudioEvolution (`steep-feather-71057874`). É de propósito:
- **Esta app escreve só** nas suas tabelas `links_*` (`db/001_links.sql`, `npm run db:apply`) e em
  `qualis_turmas` (só linhas com `nota` a começar por `Links:`).
- **Lê** `rse_responses` (nº de respostas por identificador → trava a edição).
- Nunca escrever noutras tabelas do ReportStudio.

## Regras do domínio
- **Identificador** = `CLIENTE CODIGO TURMA` (ex. `CTW P365 T7 jun.25`) — é o `?client=` dos forms
  do Tally e a chave do relatório e do QUALIS. O mês junta-se sozinho à turma a partir da data.
- **Editar** o identificador (cliente/turma/língua) só sem respostas no Tally. Com respostas → 409,
  corrige-se na Curadoria do ReportStudio. Renomear grava `qualis_turmas.novo_ident` (a linha da
  folha "Cursos Todos" muda de OP_ID).
- **Apagar** = `apagado_em` (nunca delete físico) + `qualis_turmas.excluida` (o script do QUALIS
  apaga as linhas geradas). As respostas do Tally nunca são apagadas.
- **Programas** (standard/custom) só em `/admin` (password de admin). As turmas guardam os links com
  que foram criadas — editar um programa não mexe nas turmas existentes.

## Auth
Duas passwords (env): `APP_PASSWORD` (equipa) e `ADMIN_PASSWORD` (programas; também abre a app).
Em local sem elas fica aberto; em produção fecha. `proxy.ts`.
`/api/qualis/turmas` é lida pelo Apps Script do QUALIS com `Bearer QUALIS_TOKEN`
(Propriedades do script: `LINKS_URL`, `LINKS_TOKEN`; sem elas o script continua a ler a Sheet).

## Onde está o quê
| | |
|---|---|
| Turmas (criar em bulk, links, QR, email, editar, apagar) | `app/page.tsx`, `app/api/links/**` |
| Programas (admin) + escolher forms do Tally + arquivar/restaurar (`arquivado_em`, `db/002`) | `app/admin/page.tsx`, `app/api/admin/programas/**` |
| Arquivar/restaurar turmas (equipa, só sai da lista; não mexe no QUALIS) | `app/page.tsx`, `app/api/links/arquivar` |
| Turmas apagadas + restaurar (admin) | `app/admin/page.tsx` (`Apagadas`), `app/api/admin/apagadas` |
| Helpers (identificador, links, email) | `lib/links.ts`; SQL em `lib/links-db.ts` |
| Import da Sheet (uma vez) | `scripts/import-generated-links.mjs` |

## Fase 2 (por fazer)
Criar turmas a partir dos projetos do Resource Guru com "T" na descrição.

## Antes de dizer que está feito
`npx tsc --noEmit` limpo, `npm run build` passa, UI verificada no browser (`npx next dev -p 3017`).
