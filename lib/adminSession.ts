// Staff sign-in. Replaces the old browser password prompt (HTTP Basic Auth)
// with a normal /login page that sets an httpOnly session cookie, so people
// and browser agents can sign in like on any site. Edge-safe (Web Crypto only)
// because middleware.ts runs on the edge runtime.
//
// The cookie value is derived from ADMIN_SECRET, so changing ADMIN_SECRET
// signs everyone out. A Basic Auth header with the right password is still
// accepted (no prompt is ever sent) for scripts that already use it.

export const ADMIN_COOKIE = 'admin_session';
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function adminSessionToken(secret: string): Promise<string> {
  const data = new TextEncoder().encode(`clearance-shop-admin-session:${secret}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function passwordMatches(password: string, secret: string): boolean {
  return safeEqual(password, secret);
}

type ReqLike = { headers: Headers; cookies: { get(name: string): { value: string } | undefined } };

export async function isAdminRequest(req: ReqLike): Promise<boolean> {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;

  const cookie = req.cookies.get(ADMIN_COOKIE)?.value;
  if (cookie && safeEqual(cookie, await adminSessionToken(secret))) return true;

  const auth = req.headers.get('authorization') ?? '';
  if (auth.startsWith('Basic ')) {
    try {
      const decoded = atob(auth.slice(6));
      if (passwordMatches(decoded.slice(decoded.indexOf(':') + 1), secret)) return true;
    } catch {}
  }
  return false;
}
