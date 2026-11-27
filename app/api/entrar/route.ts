import { NextRequest, NextResponse } from "next/server";
import { COOKIE, DURACAO_SESSAO_S, criarToken, iguais, passwordDa, type Porta } from "@/lib/sessao";

// POST { porta, password } → cookie de sessão da porta (30 dias). DELETE → sai das duas.

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { porta?: string; password?: string } | null;
  const porta: Porta = b?.porta === "admin" ? "admin" : "app";
  const pw = passwordDa(porta);
  if (!pw) return NextResponse.json({ ok: true }); // local sem password: aberto
  if (!iguais(b?.password ?? "", pw)) {
    await new Promise((r) => setTimeout(r, 700)); // trava tentativas em série
    return NextResponse.json({ error: "Password errada." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE[porta], await criarToken(pw), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DURACAO_SESSAO_S,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  for (const c of Object.values(COOKIE)) res.cookies.delete(c);
  return res;
}
