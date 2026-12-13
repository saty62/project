import { createRoot } from 'react-dom/client';
import { useState, useEffect, type SubmitEvent } from 'react';
import '@fontsource-variable/manrope';
import './styles.css';
import './market.css';
import { Registration, ConcertTicket } from './Registration';
import { Marketplace } from './Marketplace';
import { api, type Session } from './client';
import { Input } from './components/ui/input';
import { AudioLines, Mail, LockKeyhole, ArrowRight } from 'lucide-react';

function App() {
  const [session, set] = useState<Session>();
  const [pending, busy] = useState(false);
  const [error, report] = useState('');
  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(() => {
      set(undefined);
      report('Session expired. Sign in again.');
    }, session.expiresIn * 1000);
    return () => clearTimeout(timer);
  }, [session]);
  async function login(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    busy(true);
    report('');
    try {
      set(
        await api<Session>(
          'auth/login',
          undefined,
          'POST',
          Object.fromEntries(new FormData(e.currentTarget)),
        ),
      );
    } catch (e) {
      report((e as Error).message);
    } finally {
      busy(false);
    }
  }
  if (session) return <Marketplace session={session} logout={() => set(undefined)} />;
  return (
    <main className="registration">
      <ConcertTicket />
      <section className="panel self-center justify-self-center">
        <div className="wordmark flex items-center gap-2">
          <AudioLines color="#ff5228" size={38} />
          EventVerse
        </div>
        <form onSubmit={login}>
          <h1>Welcome back</h1>
          <p className="intro">Sign in to find events and manage your tickets.</p>
          <label htmlFor="email">Email address</label>
          <div className="field mb-6">
            <Mail size={20} />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </div>
          <label htmlFor="password">Password</label>
          <div className="field">
            <LockKeyhole size={20} />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              name="password"
              required
              placeholder="Enter your password"
            />
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="submit" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
            <ArrowRight />
          </button>
        </form>
        <a href="/register" className="switch">
          Create account
        </a>
      </section>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(
  location.pathname === '/register' ? <Registration /> : <App />,
);
