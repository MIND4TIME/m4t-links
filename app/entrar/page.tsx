"use client";

// Ecrã de password. ?porta=admin pede a password de admin (programas); senão a da equipa.

/* eslint-disable @next/next/no-img-element */

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BRAND } from "@/lib/brand";

function Entrar() {
  const sp = useSearchParams();
  const porta = sp.get("porta") === "admin" ? "admin" : "app";
  const [password, setPassword] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aEntrar, setAEntrar] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setAEntrar(true);
    setErro(null);
    const r = await fetch("/api/entrar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ porta, password }) });
    setAEntrar(false);
    if (!r.ok) return setErro((await r.json()).error ?? "Erro.");
    const next = sp.get("next");
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  }

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <form onSubmit={entrar} className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 w-full max-w-sm space-y-5">
        <img src="/logo.png" alt="MIND4TIME" className="h-9 w-auto mx-auto" />
        <div className="text-center">
          <h1 className="text-lg font-bold" style={{ color: BRAND.teal }}>{porta === "admin" ? "Admin — Programas" : "Links"}</h1>
          <p className="text-xs text-gray-500 mt-1">{porta === "admin" ? "Password de admin" : "Password da equipa"}</p>
        </div>
        <input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#3a9fa4]" />
        {erro && <p className="text-red-500 text-xs">{erro}</p>}
        <button disabled={aEntrar || !password} className="w-full py-2 rounded-lg text-white text-sm font-semibold transition hover:opacity-90 disabled:opacity-50" style={{ background: BRAND.teal }}>
          {aEntrar ? "A entrar…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Entrar />
    </Suspense>
  );
}
