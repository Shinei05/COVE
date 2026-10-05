import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, ShellIcon } from 'lucide-react';
import { useSession } from '../contexts/SessionContext';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';

export function LoginPage() {
  const { signIn, signUp } = useSession();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live password requirement validation
  const rules = useMemo(() => {
    return {
      hasMinLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /[0-9]/.test(password),
      passwordsMatch: Boolean(password && confirmPassword && password === confirmPassword),
    };
  }, [password, confirmPassword]);

  const isPasswordValid = rules.hasMinLength && rules.hasUpper && rules.hasLower && rules.hasNumber;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      if (!email.trim()) {
        setError('Please enter your email.');
        return;
      }
      if (!isPasswordValid) {
        setError('Password must be at least 8 characters and include uppercase, lowercase, and numbers.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp(name, email, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
    }
  };

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setError('');
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  return (
    <main className="flex min-h-full w-full items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[400px]">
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
          noValidate
        >
          <h2 className="text-[15px] font-semibold text-ink">
            {mode === 'signin' ? 'Sign in' : 'Create your account'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            {mode === 'signin'
              ? 'Welcome back. Pick up where you left off.'
              : 'Sign up to begin. You can verify your email anytime.'}
          </p>

          <div className="mt-5 flex flex-col gap-4">
            {mode === 'signup' && (
              <Field label="Name" htmlFor="login-name">
                <Input
                  id="login-name"
                  value={name}
                  autoComplete="name"
                  placeholder="Your name"
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                />
              </Field>
            )}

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
                }}
              />
            </Field>

            <Field label="Password" htmlFor="login-password">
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
                  }}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-subtle transition-colors hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </Field>

            {mode === 'signup' && (
              <>
                <Field label="Confirm Password" htmlFor="login-confirm-password">
                  <div className="relative">
                    <Input
                      id="login-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      className="pr-10"
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setError('');
                      }}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-subtle transition-colors hover:text-ink"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </Field>

                {/* Password strength checklist */}
                {password.length > 0 && (
                  <div className="rounded-xl border border-line bg-canvas/60 p-3 text-[12px]">
                    <p className="mb-2 font-medium text-ink-muted">Password requirements:</p>
                    <ul className="space-y-1.5 text-ink-subtle">
                      <li className={`flex items-center gap-1.5 ${rules.hasMinLength ? 'text-accent font-medium' : ''}`}>
                        <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${rules.hasMinLength ? 'bg-accent/15 text-accent' : 'bg-surface border border-line'}`}>
                          {rules.hasMinLength && <Check className="h-2.5 w-2.5" />}
                        </span>
                        At least 8 characters
                      </li>
                      <li className={`flex items-center gap-1.5 ${rules.hasUpper && rules.hasLower ? 'text-accent font-medium' : ''}`}>
                        <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${rules.hasUpper && rules.hasLower ? 'bg-accent/15 text-accent' : 'bg-surface border border-line'}`}>
                          {rules.hasUpper && rules.hasLower && <Check className="h-2.5 w-2.5" />}
                        </span>
                        Uppercase and lowercase letters
                      </li>
                      <li className={`flex items-center gap-1.5 ${rules.hasNumber ? 'text-accent font-medium' : ''}`}>
                        <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${rules.hasNumber ? 'bg-accent/15 text-accent' : 'bg-surface border border-line'}`}>
                          {rules.hasNumber && <Check className="h-2.5 w-2.5" />}
                        </span>
                        At least one number
                      </li>
                      {confirmPassword.length > 0 && (
                        <li className={`flex items-center gap-1.5 ${rules.passwordsMatch ? 'text-accent font-medium' : 'text-danger'}`}>
                          <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${rules.passwordsMatch ? 'bg-accent/15 text-accent' : 'bg-danger-soft text-danger'}`}>
                            {rules.passwordsMatch ? <Check className="h-2.5 w-2.5" /> : '!'}
                          </span>
                          {rules.passwordsMatch ? 'Passwords match' : 'Passwords do not match yet'}
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
              >
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </div>

          <p className="mt-4 text-center text-[12.5px] text-ink-muted">
            {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover"
            >
              {mode === 'signin' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}
