import { NextRequest, NextResponse } from 'next/server';
import { setProductVariant, ungroupProduct } from '@/lib/db';
import { cleanVariantColor, cleanVariantName } from '@/lib/variants';

// Staff-only (middleware ADMIN_SECRET check on /api/* writes).
// Body: { variantName?, variantColor?, leaveGroup?: true }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Bad request' }, { status: 400 });
    if (body.leaveGroup === true) {
      await ungroupProduct(id);
      return NextResponse.json({ success: true });
    }
    const ok = await setProductVariant(id, {
      variantName: 'variantName' in body ? cleanVariantName(body.variantName) : undefined,
      variantColor: 'variantColor' in body ? cleanVariantColor(body.variantColor) : undefined,
    });
    if (!ok) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Unknown error' }, { status: 500 });
  }
}
