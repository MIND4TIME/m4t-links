import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { linksPartilha, listAllForms } from "@/lib/tally";
import { linkTally } from "@/lib/links";
import { inferirLingua } from "@/lib/forms";

// GET /api/admin/programas/tally — formulários do Tally para escolher num programa, já com o
// link de partilha real (o do separador Share: surveys.mind4time.com/<slug>; se o formulário não
// estiver no domínio M4T, tally.so/r/<id>) e classificados para o seletor:
//   assessment  → nome diz "assessment"/"template"
//   evaluation  → nome diz "avaliação"/"evaluation", ou o ReportStudio classificou-o assim (rse_forms.tipo)
//   outro       → o resto (feedback, inquéritos, surveys…)
// A língua vem do nome ([PT]/[EN]) ou, se faltar, do rse_forms.

export const dynamic = "force-dynamic";

type Tipo = "assessment" | "evaluation" | "outro";

function classificar(nome: string, curado: string | null): Tipo {
  if (/avalia|evaluation/i.test(nome)) return "evaluation";
  if (/assessment|template/i.test(nome)) return "assessment";
  if (curado === "evaluation") return "evaluation";
  return "outro";
}

export async function GET() {
  try {
    const [forms, partilha, curados] = await Promise.all([
      listAllForms(),
      linksPartilha(),
      db()`select tally_form_id, tipo, lingua from rse_forms` as unknown as Promise<{ tally_form_id: string; tipo: string | null; lingua: string | null }[]>,
    ]);
    const c = new Map(curados.map((r) => [r.tally_form_id, r]));
    return NextResponse.json({
      forms: forms.map((f) => ({
        id: f.id,
        nome: f.name,
        url: partilha.get(f.id) ?? linkTally(f.id),
        tipo: classificar(f.name, c.get(f.id)?.tipo ?? null),
        lingua: (inferirLingua(f.name) ?? c.get(f.id)?.lingua)?.toUpperCase() ?? null,
        submissoes: f.numberOfSubmissions,
      })),
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
