import { NextRequest, NextResponse } from 'next/server';
import { cleanMarketUrl } from '@/lib/marketUrl';
import { getProductByBarcode } from '@/lib/db';
import { requireStaffOrSeller } from '@/lib/sellerAuth';

export const runtime = 'nodejs';


const CATEGORY_MAP: { terms: string[]; category: string }[] = [
  { terms: ['beverage', 'drink', 'juice', 'soda', 'water', 'coffee', 'tea', 'beer', 'wine', 'spirits', 'cola', 'energy drink'], category: 'Drinks' },
  { terms: ['canned', 'tinned', 'soup', 'beans', 'tuna', 'sardine', 'lentil', 'chickpea'], category: 'Tinned & Canned' },
  { terms: ['snack', 'candy', 'chocolate', 'confection', 'chip', 'crisp', 'sweet', 'biscuit', 'cookie', 'gum', 'popcorn', 'nut'], category: 'Snacks & Confectionery' },
  { terms: ['bread', 'cereal', 'bakery', 'grain', 'pasta', 'rice', 'flour', 'oat', 'muesli', 'porridge'], category: 'Bakery & Cereals' },
  { terms: ['clean', 'detergent', 'bleach', 'household', 'laundry', 'dishwash', 'fabric', 'polish', 'disinfect'], category: 'Home & Cleaning' },
  { terms: ['health', 'beauty', 'cosmetic', 'personal care', 'shampoo', 'soap', 'lotion', 'cream', 'hair', 'skin', 'dental', 'toothpaste', 'deodorant', 'perfume', 'makeup', 'moisturiser', 'sunscreen'], category: 'Health & Beauty' },
  { terms: ['baby', 'toddler', 'infant', 'nappy', 'diaper', 'formula', 'wipe'], category: 'Baby & Toddler' },
  { terms: ['pet', 'dog', 'cat', 'bird', 'fish food', 'animal feed', 'kibble', 'pedigree', 'whiskas'], category: 'Pet' },
  { terms: ['electronic', 'tech', 'battery', 'cable', 'charger', 'headphone', 'earphone'], category: 'Electronics' },
];

function toMetric(size: string): string {
  if (!size) return size;
  size = size.replace(/-/g, ' ');
  // strip fl oz and oz — US units, unreliable for SA market
  size = size.replace(/\d+(?:\.\d+)?\s*fl\.?\s*oz/gi, '').trim();
  size = size.replace(/\d+(?:\.\d+)?\s*oz/gi, '').trim();
  // lb / lbs → g or kg
  size = size.replace(/(\d+(?:\.\d+)?)\s*lbs?/gi, (_, n) => {
    const g = Math.round(parseFloat(n) * 453.592);
    return g >= 1000 ? `${(g / 1000).toFixed(2).replace(/\.?0+$/, '')}kg` : `${g}g`;
  });
  // qt → ml
  size = size.replace(/(\d+(?:\.\d+)?)\s*qt/gi, (_, n) => `${Math.round(parseFloat(n) * 946)}ml`);
  // gal → L
  size = size.replace(/(\d+(?:\.\d+)?)\s*gal/gi, (_, n) => `${parseFloat((parseFloat(n) * 3.785).toFixed(1))}L`);
  return size;
}

function extractSizeFromTitle(title: string): string {
  const m = title.match(/(\d+(?:\.\d+)?)[\s-]*(ml|cl|dl|l\b|g\b|kg|lbs?|gal|qt|pints?)/i);
  return m ? toMetric(m[0].trim()) : '';
}

function mapCategory(upcCategory: string): string {
  const c = upcCategory.toLowerCase();
  for (const { terms, category } of CATEGORY_MAP) {
    if (terms.some(t => c.includes(t))) return category;
  }
  return 'Other';
}

// Google Images via Serper. Returns [] when SERPER_API_KEY is unset.
async function serperSearch(query: string): Promise<{ imageUrl: string; title: string }[]> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  try {
    const r = await fetch('https://google.serper.dev/images', {
      method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: query, num: 10 }),
    });
    const d = await r.json();
    return ((d.images ?? []) as { imageUrl: string; title: string }[])
      .map(i => ({ imageUrl: i.imageUrl || '', title: i.title || '' }))
      .filter(i => i.imageUrl);
  } catch { return []; }
}

// Strip site-name suffixes from Serper page titles to get a clean product name
function parseSerperName(items: { title: string }[]): string {
  if (!items.length) return '';
  const t = items[0].title;
  return t.replace(/\s*[-|:–]\s*(checkers|pnp|pick n pay|woolworths|shoprite|clicks|dis.?chem|takealot|makro|spar|amazon|walmart|target|google|bing|yahoo|www\.|\.(co|com|za)).*$/i, '').trim();
}

interface ProductInfo { name: string; size: string; category: string; frontImage?: string; backImage?: string; }

async function lookupOpenFoodFacts(barcode: string): Promise<ProductInfo | null> {
  const hosts = [
    'world.openfoodfacts.org',
    'world.openbeautyfacts.org',
    'world.openpetfoodfacts.org',
    'world.openproductsfacts.org',
  ];
  const results = await Promise.all(
    hosts.map(h =>
      fetch(`https://${h}/api/v0/product/${encodeURIComponent(barcode)}.json`)
        .then(r => r.json())
        .catch(() => null)
    )
  );
  for (const d of results) {
    if (d?.status === 1 && d.product) {
      const p = d.product;
      const name = p.product_name_en || p.product_name || '';
      const size = toMetric(p.quantity || '');
      const catRaw = (p.categories_tags ?? []).join(' ');
      const category = mapCategory(catRaw);
      const frontImage: string = p.image_front_url || p.image_url || '';
      const backImage: string = p.image_back_url || '';
      if (name) return { name, size, category, frontImage, backImage };
    }
  }
  return null;
}

async function lookupUPC(barcode: string): Promise<{ name: string; size: string; category: string; images: string[] } | null> {
  try {
    const res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(barcode)}`);
    const data = await res.json();
    const item = data.items?.[0];
    if (!item) return null;
    const name = item.title ?? '';
    const size = toMetric(item.size ?? '') || extractSizeFromTitle(name);
    const category = item.category ? mapCategory(item.category) : 'Other';
    const images: string[] = Array.isArray(item.images) ? item.images : [];
    return { name, size, category, images };
  } catch { return null; }
}

const SA_RETAIL_DOMAINS = ['checkers.co.za', 'pnp.co.za', 'woolworths.co.za', 'shoprite.co.za', 'makro.co.za', 'spar.co.za', 'takealot.com', 'amazon.co.za'];

const RETAILER_NAMES: Record<string, string> = {
  'checkers.co.za': 'Checkers', 'pnp.co.za': 'Pick n Pay',
  'woolworths.co.za': 'Woolworths', 'shoprite.co.za': 'Shoprite',
  'makro.co.za': 'Makro', 'spar.co.za': 'Spar',
  'takealot.com': 'Takealot', 'amazon.co.za': 'Amazon',
};

async function lookupTavilyPrice(query: string): Promise<{ price: number; source: string; url: string }> {
  if (!process.env.TAVILY_API_KEY) return { price: 0, source: '', url: '' };
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query, search_depth: 'basic', max_results: 5, include_domains: SA_RETAIL_DOMAINS }),
    });
    const data = await res.json();
    const pairs: { price: number; domain: string; url: string }[] = [];
    for (const r of (data.results ?? [])) {
      let domain = '';
      try { domain = new URL(r.url).hostname.replace('www.', ''); } catch { /* ignore */ }
      const prices = [...(r.content ?? '').matchAll(/R\s*(\d+(?:[.,]\d{1,2})?)/gi)]
        .map((m: RegExpMatchArray) => parseFloat(m[1].replace(',', '.')))
        .filter((p: number) => p >= 1 && p < 10000);
      pairs.push(...prices.map(p => ({ price: p, domain, url: String(r.url ?? '') })));
    }
    if (!pairs.length) return { price: 0, source: '', url: '' };
    pairs.sort((a, b) => a.price - b.price);
    const { price, domain, url } = pairs[Math.floor(pairs.length / 2)];
    // url = the retailer page the chosen price came from (the shop's market price link).
    return { price, source: RETAILER_NAMES[domain] || domain, url };
  } catch { return { price: 0, source: '', url: '' }; }
}

export async function POST(req: NextRequest) {
  const auth = await requireStaffOrSeller(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const { barcode } = await req.json();
    if (!barcode) return NextResponse.json({ error: 'No barcode' }, { status: 400 });

    // Query UPC and Open Food Facts family in parallel
    const [upc, off] = await Promise.all([
      lookupUPC(String(barcode)),
      lookupOpenFoodFacts(String(barcode)),
    ]);

    const found = !!(upc || off);

    const name = off?.name || upc?.name || '';
    const size = off?.size || upc?.size || '';
    const category = (off?.category && off.category !== 'Other' ? off.category : upc?.category) ?? 'Other';

    const searchTerm = `${name || `product ${barcode}`}${size ? ' ' + size : ''}`;

    const offImages = off?.frontImage ? [off.frontImage] : [];
    const upcImages = upc?.images ?? [];

    // All four run in parallel
    const [serperResults, tavilyResult, duplicate] = await Promise.all([
      serperSearch(`${searchTerm} product`),
      name ? lookupTavilyPrice(searchTerm) : Promise.resolve({ price: 0, source: '', url: '' }),
      getProductByBarcode(String(barcode)),
    ]);
    const marketPrice = tavilyResult.price;
    const marketPriceSource = tavilyResult.source;
    const marketPriceUrl = cleanMarketUrl(tavilyResult.url);

    const serperName = parseSerperName(serperResults);
    const serperImageUrls = serperResults.map(r => r.imageUrl);

    const finalName = name || serperName;
    const finalSize = size;
    const finalCategory = (category && category !== 'Other') ? category : 'Other';

    return NextResponse.json({
      found, name: finalName, size: finalSize, category: finalCategory, marketPrice, marketPriceSource, marketPriceUrl,
      duplicate: duplicate ?? null,
      sources: {
        serper: { name: serperName, images: serperImageUrls },
        off: { name: off?.name || '', size: off?.size || '', category: off?.category || '', images: offImages },
        upc: { name: upc?.name || '', size: upc?.size || '', category: upc?.category || '', images: upcImages },
      },
    });
  } catch (e) {
    console.error('barcode error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
