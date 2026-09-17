import React, { useState } from 'react';
import { CheckIcon } from 'lucide-react';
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

export function SettingsPage() {
  const { user, updateProfile, changePassword } = useSession();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profileSaved, setProfileSaved] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<{ok: boolean;text: string;} | null>(null);

  if (!user) return null;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ name: name.trim() || user.name, email: email.trim() || user.email });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2400);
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

  const groups: {mode: 'light' | 'dark';label: string;}[] = [
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' }];


  return (
    <div className="mx-auto w-full max-w-[860px]">
      <PageHeader title="Settings" description="Your profile, password and the look of the app." />

      <div className="flex flex-col gap-4">
        <Panel>
          <div className="flex items-center gap-4">
            <Avatar initials={user.avatarInitials} size="lg" />
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-ink">{user.name}</h2>
              <p className="text-[13px] text-ink-muted">{user.email}</p>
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
              {profileSaved &&
              <span role="status" className="text-[12.5px] font-medium text-ok">
                  Profile saved.
                </span>
              }
            </div>
          </form>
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
                    onClick={() => setTheme(option.id as ThemeId)}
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
      </div>
    </div>);

}