import React, { useState } from 'react';
import { Eye, EyeOff, ShellIcon } from 'lucide-react';
import { useSession } from '../contexts/SessionContext';
import { useToast } from '../contexts/ToastContext';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';

export function LoginPage() {
  const { signIn, signUp } = useSession();
  const { success, error: toastError } = useToast();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp(name, email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.message);
      toastError(mode === 'signin' ? 'Sign in failed' : 'Sign up failed', result.message);
    } else {
      if (mode === 'signin') {
        const firstName = (name || email).split(/[\s@]/)[0];
        success('Welcome back!', `Good to see you, ${firstName}.`);
      } else {
        success('Account created', "Welcome to Cove! Let's get you set up.");
      }
    }
  };

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setError('');
    setName('');
    setEmail('');
    setPassword('');
  };

  return (
    <main className="flex min-h-full w-full items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
            <ShellIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-3 text-[22px] font-semibold tracking-tight text-ink">Cove</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Your calendar, boards, notes, links and files — in one calm place.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-line bg-surface p-6 shadow-card"
          noValidate>
          
          <h2 className="text-[15px] font-semibold text-ink">
            {mode === 'signin' ? 'Sign in' : 'Create your account'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            {mode === 'signin' ?
            'Welcome back. Pick up where you left off.' :
            'New accounts get a short guided tour first.'}
          </p>

          <div className="mt-5 flex flex-col gap-4">
            {mode === 'signup' &&
            <Field label="Name" htmlFor="login-name">
                <Input
                id="login-name"
                value={name}
                autoComplete="name"
                placeholder="Your name"
                onChange={(e) => setName(e.target.value)} />
              
              </Field>
            }
            <Field label="Email" htmlFor="login-email">
              <Input
                id="login-email"
                type="email"
                value={email}
                autoComplete="email"
                placeholder="you@example.com"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }} />
              
            </Field>
            <Field
              label="Password"
              htmlFor="login-password"
              hint={mode === 'signup' ? 'At least 6 characters.' : undefined}>

              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  className="pr-10"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }} />

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-subtle transition-colors hover:text-ink">
                  {showPassword
                    ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                    : <Eye    className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>

            </Field>

            {error &&
            <p
              role="alert"
              className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
              
                {error}
              </p>
            }

            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </div>

          <p className="mt-4 text-center text-[12.5px] text-ink-muted">
            {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover">
              
              {mode === 'signin' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </form>


      </div>
    </main>);

}