import { NextRequest, NextResponse } from 'next/server';
import { groupProducts } from '@/lib/db';

// Staff-only (middleware ADMIN_SECRET check on /api/* writes).
// "Group as colours" / "Join another product". Body: { ids: string[] }, the
// first id's name, category and size are kept for the whole group.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const ids = Array.isArray(body?.ids) ? body.ids.filter((x: unknown): x is string => typeof x === 'string' && x.length > 0).slice(0, 50) : [];
    if (new Set(ids).size < 2) return NextResponse.json({ error: 'Pick at least two products' }, { status: 400 });
    const products = await groupProducts([...new Set<string>(ids)]);
    if (products.length < 2) return NextResponse.json({ error: 'Products not found' }, { status: 404 });
    return NextResponse.json({ success: true, products });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Unknown error' }, { status: 500 });
  }
}
