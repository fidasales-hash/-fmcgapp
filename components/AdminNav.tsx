'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/sellers', label: 'Sellers' },
];

export default function AdminNav() {
  const pathname = usePathname();
  async function signOut() {
    await fetch('/api/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/login';
  }
  return (
    <header className="admin-nav">
      <div className="admin-nav-inner">
        <div className="admin-nav-brand">
          <strong>Clearance Shop</strong>
          <span>Admin</span>
        </div>
        <nav aria-label="Admin">
          {TABS.map(t => (
            <Link
              key={t.href}
              href={t.href}
              className={pathname === t.href ? 'active' : undefined}
              aria-current={pathname === t.href ? 'page' : undefined}
            >
              {t.label}
            </Link>
          ))}
          <a href={`/?from=${encodeURIComponent(pathname)}`}>View store ↗</a>
          <button type="button" className="admin-nav-logout" onClick={signOut}>Sign out</button>
        </nav>
      </div>
    </header>
  );
}
