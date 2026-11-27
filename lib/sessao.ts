// Sessão: cookie assinado (HMAC-SHA256) com a data de expiração; a chave é a password da porta.
// Mudar a password invalida as sessões dessa porta. Web Crypto — corre no proxy e nas rotas.
// Duas portas: "app" (APP_PASSWORD, toda a equipa) e "admin" (ADMIN_PASSWORD, editar programas).

export type Porta = "app" | "admin";
export const COOKIE: Record<Porta, string> = { app: "lk_sessao", admin: "lk_admin" };
export const DURACAO_SESSAO_S = 30 * 24 * 60 * 60; // 30 dias

export function passwordDa(porta: Porta): string | null {
  return (porta === "app" ? process.env.APP_PASSWORD : process.env.ADMIN_PASSWORD) || null;
}

async function hmac(chave: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function criarToken(password: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + DURACAO_SESSAO_S;
  return `${exp}.${await hmac(password, String(exp))}`;
}

export async function tokenValido(token: string | undefined, password: string): Promise<boolean> {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return iguais(sig, await hmac(password, exp));
}
