/** Add a protocol if the user typed a bare domain. */
export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(normalizeUrl(url)).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0];
  }
}

export function faviconFor(url: string): string {
  const host = hostOf(url);
  return host ? `https://www.google.com/s2/favicons?domain=${host}&sz=64` : '';
}

const WORD_BREAK = /[-_+.]/g;

function titleCase(value: string): string {
  return value.
  replace(WORD_BREAK, ' ').
  split(' ').
  filter(Boolean).
  map((word) => word.length <= 3 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)).
  join(' ');
}

/**
 * Derive a readable page title from the URL. Browsers cannot read another
 * origin's <title>, so Cove builds the best title it can from the address and
 * lets the user override it.
 */
export function deriveTitle(url: string): string {
  const normalized = normalizeUrl(url);
  let host = hostOf(normalized);
  let path = '';
  try {
    const parsed = new URL(normalized);
    path = parsed.pathname.split('/').filter(Boolean).pop() ?? '';
  } catch {
    path = '';
  }
  host = host.split('.').slice(0, -1).join(' ') || host;
  const site = titleCase(host);
  if (!path || /^\d+$/.test(path)) return site;
  const page = titleCase(path.replace(/\.(html?|php|aspx)$/i, ''));
  return page.length > 2 ? `${page} — ${site}` : site;
}

/** Simulates the round-trip of resolving a URL's metadata. */
export function fetchUrlMeta(url: string): Promise<{title: string;favicon: string;}> {
  return new Promise((resolve) => {
    window.setTimeout(
      () => resolve({ title: deriveTitle(url), favicon: faviconFor(url) }),
      420
    );
  });
}