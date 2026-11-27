"use client";

// Barra do topo (mesma linha do ReportStudio): logótipo à esquerda, separadores e "Sair" à direita.
// Não aparece no ecrã de password.

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND } from "@/lib/brand";

const SEPARADORES = [
  { href: "/", nome: "Turmas", ativo: (p: string) => p === "/" },
  { href: "/admin", nome: "Programas", ativo: (p: string) => p.startsWith("/admin") },
];

export default function AppHeader() {
  const pathname = usePathname();
  if (pathname === "/entrar") return null;

  async function sair() {
    await fetch("/api/entrar", { method: "DELETE" });
    window.location.href = "/entrar";
  }

  return (
    <header className="bg-white border-b border-gray-200">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link href="/" aria-label="Início" className="shrink-0 flex items-center gap-3">
            <img src="/logo.png" alt="MIND4TIME" className="h-8 w-auto" />
            <span className="hidden sm:inline text-sm font-semibold text-gray-400">Links</span>
          </Link>
          <nav className="flex items-center gap-1">
            {SEPARADORES.map((s) => {
              const ativo = s.ativo(pathname);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${ativo ? "" : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"}`}
                  style={ativo ? { color: BRAND.teal, background: `${BRAND.teal}14` } : undefined}
                >
                  {s.nome}
                </Link>
              );
            })}
          </nav>
        </div>
        <button onClick={sair} className="text-sm text-gray-400 hover:text-gray-700">Sair</button>
      </div>
    </header>
  );
}
