// Cliente Tally REST — só o que os Links precisam: a lista de formulários da conta.

export interface TallyForm {
  id: string;
  name: string;
  workspaceId: string;
  numberOfSubmissions: number;
}

/** Todos os forms da conta (paginado). Em 429 espera e tenta de novo. */
export async function listAllForms(): Promise<TallyForm[]> {
  const apiKey = process.env.TALLY_API_KEY;
  if (!apiKey) throw new Error("TALLY_API_KEY não configurado");
  const forms: TallyForm[] = [];
  for (let page = 1; ; page++) {
    let res: Response;
    for (let t = 0; ; t++) {
      res = await fetch(`https://api.tally.so/forms?limit=100&page=${page}`, { headers: { Authorization: `Bearer ${apiKey}` }, cache: "no-store" });
      if (res.status !== 429 || t >= 4) break;
      await new Promise((r) => setTimeout(r, 2 ** (t + 1) * 1000));
    }
    if (!res.ok) throw new Error(`Tally /forms → HTTP ${res.status}`);
    const data = await res.json();
    forms.push(...(data.items ?? []));
    if (!data.hasMore) break;
  }
  return forms;
}
