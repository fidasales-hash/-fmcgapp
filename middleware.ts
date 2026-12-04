import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminSession';

const WRITE_METHODS = new Set(['POST', 'PATCH', 'DELETE', 'PUT']);

async function enforceAdminAuth(req: NextRequest): Promise<NextResponse> {
  // No secret configured — block in production, allow in dev
  if (!process.env.ADMIN_SECRET) {
    if (process.env.NODE_ENV === 'production') {
      return new NextResponse('ADMIN_SECRET not configured', { status: 503 });
    }
    return NextResponse.next();
  }

  if (await isAdminRequest(req)) return NextResponse.next();

  // Never send WWW-Authenticate: that is what made browsers pop up their own
  // password box. Pages go to the /login page instead; API calls get a 401.
  if (req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Staff only - sign in at /login' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  url.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method;

  // Seller self-service routes (singular "seller") do their own per-request
  // token auth inside the handler — never via ADMIN_SECRET.
  if (pathname.startsWith('/api/seller/')) return NextResponse.next();

  // Staff sign-in / sign-out must be reachable while signed out.
  if (pathname === '/api/login' || pathname === '/api/logout') return NextResponse.next();

  // Shared by the staff AND seller upload forms (AI label reading, AI
  // best-before reading, barcode lookup, web image search). Neither admin
  // auth nor seller-token auth alone is right here — both must be accepted,
  // so the check happens inside each handler via requireStaffOrSeller()
  // instead of middleware. Exact match only, so this can't accidentally
  // widen to cover an unrelated /api/* route sharing a prefix.
  const SHARED_UPLOAD_ROUTES = new Set(['/api/analyze', '/api/analyze-date', '/api/barcode', '/api/images']);
  if (SHARED_UPLOAD_ROUTES.has(pathname)) return NextResponse.next();

  // /api/sellers (plural — admin-facing collection) has inverted auth vs.
  // every other /api/* route: POST (public signup) must stay open, GET
  // (admin pending-queue, contains bearer tokens) must require admin auth.
  // Exact match only — /api/sellers/[id] (approve/reject) must fall through
  // to the normal WRITE_METHODS rule below, not this branch, or it would
  // accidentally become unauthenticated.
  if (pathname === '/api/sellers') {
    return method === 'GET' ? enforceAdminAuth(req) : NextResponse.next();
  }

  const needsAuth =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/upload') ||
    (pathname.startsWith('/api/') && WRITE_METHODS.has(method));

  if (!needsAuth) return NextResponse.next();

  return enforceAdminAuth(req);
}

export const config = {
  matcher: ['/admin/:path*', '/upload/:path*', '/api/:path*'],
};
