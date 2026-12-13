import { useState, type SubmitEvent } from 'react';
import { ArrowRight, CircleCheck, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { Input } from './components/ui/input';
import concert from './assets/live.webp';

export function ConcertTicket() {
  return (
    <div className="ticket" aria-hidden="true">
      <img src={concert} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="caption">
        Feel it <span>live.
          <svg viewBox="0 0 190 27" fill="currentColor">
            <path d="M2 19Q97 -10 188 11L180 16Q111 4 7 27Z" />
          </svg>
        </span>
      </div>
      <div className="stub">
        <span>Admit one</span>
        <span className="barcode" />
      </div>
    </div>
  );
}

export function Registration() {
  const [state, setState] = useState<'ready' | 'pending' | 'created' | 'failed'>('ready');
  const [visible, setVisible] = useState(false);
  const pending = state === 'pending';

  async function register(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get('email')).trim().toLowerCase();
    const password = String(data.get('password'));
    setState('pending');
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (response.status !== 201) {
        setState('failed');
        return;
      }
      form.reset();
      setState('created');
    } catch {
      setState('failed');
    }
  }

  return (
    <main className="registration">
      <ConcertTicket />
      <section className="panel w-full max-w-[27rem] self-center justify-self-center">
        <div className="wordmark flex items-center gap-2">
          <svg width="40" height="38" viewBox="0 0 40 38" fill="none" aria-hidden="true">
            <path d="M3 23L10 9L12 30L23 4L24 32L37 9" stroke="#ff5228"
              strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          EventVerse
        </div>
        <div role="status">
          {state === 'created' && (
            <>
              <CircleCheck size={44} aria-hidden="true" className="mb-5" />
              <h1>Account created</h1>
              <p className="intro">Welcome to EventVerse. Your registration is complete.</p>
            </>
          )}
        </div>
        {state !== 'created' && (
          <form aria-labelledby="title" aria-busy={pending} method="post" onSubmit={register}>
            <h1 id="title">Create account</h1>
            <p className="intro">Join EventVerse for your next live experience.</p>

            <label htmlFor="email">Email address</label>
            <div className="field mb-6">
              <Mail size={20} aria-hidden="true" />
              <Input id="email" type="email" name="email" required maxLength={254}
                autoComplete="email" placeholder="you@example.com" readOnly={pending} />
            </div>

            <label htmlFor="password">Password</label>
            <div className="field">
              <LockKeyhole size={20} aria-hidden="true" />
              <Input id="password" name="password" type={visible ? 'text' : 'password'}
                placeholder="Create a password" required minLength={12} autoComplete="new-password"
                readOnly={pending} aria-describedby="password-hint" className="pr-14"
                onInput={({ currentTarget }) => {
                  const bytes = new TextEncoder().encode(currentTarget.value).length;
                  currentTarget.setCustomValidity(bytes > 72 ? 'Use a password of 72 bytes or fewer.' : '');
                }} />
              <button type="button" className="reveal" aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
              </button>
            </div>
            <p id="password-hint" className="mt-2 text-sm">Use at least 12 characters.</p>

            {state === 'failed' && (
              <p role="alert" className="mt-4 font-semibold">
                We couldn’t create your account. Check your details and try again.
              </p>
            )}
            <button type="submit" className="submit" disabled={pending}>
              {pending ? 'Creating account…' : 'Create account'}
              <ArrowRight size={21} aria-hidden="true" />
            </button>
          </form>
        )}
        <a href="/" className="switch">Sign in</a>
      </section>
    </main>
  );
}
