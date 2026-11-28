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

// ─── Links de partilha (domínio personalizado + slug) ────────────────────────────────────────
// A API do Tally não expõe o slug do separador Share (GET /forms/{id} só traz settings/blocks).
// O domínio personalizado publica-os todos no sitemap.xml, e cada página traz o "formId" no
// HTML. Por isso: sitemap (TTL curto) + uma visita por URL novo (cache para sempre — um URL não
// muda de formulário). Páginas públicas, não contam para o limite de 100 pedidos/min da API.

const SITEMAP = "https://surveys.mind4time.com/sitemap.xml";
const SITEMAP_TTL = 5 * 60_000;
const urlParaForm = new Map<string, string | null>();
let sitemap: { urls: string[]; em: number } | null = null;

async function lerSitemap(): Promise<string[]> {
  if (sitemap && Date.now() - sitemap.em < SITEMAP_TTL) return sitemap.urls;
  const res = await fetch(SITEMAP, { cache: "no-store" });
  if (!res.ok) throw new Error(`sitemap → HTTP ${res.status}`);
  const urls = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  sitemap = { urls, em: Date.now() };
  return urls;
}

async function formIdDe(url: string): Promise<string | null> {
  if (urlParaForm.has(url)) return urlParaForm.get(url)!;
  const res = await fetch(url, { cache: "no-store" });
  const id = res.ok ? ((await res.text()).match(/"formId":"([^"]+)"/)?.[1] ?? null) : null;
  if (res.ok) urlParaForm.set(url, id); // erros não ficam em cache — tenta de novo na próxima
  return id;
}

/** formId → link de partilha no domínio M4T. Se um formulário tiver vários, ganha o com slug
 *  (o que não é /r/<id>). Se o domínio falhar, devolve vazio e o chamador usa o fallback. */
export async function linksPartilha(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  let urls: string[];
  try {
    urls = await lerSitemap();
  } catch {
    return out;
  }
  const ids: (string | null)[] = new Array(urls.length).fill(null);
  let i = 0;
  const trabalhador = async () => {
    while (i < urls.length) {
      const k = i++;
      ids[k] = await formIdDe(urls[k]).catch(() => null);
    }
  };
  await Promise.all(Array.from({ length: 8 }, trabalhador));
  urls.forEach((u, k) => {
    const id = ids[k];
    if (!id) return;
    const atual = out.get(id);
    if (!atual || (atual.includes("/r/") && !u.includes("/r/"))) out.set(id, u);
  });
  return out;
}
