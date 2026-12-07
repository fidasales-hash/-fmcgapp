// Market price link: the retailer page a customer can open from the
// crossed-out price. Only plain http(s) links are kept, so nothing else
// (javascript:, data:) can ever end up as a clickable link on the shop.
export function cleanMarketUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let v = raw.trim();
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (!u.hostname.includes('.')) return '';
    return u.toString().slice(0, 1000);
  } catch {
    return '';
  }
}

// "takealot.com" from a link, for "See it at takealot.com".
export function marketUrlHost(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}
