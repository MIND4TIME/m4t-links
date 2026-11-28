// Links + QR das turmas — helpers puros, partilhados pelas rotas e pelos ecrãs.
// O identificador é "CLIENTE CODIGO TURMA" (ex. "CTW P365 T7 jun.25"), igual ao do Apps Script
// antigo: é o ?client= dos formulários, e é por ele que as respostas chegam ao relatório e ao QUALIS.

export type Lingua = "PT" | "EN";

export interface ProgramaLingua {
  lingua: Lingua;
  assessmentUrl: string | null;
  evaluationUrl: string | null;
  materialUrl: string | null;
  emailAssunto: string | null;
  emailCorpo: string | null;
}

export interface Programa {
  id: string;
  codigo: string;
  nome: string;
  tipo: "standard" | "custom";
  ativo: boolean;
  ordem: number;
  linguas: ProgramaLingua[];
  /** Arquivado no admin: some da equipa e da lista principal. As turmas existentes não mudam. */
  arquivadoEm?: string | null;
}

export interface TurmaLink {
  id: string;
  programaId: string | null;
  programaCodigo: string;
  programaNome: string | null;
  lingua: Lingua;
  cliente: string;
  turma: string;
  dataInicio: string | null; // YYYY-MM-DD
  ident: string;
  assessmentUrl: string | null;
  evaluationUrl: string | null;
  origem: "app" | "sheet";
  criadoEm: string;
  assessmentEnviadoEm: string | null;
  apagadoEm?: string | null;
  arquivadoEm?: string | null; // arquivada pela equipa: fora da lista principal, de resto igual
  respostas: number; // submissões no Tally com este ?client= — com respostas o identificador fica fixo
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Espaços normalizados, sem pontas. */
export const limpar = (s: string) => s.trim().replace(/\s+/g, " ");

/** Cliente tal como escrito (o ecrã de criação já põe em maiúsculas). Há siglas históricas com
 * espaços e minúsculas ("BLIP SpP") — não as reescrever, senão o identificador mudava. */
export const limparCliente = (s: string) => limpar(s);

/** "2026-06-03" → "jun.26". */
export function sufixoMes(data: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(data ?? "");
  if (!m) return null;
  return `${MESES[Number(m[2]) - 1]}.${m[1].slice(2)}`;
}

/** A turma já diz o mês? ("T7 jun.25", "T1 jun. 25", "T3 out25") */
export function temMes(turma: string): boolean {
  return new RegExp(`\\b(${MESES.join("|")}|may|aug|sep|oct|dec)\\.?\\s?\\d{2}\\b`, "i").test(turma);
}

/** "T7" + 2025-06-10 → "T7 jun.25". Se a turma já tiver o mês, fica como está. */
export function turmaComMes(turma: string, data: string | null | undefined): string {
  const t = limpar(turma);
  const suf = sufixoMes(data);
  return !t || !suf || temMes(t) ? t : `${t} ${suf}`;
}

export function montarIdent(cliente: string, codigo: string, turma: string): string {
  return limpar(`${limparCliente(cliente)} ${codigo} ${limpar(turma)}`);
}

/** Link base + ?client=<ident>. */
export function linkComClient(base: string | null | undefined, ident: string): string | null {
  if (!base) return null;
  const b = base.trim().replace(/[?&]client=?$/, "");
  return `${b}${b.includes("?") ? "&" : "?"}client=${encodeURIComponent(ident)}`;
}

/** "2026-06-03" → "03/06/2026". */
export function dataPt(data: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** Texto do bloco de material de apoio (só se o programa tiver pasta). */
function blocoMaterial(lingua: Lingua, url: string | null): string {
  if (!url) return "";
  return lingua === "PT"
    ? `2. MATERIAL DE APOIO:\nDisponibilizamos algum material (slides, exercícios, bibliografia, etc.) para o acompanhar durante o programa.\n${url}\n\n`
    : `2. SUPPORT MATERIAL:\nWe've made some material available (slides, exercises, bibliography, etc.) to support you during the program.\n${url}\n\n`;
}

export function preencher(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

/** URL do Gmail com o email de boas-vindas já escrito (a assinatura é a do Gmail de quem envia). */
export function gmailCompose(turma: TurmaLink, pl: ProgramaLingua | null, nomePrograma: string): string {
  const vars = {
    programa: nomePrograma,
    data: dataPt(turma.dataInicio),
    assessment: turma.assessmentUrl ?? "",
    material: blocoMaterial(turma.lingua, pl?.materialUrl ?? null),
    turma: turma.turma,
    cliente: turma.cliente,
  };
  const assunto = preencher(pl?.emailAssunto ?? "MIND4TIME - {programa}", vars);
  const corpo = preencher(pl?.emailCorpo ?? "{assessment}", vars);
  return `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}

/** Domínio personalizado do Tally da M4T (onde vivem os links de partilha com slug). */
export const TALLY_DOMINIO = "https://surveys.mind4time.com";
/** Fallback para um formulário sem link de partilha no domínio M4T. Atenção: em
 *  surveys.mind4time.com o /r/<id> dá 404 nesses formulários — só o tally.so/r/<id> abre. */
export const linkTally = (formId: string) => `https://tally.so/r/${formId}`;
