import { NextRequest, NextResponse } from 'next/server';
import { addColourCopy } from '@/lib/db';
import { cleanVariantName } from '@/lib/variants';

// Staff-only (middleware ADMIN_SECRET check on /api/* writes).
// "+ Colour": copies this product as a new colour in its group. Body: { variantName }
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const variantName = cleanVariantName(body?.variantName);
    if (!variantName) return NextResponse.json({ error: 'Give the colour or flavour a name' }, { status: 400 });
    const product = await addColourCopy(id, Date.now().toString(), variantName);
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ success: true, product });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Unknown error' }, { status: 500 });
  }
}
