// Free, open-access journal search powered by the OpenAlex API (no key needed).
// Only open-access works are returned, so every result can be read or downloaded legally.

export interface Journal {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  source: string | null;
  doi: string | null;
  pdfUrl: string | null;
  landingUrl: string | null;
}

export type JournalSearch = (query: string) => Promise<Journal[]>;

interface OpenAlexWork {
  id: string;
  title: string | null;
  publication_year: number | null;
  doi: string | null;
  authorships?: { author?: { display_name?: string } }[];
  primary_location?: { source?: { display_name?: string } | null } | null;
  best_oa_location?: { pdf_url?: string | null; landing_page_url?: string | null } | null;
}

const isHttp = (u: string | null | undefined): u is string => !!u && /^https?:\/\//i.test(u);

export function mapWork(w: OpenAlexWork): Journal | null {
  const oa = w.best_oa_location;
  const pdfUrl = isHttp(oa?.pdf_url) ? oa!.pdf_url! : null;
  const landingUrl = isHttp(oa?.landing_page_url) ? oa!.landing_page_url! : isHttp(w.doi) ? w.doi : null;
  if (!w.title || (!pdfUrl && !landingUrl)) return null;
  return {
    id: w.id,
    title: w.title,
    authors: (w.authorships ?? []).map((a) => a.author?.display_name).filter((n): n is string => !!n).slice(0, 4),
    year: w.publication_year,
    source: w.primary_location?.source?.display_name ?? null,
    doi: w.doi,
    pdfUrl,
    landingUrl,
  };
}

// Small in-memory cache so repeated searches do not hit the free API again (and stay under its rate limit).
const cache = new Map<string, { at: number; items: Journal[] }>();
const TTL_MS = 10 * 60_000;

export const searchOpenAlex: JournalSearch = async (query) => {
  const key = query.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.items;
  const items = await fetchOpenAlex(query);
  if (cache.size > 200) cache.clear();
  cache.set(key, { at: Date.now(), items });
  return items;
};

async function fetchOpenAlex(query: string): Promise<Journal[]> {
  const url = new URL('https://api.openalex.org/works');
  url.searchParams.set('search', query);
  url.searchParams.set('filter', 'open_access.is_oa:true,type:article');
  url.searchParams.set('per-page', '12');
  url.searchParams.set('select', 'id,title,publication_year,doi,authorships,primary_location,best_oa_location');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`OpenAlex responded ${res.status}`);
  const data = (await res.json()) as { results?: OpenAlexWork[] };
  return (data.results ?? []).map(mapWork).filter((j): j is Journal => j !== null);
}
