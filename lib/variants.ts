// Colours / flavours: small helpers shared by the shop, the admin page and the API.
import type { Product } from '@/lib/types';

export function cleanVariantName(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
}

// Dot colour: only "#rrggbb", or '' for none.
export function cleanVariantColor(raw: unknown): string {
  return typeof raw === 'string' && /^#[0-9a-f]{6}$/i.test(raw.trim()) ? raw.trim().toLowerCase() : '';
}

const FOOD = new Set(['Drinks', 'Tinned & Canned', 'Snacks & Confectionery', 'Bakery & Cereals', 'Pet']);

// What the choices are called on the card: "Flavour" for food and drink, "Colour" otherwise.
export function variantLabel(category: string): string {
  return FOOD.has(category) ? 'Flavour' : 'Colour';
}

// One entry per shop card: grouped products together (in the order they were
// added, so the first colour stays first), everything else on its own. A card
// sits where its first member sits in `list`.
export function groupForCards(list: Product[]): Product[][] {
  const byGroup = new Map<string, Product[]>();
  const cards: Product[][] = [];
  for (const p of list) {
    if (!p.groupId) { cards.push([p]); continue; }
    let g = byGroup.get(p.groupId);
    if (!g) { g = []; byGroup.set(p.groupId, g); cards.push(g); }
    g.push(p);
  }
  for (const g of byGroup.values()) g.sort((a, b) => String(a.addedAt).localeCompare(String(b.addedAt)) || a.id.localeCompare(b.id));
  return cards;
}

// "Revlon Lipstick – Love That Red" for the order and WhatsApp message.
export function nameWithVariant(p: Product): string {
  return p.variantName ? `${p.name} – ${p.variantName}` : p.name;
}
