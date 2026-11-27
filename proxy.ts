import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, passwordDa, tokenValido } from "@/lib/sessao";

// Password à porta de tudo (páginas e APIs). Duas portas:
//   app   → criar turmas, links, QR (toda a equipa)       — APP_PASSWORD
//   admin → /admin e /api/admin (editar programas)         — ADMIN_PASSWORD; também abre a app.
// Sem sessão: páginas → /entrar; APIs → 401. Em produção sem a password ninguém entra (falha
// fechada); em local (next dev) sem password fica aberto.

const LIVRES = ["/entrar", "/api/entrar", "/logo.png"];
const ADMIN = ["/admin", "/api/admin"];

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (LIVRES.includes(pathname)) return NextResponse.next();
  // QUALIS (Apps Script, sem sessão): só esta rota; ela própria valida o QUALIS_TOKEN.
  if (pathname === "/api/qualis/turmas") return NextResponse.next();
  const porta = ADMIN.some((p) => pathname === p || pathname.startsWith(p + "/")) ? "admin" : "app";
  const dev = process.env.NODE_ENV !== "production";

  const ok = async (p: "app" | "admin") => {
    const pw = passwordDa(p);
    if (!pw) return dev;
    return tokenValido(req.cookies.get(COOKIE[p])?.value, pw);
  };
  if (porta === "admin" ? await ok("admin") : (await ok("app")) || (passwordDa("admin") ? await ok("admin") : false)) return NextResponse.next();

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sessão necessária." }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = `?porta=${porta}&next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
