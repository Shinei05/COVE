import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CheckIcon, Loader2Icon, ShieldAlert, SparklesIcon, WifiIcon, WifiOffIcon } from 'lucide-react';
import type { ThemeId } from '../types/account';
import { THEMES } from '../data/themes';
import { useSession } from '../contexts/SessionContext';
import { useTheme } from '../contexts/ThemeContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Avatar } from '../components/ui/Avatar';
import { TIME_ZONES, zoneCity } from '../utils/date';
import { cn } from '../utils/cn';
import { useAi } from '../contexts/AiContext';
import { Switch } from '../components/ui/Switch';
import { listModels, testConnection } from '../lib/ollamaClient';
import { EmailVerificationModal } from '../components/auth/EmailVerificationModal';
import { ActivityCalendar } from '../components/settings/ActivityCalendar';

export function SettingsPage() {
  const { user, updateProfile, changePassword, signOutAll } = useSession();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<{ok: boolean;text: string;} | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  // ── AI settings state ─────────────────────────────────────────────────────
  const { config: aiConfig, saveConfig: saveAiConfig } = useAi();
  const [aiEnabled, setAiEnabled] = useState(aiConfig.enabled);
  const [aiUrl, setAiUrl] = useState(aiConfig.ollamaUrl);
  const [aiModel, setAiModel] = useState(aiConfig.ollamaModel);
  const [aiModels, setAiModels] = useState<string[]>([]);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<{ok: boolean; message: string} | null>(null);
  const [aiModelsLoading, setAiModelsLoading] = useState(false);

  // Sync local state when config loads from server
  useEffect(() => {
    setAiEnabled(aiConfig.enabled);
    setAiUrl(aiConfig.ollamaUrl);
    setAiModel(aiConfig.ollamaModel);
  }, [aiConfig]);

  // Auto-fetch models when URL changes and AI is enabled
  const fetchModels = useCallback(async (url: string) => {
    if (!url) return;
    setAiModelsLoading(true);
    try {
      const models = await listModels(url);
      setAiModels(models);
      if (models.length > 0 && !models.includes(aiModel)) {
        setAiModel(models[0]);
      }
    } catch {
      setAiModels([]);
    } finally {
      setAiModelsLoading(false);
    }
  }, [aiModel]);

  useEffect(() => {
    if (aiEnabled && aiUrl) fetchModels(aiUrl);
  }, [aiEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAiTest = async () => {
    setAiTesting(true);
    setAiTestResult(null);
    const result = await testConnection(aiUrl);
    if (result.ok) {
      setAiModels(result.models);
      setAiTestResult({ ok: true, message: `Connected! ${result.models.length} model${result.models.length !== 1 ? 's' : ''} available.` });
    } else {
      setAiTestResult({ ok: false, message: result.error });
    }
    setAiTesting(false);
  };

  const handleAiSave = async () => {
    try { await saveAiConfig({ enabled: aiEnabled, ollamaUrl: aiUrl, ollamaModel: aiModel }); }
    catch { /* AiProvider reports the failure. */ }
  };

  if (!user) return null;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ name: name.trim() || user.name, email: email.trim() || user.email });
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await changePassword(current, next);
    if (result.ok) {
      setPasswordMessage({ ok: true, text: 'Password updated.' });
      setCurrent('');
      setNext('');
    } else {
      setPasswordMessage({ ok: false, text: result.message });
    }
  };

  const handleSignOutAll = async () => {
    if (!window.confirm('Sign out of Cove on every device, including this one?')) return;
    setSigningOutAll(true);
    const result = await signOutAll();
    if (!result.ok) setSigningOutAll(false);
  };

  const groups: {mode: 'light' | 'dark';label: string;}[] = [
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' }];


  return (
    <div className="mx-auto w-full max-w-[860px] pb-16">
      <PageHeader title="Settings" description="Your profile, password and the look of the app." />

      <div className="flex flex-col gap-4">
        <Panel>
          <div className="flex items-center gap-4">
            <Avatar initials={user.avatarInitials} size="lg" />
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-ink">{user.name}</h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <p className="text-[13px] text-ink-muted">{user.email}</p>
                {user.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-ok/30 bg-ok-soft px-2 py-0.5 text-[11px] font-medium text-ok">
                    <CheckCircle2 className="h-3 w-3" />
                    Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVerificationModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-warn/35 bg-warn-soft px-2.5 py-0.5 text-[11px] font-medium text-warn transition-colors hover:bg-warn-soft/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <ShieldAlert className="h-3 w-3" />
                    Unverified · Verify now
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="settings-name">
              <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Email" htmlFor="settings-email">
              <Input
                id="settings-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)} />
              
            </Field>
            <Field label="Time zone" htmlFor="settings-zone">
              <Select
                id="settings-zone"
                value={user.timeZone}
                onChange={(e) => updateProfile({ timeZone: e.target.value })}>
                
                {(TIME_ZONES.includes(user.timeZone) ? TIME_ZONES : [user.timeZone, ...TIME_ZONES]).map(
                  (zone) =>
                  <option key={zone} value={zone}>
                      {zoneCity(zone)}
                    </option>

                )}
              </Select>
            </Field>
            <Field label="Week starts on" htmlFor="settings-week">
              <Select
                id="settings-week"
                value={String(user.weekStartsOn)}
                onChange={(e) => updateProfile({ weekStartsOn: Number(e.target.value) as 0 | 1 })}>
                
                <option value="1">Monday</option>
                <option value="0">Sunday</option>
              </Select>
            </Field>
            <div className="flex items-center gap-3 sm:col-span-2">
              <Button type="submit" variant="primary" size="sm">
                Save profile
              </Button>
            </div>
          </form>
        </Panel>

        <Panel>
          <ActivityCalendar />
        </Panel>

        <Panel>
          <h2 className="text-[14px] font-semibold text-ink">Password</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Choose something you are not using anywhere else.
          </p>
          <form onSubmit={savePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Current password" htmlFor="settings-current">
              <Input
                id="settings-current"
                type="password"
                value={current}
                autoComplete="current-password"
                onChange={(e) => {
                  setCurrent(e.target.value);
                  setPasswordMessage(null);
                }} />
              
            </Field>
            <Field label="New password" htmlFor="settings-next" hint="At least 6 characters.">
              <Input
                id="settings-next"
                type="password"
                value={next}
                autoComplete="new-password"
                onChange={(e) => {
                  setNext(e.target.value);
                  setPasswordMessage(null);
                }} />
              
            </Field>
            <div className="flex items-center gap-3 sm:col-span-2">
              <Button type="submit" variant="primary" size="sm">
                Update password
              </Button>
              {passwordMessage &&
              <span
                role="status"
                className={cn(
                  'text-[12.5px] font-medium',
                  passwordMessage.ok ? 'text-ok' : 'text-danger'
                )}>
                
                  {passwordMessage.text}
                </span>
              }
            </div>
          </form>
        </Panel>

        <Panel>
          <h2 className="text-[14px] font-semibold text-ink">Sessions</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Lost a device or signed in somewhere public? Sign out everywhere at once.
            Changing your password or email does this automatically for your other devices.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Button
              id="settings-sign-out-all"
              variant="secondary"
              size="sm"
              disabled={signingOutAll}
              onClick={handleSignOutAll}>
              {signingOutAll && <Loader2Icon className="h-3.5 w-3.5 animate-spin" />}
              Sign out of all devices
            </Button>
          </div>
        </Panel>

        <Panel>
          <h2 className="text-[14px] font-semibold text-ink">Theme</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Three for daylight, three for the evening. Solid colours throughout.
          </p>

          {groups.map((group) =>
          <div key={group.mode} className="mt-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                {group.label}
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {THEMES.filter((option) => option.mode === group.mode).map((option) => {
                const active = option.id === theme;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (active) return;
                      setTheme(option.id as ThemeId);
                    }}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-colors duration-150 ease-out',
                      active ?
                      'border-accent bg-accent-soft' :
                      'border-line bg-surface hover:border-line-strong'
                    )}>
                    
                      <span
                      className="flex h-14 items-end gap-1 rounded-lg border p-2"
                      style={{
                        backgroundColor: option.swatch.canvas,
                        borderColor: option.swatch.border
                      }}>
                      
                        <span
                        className="h-full flex-1 rounded-md border"
                        style={{
                          backgroundColor: option.swatch.surface,
                          borderColor: option.swatch.border
                        }} />
                      
                        <span
                        className="h-5 w-5 shrink-0 rounded-md"
                        style={{ backgroundColor: option.swatch.accent }} />
                      
                      </span>
                      <span className="mt-2 flex items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-ink">{option.name}</span>
                        {active && <CheckIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-muted">
                        {option.description}
                      </span>
                    </button>);

              })}
              </div>
            </div>
          )}
        </Panel>

        <Panel>
          <div className="flex items-center gap-2.5 mb-1">
            <SparklesIcon className="h-4 w-4 text-accent" />
            <h2 className="text-[14px] font-semibold text-ink">AI Integration</h2>
          </div>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Connect a local AI model via Ollama to create events, tasks, notes, and bookmarks with natural language.
          </p>

          <div className="mt-4 flex flex-col gap-4">
            <Switch
              checked={aiEnabled}
              onChange={setAiEnabled}
              label="Enable AI assistant"
              description="Opens with Ctrl+K or the floating button."
            />

            {aiEnabled && (
              <>
                <Field label="Ollama endpoint" htmlFor="settings-ai-url">
                  <div className="flex gap-2">
                    <Input
                      id="settings-ai-url"
                      value={aiUrl}
                      placeholder="http://localhost:11434"
                      onChange={(e) => setAiUrl(e.target.value)}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={aiTesting || !aiUrl}
                      onClick={handleAiTest}
                      className="shrink-0"
                    >
                      {aiTesting ? (
                        <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <WifiIcon className="h-3.5 w-3.5" />
                      )}
                      Test
                    </Button>
                  </div>
                  {aiTestResult && (
                    <p className={cn(
                      'mt-1.5 text-[12px] font-medium',
                      aiTestResult.ok ? 'text-ok' : 'text-danger'
                    )}>
                      {aiTestResult.ok ? '✓' : '✗'} {aiTestResult.message}
                    </p>
                  )}
                </Field>

                <Field label="Model" htmlFor="settings-ai-model">
                  {aiModelsLoading ? (
                    <div className="flex items-center gap-2 h-10 px-3 text-[13px] text-ink-muted">
                      <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                      Loading models…
                    </div>
                  ) : aiModels.length > 0 ? (
                    <Select
                      id="settings-ai-model"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                    >
                      {aiModels.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </Select>
                  ) : (
                    <p className="flex items-center gap-2 h-10 px-3 text-[12.5px] text-ink-muted">
                      <WifiOffIcon className="h-3.5 w-3.5" />
                      No models found. Test the connection first.
                    </p>
                  )}
                </Field>

                <div className="rounded-lg bg-sunken px-3 py-2.5">
                  <p className="text-[11.5px] leading-relaxed text-ink-muted">
                    <strong className="text-ink-subtle">Tip:</strong> Ollama must be running with{' '}
                    <code className="rounded bg-surface px-1 py-0.5 text-[11px] font-mono">OLLAMA_ORIGINS=*</code>{' '}
                    to allow browser access. Set this as an environment variable before starting Ollama.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button variant="primary" size="sm" onClick={handleAiSave}>
                    Save AI settings
                  </Button>
                </div>
              </>
            )}
          </div>
        </Panel>
      </div>

      <EmailVerificationModal
        open={verificationModalOpen}
        onClose={() => setVerificationModalOpen(false)}
      />
    </div>
  );
}
