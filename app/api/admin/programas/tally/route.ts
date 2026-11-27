import { NextResponse } from "next/server";
import { listAllForms } from "@/lib/tally";
import { linkTally } from "@/lib/links";
import { inferirLingua, inferirTipoForm } from "@/lib/forms";

// GET /api/admin/programas/tally — formulários do Tally para escolher num programa, já com o
// link no domínio M4T (surveys.mind4time.com/r/<id>). Mais recentes primeiro (o Tally já ordena).

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const forms = await listAllForms();
    return NextResponse.json({
      forms: forms.map((f) => ({
        id: f.id,
        nome: f.name,
        url: linkTally(f.id),
        tipo: inferirTipoForm(f.name),
        lingua: inferirLingua(f.name)?.toUpperCase() ?? null,
        submissoes: f.numberOfSubmissions,
      })),
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
