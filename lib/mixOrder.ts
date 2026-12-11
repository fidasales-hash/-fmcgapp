import type { Product } from './types';

// "Mixed" shop order: take turns through the categories (one card from each),
// newest first within each, so a run of listings in one category doesn't fill
// the top of the shop. Which category leads moves on once a day.
// Cards are colour groups (one card = one turn). Sold-out cards go last.

// Day number in South African time; the server passes it to the page so the
// server and browser agree on the order.
export function mixDayNow(now = Date.now()): number {
  return Math.floor((now + 2 * 3600_000) / 86_400_000);
}

export function mixCards(cards: Product[][], day: number): Product[][] {
  const live: Product[][] = [];
  const soldOut: Product[][] = [];
  for (const c of cards) (c.every(p => p.inStock === false) ? soldOut : live).push(c);

  const byCat = new Map<string, Product[][]>();
  for (const c of live) {
    const cat = c[0].category || '';
    const list = byCat.get(cat);
    if (list) list.push(c); else byCat.set(cat, [c]);
  }
  const cats = [...byCat.keys()].sort();
  const start = cats.length ? ((day % cats.length) + cats.length) % cats.length : 0;
  const turn = [...cats.slice(start), ...cats.slice(0, start)];

  const out: Product[][] = [];
  for (let i = 0; out.length < live.length; i++) {
    for (const cat of turn) {
      const c = byCat.get(cat)![i];
      if (c) out.push(c);
    }
  }
  return [...out, ...soldOut];
}
