'use client';
import { useState } from 'react';

export default function LoginForm({ next }: { next: string }) {
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!password) return setError('Enter the staff password');
    setSubmitting(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.href = next;
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Sign in failed - please try again');
    } catch {
      setError('Network error - please try again');
    }
    setSubmitting(false);
  }

  return (
    <main className="upload-page">
      <h1>Staff sign in</h1>
      <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
        Clearance Shop admin
      </p>

      {error && <p className="error">{error}</p>}

      <form onSubmit={handleSubmit}>
        <input type="text" name="username" value="staff" autoComplete="username" readOnly hidden />
        <div className="field-wrap">
          <label className="field-label" htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            className="field"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <a href="/" className="btn-secondary" style={{ marginTop: '0.75rem' }}>← Back to Store</a>
    </main>
  );
}
