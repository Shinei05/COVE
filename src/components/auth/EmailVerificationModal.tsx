import React, { useEffect, useState } from 'react';
import { Mail, CheckCircle2, ShieldCheck, ArrowRight, RefreshCw } from 'lucide-react';
import { useSession } from '../../contexts/SessionContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface EmailVerificationModalProps {
  open: boolean;
  onClose: () => void;
}

export function EmailVerificationModal({ open, onClose }: EmailVerificationModalProps) {
  const { user, sendVerificationCode, verifyEmailCode } = useSession();
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState('');

  // Countdown timer for resend button
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Reset state when opening modal
  useEffect(() => {
    if (open) {
      setError('');
      setCode('');
    }
  }, [open]);

  if (!user) return null;

  const handleSendCode = async () => {
    setSending(true);
    setError('');
    const result = await sendVerificationCode();
    setSending(false);

    if (result.ok) {
      setCodeSent(true);
      setCountdown(30);
      if (result.devCode) {
        setDevCode(result.devCode);
      }
    } else {
      setError(result.message);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError('The code must be exactly 6 digits.');
      return;
    }

    setVerifying(true);
    setError('');
    const result = await verifyEmailCode(code.trim());
    setVerifying(false);

    if (result.ok) {
      onClose();
    } else {
      setError(result.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verify your email"
      description="Ensure your account is protected and you never lose access to your data."
      width="sm"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3.5 rounded-xl border border-line bg-canvas/70 p-3.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-ink-muted">Account Email</p>
            <p className="truncate text-[13.5px] font-semibold text-ink">{user.email}</p>
          </div>
          {user.emailVerified ? (
            <span className="flex items-center gap-1 text-[12px] font-medium text-ok">
              <CheckCircle2 className="h-4 w-4" />
              Verified
            </span>
          ) : (
            <span className="rounded-md border border-warn/30 bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn">
              Unverified
            </span>
          )}
        </div>

        {user.emailVerified ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-ok/25 bg-ok-soft text-ok">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-ink">Your email is verified</h3>
              <p className="mt-1 text-[13px] text-ink-muted">
                Your account data is secure and verified.
              </p>
            </div>
            <Button variant="primary" className="w-full" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : !codeSent ? (
          <div className="space-y-4">
            <p className="text-[13px] text-ink-muted leading-relaxed">
              Click below to generate a 6-digit verification code for your email address.
            </p>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
              >
                {error}
              </p>
            )}

            <Button
              variant="primary"
              className="w-full"
              disabled={sending}
              onClick={handleSendCode}
            >
              {sending ? 'Sending code…' : 'Send verification code'}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="verify-code" className="text-[12.5px] font-medium text-ink">
                  Enter 6-digit code
                </label>
                <button
                  type="button"
                  disabled={countdown > 0 || sending}
                  onClick={handleSendCode}
                  className="flex items-center gap-1 text-[12px] text-accent transition-colors hover:text-accent-hover disabled:text-ink-subtle"
                >
                  <RefreshCw className={`h-3 w-3 ${sending ? 'animate-spin' : ''}`} />
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend code'}
                </button>
              </div>

              <div className="mt-2">
                <Input
                  id="verify-code"
                  type="text"
                  maxLength={6}
                  value={code}
                  autoComplete="one-time-code"
                  placeholder="123456"
                  className="text-center font-mono text-[20px] tracking-[0.4em] font-medium"
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setCode(cleaned);
                    setError('');
                  }}
                  autoFocus
                />
              </div>

              {devCode && (
                <div className="mt-2 flex items-center justify-between rounded-lg border border-accent/20 bg-accent-soft/60 px-2.5 py-1.5 text-[11.5px] text-accent">
                  <span>Dev code: <strong className="font-mono">{devCode}</strong></span>
                  <button
                    type="button"
                    onClick={() => setCode(devCode)}
                    className="underline hover:text-accent-hover"
                  >
                    Auto-fill
                  </button>
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
              >
                {error}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                className="flex-1"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                disabled={verifying || code.length !== 6}
              >
                {verifying ? 'Verifying…' : 'Verify email'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
