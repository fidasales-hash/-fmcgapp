import type { Metadata } from 'next';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Staff sign in',
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // Only same-site paths, so the link can't bounce someone to another website.
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/admin';
  return <LoginForm next={safeNext} />;
}
